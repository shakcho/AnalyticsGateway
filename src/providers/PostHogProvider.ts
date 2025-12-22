import { BaseProvider } from './BaseProvider';
import { AnalyticsEvent, AnalyticsUser, AnalyticsPageView } from '../types';

declare global {
  interface Window {
    posthog: any;
  }
}

export interface PostHogOptions {
  api_host?: string;
  autocapture?: boolean;
  capture_pageview?: boolean;
  capture_pageleave?: boolean;
  disable_session_recording?: boolean;
  session_recording?: {
    maskAllInputs?: boolean;
    maskInputOptions?: Record<string, boolean>;
  };
  loaded?: (posthog: any) => void;
  [key: string]: any;
}

export class PostHogProvider extends BaseProvider {
  private apiKey: string;
  private options: PostHogOptions;

  constructor(apiKey: string, options: PostHogOptions = {}) {
    super('PostHog');
    this.apiKey = apiKey;
    this.options = options;
    this.initialize();
  }

  private async initialize(): Promise<void> {
    if (typeof window !== 'undefined') {
      try {
        // Check if PostHog is already loaded
        if (window.posthog && typeof window.posthog.init === 'function' && window.posthog.__loaded) {
          this.enable();
          this.log('PostHog already loaded');
          return;
        }

        // Inject the official PostHog snippet
        this.injectPostHogSnippet();
      } catch (error) {
        this.log('Failed to initialize PostHog', error);
      }
    }
  }

  private injectPostHogSnippet(): void {
    /**
     * Official PostHog snippet
     * This creates a stub object that queues calls until the library loads
     */
    // Create the posthog stub if it doesn't exist
    const posthog = (window as any).posthog = (window as any).posthog || [];
    
    // If already loaded, skip
    if (posthog.__loaded) return;
    
    // Mark as loaded
    posthog.__loaded = true;
    
    // PostHog lib URL
    const apiHost = this.options.api_host || 'https://us.i.posthog.com';
    const scriptSrc = apiHost + '/static/array.js';
    
    // Methods to stub
    const methods = [
      'capture',
      'identify',
      'alias',
      'people.set',
      'people.set_once',
      'opt_in_capturing',
      'opt_out_capturing',
      'isFeatureEnabled',
      'onFeatureFlags',
      'getFeatureFlag',
      'getFeatureFlagPayload',
      'reloadFeatureFlags',
      'group',
      'reset',
      'get_distinct_id',
      'getGroups',
      'register',
      'register_once',
      'unregister',
      'get_session_id',
      'get_session_replay_url',
      'setPersonProperties',
      'setPersonPropertiesForFlags',
      'debug'
    ];
    
    // Create stub methods that queue calls
    const createStub = (methodName: string) => {
      return (...args: any[]) => {
        posthog.push([methodName, ...args]);
      };
    };
    
    methods.forEach((method) => {
      const parts = method.split('.');
      if (parts.length === 2) {
        posthog[parts[0]] = posthog[parts[0]] || {};
        posthog[parts[0]][parts[1]] = createStub(method);
      } else {
        posthog[method] = createStub(method);
      }
    });
    
    // Store init config for when library loads
    posthog._i = [];
    
    // Override init to capture config
    const originalInit = posthog.init;
    posthog.init = (apiKey: string, config: any, name?: string) => {
      posthog._i.push([apiKey, config, name]);
      if (originalInit) {
        originalInit.call(posthog, apiKey, config, name);
      }
    };
    
    // Create and inject the script tag
    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.async = true;
    script.src = scriptSrc;
    
    script.onload = () => {
      this.initializePostHog();
    };
    
    script.onerror = (error: any) => {
      this.log('Error loading PostHog script', error);
    };
    
    // Insert script before the first existing script tag
    const firstScript = document.getElementsByTagName('script')[0];
    if (firstScript && firstScript.parentNode) {
      firstScript.parentNode.insertBefore(script, firstScript);
    } else {
      document.head.appendChild(script);
    }
  }

  private initializePostHog(): void {
    // Poll for PostHog availability
    const checkPostHog = (attempts = 0) => {
      if (window.posthog && typeof window.posthog.init === 'function') {
        try {
          const initOptions: PostHogOptions = {
            api_host: this.options.api_host || 'https://us.i.posthog.com',
            capture_pageview: this.options.capture_pageview !== undefined 
              ? this.options.capture_pageview 
              : false, // We handle page views manually
            autocapture: this.options.autocapture !== undefined 
              ? this.options.autocapture 
              : true,
            ...this.options,
            loaded: (posthog: any) => {
              this.enable();
              this.log('PostHog initialized successfully');
              
              // Call user's loaded callback if provided
              if (this.options.loaded) {
                this.options.loaded(posthog);
              }
            }
          };

          window.posthog.init(this.apiKey, initOptions);
        } catch (error) {
          this.log('Error initializing PostHog', error);
        }
      } else if (attempts < 20) {
        setTimeout(() => checkPostHog(attempts + 1), 100);
      } else {
        this.log('PostHog failed to initialize after multiple attempts');
      }
    };

    checkPostHog();
  }

  protected trackEventInternal(event: AnalyticsEvent): void {
    if (typeof window !== 'undefined' && window.posthog) {
      try {
        window.posthog.capture(event.name, event.properties);
        this.log('Event tracked successfully', event);
      } catch (error) {
        this.log('Error tracking event', error);
      }
    }
  }

  protected identifyUserInternal(user: AnalyticsUser): void {
    if (typeof window !== 'undefined' && window.posthog) {
      try {
        // Identify the user with PostHog
        window.posthog.identify(user.id, user.properties);
        
        this.log('User identified successfully', user);
      } catch (error) {
        this.log('Error identifying user', error);
      }
    }
  }

  protected trackPageViewInternal(pageView: AnalyticsPageView): void {
    if (typeof window !== 'undefined' && window.posthog) {
      try {
        // PostHog uses $pageview as the event name
        window.posthog.capture('$pageview', {
          $current_url: pageView.url,
          $title: pageView.title,
          ...pageView.properties,
        });
        this.log('Page view tracked successfully', pageView);
      } catch (error) {
        this.log('Error tracking page view', error);
      }
    }
  }

  public enable(): void {
    super.enable();
    if (typeof window !== 'undefined' && window.posthog && typeof window.posthog.opt_in_capturing === 'function') {
      window.posthog.opt_in_capturing();
    }
  }

  public disable(): void {
    super.disable();
    if (typeof window !== 'undefined' && window.posthog && typeof window.posthog.opt_out_capturing === 'function') {
      window.posthog.opt_out_capturing();
    }
  }

  /**
   * Get the current distinct ID (user identifier)
   */
  public getDistinctId(): string | undefined {
    if (typeof window !== 'undefined' && window.posthog && typeof window.posthog.get_distinct_id === 'function') {
      return window.posthog.get_distinct_id();
    }
    return undefined;
  }

  /**
   * Reset the user identity (useful for logout)
   */
  public reset(): void {
    if (typeof window !== 'undefined' && window.posthog && typeof window.posthog.reset === 'function') {
      window.posthog.reset();
      this.log('PostHog identity reset');
    }
  }

  /**
   * Check if a feature flag is enabled
   */
  public isFeatureEnabled(flagKey: string): boolean {
    if (typeof window !== 'undefined' && window.posthog && typeof window.posthog.isFeatureEnabled === 'function') {
      return window.posthog.isFeatureEnabled(flagKey);
    }
    return false;
  }

  /**
   * Get a feature flag value
   */
  public getFeatureFlag(flagKey: string): string | boolean | undefined {
    if (typeof window !== 'undefined' && window.posthog && typeof window.posthog.getFeatureFlag === 'function') {
      return window.posthog.getFeatureFlag(flagKey);
    }
    return undefined;
  }

  /**
   * Register a callback to be called when feature flags are loaded
   */
  public onFeatureFlags(callback: (flags: string[]) => void): void {
    if (typeof window !== 'undefined' && window.posthog && typeof window.posthog.onFeatureFlags === 'function') {
      window.posthog.onFeatureFlags(callback);
    }
  }

  /**
   * Assign the user to a group
   */
  public group(groupType: string, groupKey: string, properties?: Record<string, any>): void {
    if (typeof window !== 'undefined' && window.posthog && typeof window.posthog.group === 'function') {
      window.posthog.group(groupType, groupKey, properties);
      this.log('Group assigned', { groupType, groupKey, properties });
    }
  }

  /**
   * Alias a user ID to another
   */
  public alias(alias: string): void {
    if (typeof window !== 'undefined' && window.posthog && typeof window.posthog.alias === 'function') {
      window.posthog.alias(alias);
      this.log('Alias created', alias);
    }
  }

  /**
   * Get session replay URL for current session
   */
  public getSessionReplayUrl(): string | undefined {
    if (typeof window !== 'undefined' && window.posthog && typeof window.posthog.get_session_replay_url === 'function') {
      return window.posthog.get_session_replay_url();
    }
    return undefined;
  }
}

