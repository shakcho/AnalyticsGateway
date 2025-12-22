import { BaseProvider } from './BaseProvider';
import { AnalyticsEvent, AnalyticsUser, AnalyticsPageView } from '../types';
import { ScriptLoader } from '../utils/scriptLoader';

declare global {
  interface Window {
    _paq: any[];
  }
}

export interface MatomoOptions {
  /** Enable link tracking (default: true) */
  enableLinkTracking?: boolean;
  /** Disable cookies (default: false) */
  disableCookies?: boolean;
  /** Enable heart beat timer for accurate visit length (default: true) */
  enableHeartBeatTimer?: boolean;
  /** Heart beat timer delay in seconds (default: 15) */
  heartBeatTimerDelay?: number;
  /** Enable cross-domain linking (default: false) */
  enableCrossDomainLinking?: boolean;
  /** Domains to allow cross-domain linking */
  crossDomainLinkingDomains?: string[];
  /** Set secure cookie flag (default: true for https) */
  secureCookie?: boolean;
  /** Cookie domain (default: auto-detected) */
  cookieDomain?: string;
  /** Cookie path (default: /) */
  cookiePath?: string;
  /** Require consent before tracking (default: false) */
  requireConsent?: boolean;
  /** Require cookie consent before tracking (default: false) */
  requireCookieConsent?: boolean;
}

export class MatomoProvider extends BaseProvider {
  private siteId: string;
  private trackerUrl: string;
  private options: MatomoOptions;

  constructor(siteId: string, trackerUrl: string, options: MatomoOptions = {}) {
    super('Matomo');
    this.siteId = siteId;
    this.trackerUrl = this.normalizeTrackerUrl(trackerUrl);
    this.options = options;
    this.initialize();
  }

  private normalizeTrackerUrl(url: string): string {
    // Ensure the URL ends without a trailing slash
    return url.replace(/\/+$/, '');
  }

  private async initialize(): Promise<void> {
    if (typeof window !== 'undefined') {
      try {
        // Initialize _paq array
        window._paq = window._paq || [];

        // Configure Matomo before loading the script
        this.configureMatomo();

        // Set tracker URL and site ID
        window._paq.push(['setTrackerUrl', `${this.trackerUrl}/matomo.php`]);
        window._paq.push(['setSiteId', this.siteId]);

        // Dynamically load Matomo script
        await ScriptLoader.loadScript({
          src: `${this.trackerUrl}/matomo.js`,
          async: true,
          onLoad: () => {
            this.initializeComplete();
          },
          onError: (error) => {
            this.log('Error loading Matomo script', error);
          }
        });
      } catch (error) {
        this.log('Failed to initialize Matomo', error);
      }
    }
  }

  private configureMatomo(): void {
    // Enable link tracking (clicks on outbound links)
    if (this.options.enableLinkTracking !== false) {
      window._paq.push(['enableLinkTracking']);
    }

    // Disable cookies if requested
    if (this.options.disableCookies) {
      window._paq.push(['disableCookies']);
    }

    // Enable heart beat timer for accurate time-on-page
    if (this.options.enableHeartBeatTimer !== false) {
      const delay = this.options.heartBeatTimerDelay || 15;
      window._paq.push(['enableHeartBeatTimer', delay]);
    }

    // Configure cross-domain linking
    if (this.options.enableCrossDomainLinking) {
      window._paq.push(['enableCrossDomainLinking']);
      if (this.options.crossDomainLinkingDomains?.length) {
        window._paq.push(['setDomains', this.options.crossDomainLinkingDomains]);
      }
    }

    // Cookie configuration
    if (this.options.secureCookie !== undefined) {
      window._paq.push(['setSecureCookie', this.options.secureCookie]);
    }
    if (this.options.cookieDomain) {
      window._paq.push(['setCookieDomain', this.options.cookieDomain]);
    }
    if (this.options.cookiePath) {
      window._paq.push(['setCookiePath', this.options.cookiePath]);
    }

    // Consent requirements
    if (this.options.requireConsent) {
      window._paq.push(['requireConsent']);
    }
    if (this.options.requireCookieConsent) {
      window._paq.push(['requireCookieConsent']);
    }
  }

  private initializeComplete(): void {
    // Poll for Matomo availability
    const checkMatomo = (attempts = 0) => {
      if (typeof window._paq !== 'undefined' && Array.isArray(window._paq)) {
        this.enable();
        this.log('Matomo initialized successfully');
      } else if (attempts < 10) {
        setTimeout(() => checkMatomo(attempts + 1), 100);
      } else {
        this.log('Matomo failed to initialize after multiple attempts');
      }
    };

    checkMatomo();
  }

  protected trackEventInternal(event: AnalyticsEvent): void {
    if (typeof window !== 'undefined' && window._paq) {
      try {
        // Matomo trackEvent format: category, action, name, value
        const category = event.properties?.category || 'Custom';
        const action = event.name;
        const name = event.properties?.name || event.properties?.label;
        const value = event.properties?.value;

        const eventArgs: (string | number | undefined)[] = ['trackEvent', category, action];
        
        if (name !== undefined) {
          eventArgs.push(name);
        }
        if (value !== undefined && typeof value === 'number') {
          eventArgs.push(value);
        }

        window._paq.push(eventArgs);

        // Track custom dimensions if present
        this.trackCustomDimensions(event.properties);

        this.log('Event tracked successfully', event);
      } catch (error) {
        this.log('Error tracking event', error);
      }
    }
  }

  protected identifyUserInternal(user: AnalyticsUser): void {
    if (typeof window !== 'undefined' && window._paq) {
      try {
        // Set user ID
        window._paq.push(['setUserId', user.id]);

        // Track custom variables/dimensions for user properties
        if (user.properties) {
          this.trackCustomDimensions(user.properties);
        }

        this.log('User identified successfully', user);
      } catch (error) {
        this.log('Error identifying user', error);
      }
    }
  }

  protected trackPageViewInternal(pageView: AnalyticsPageView): void {
    if (typeof window !== 'undefined' && window._paq) {
      try {
        // Set custom URL if provided
        if (pageView.url) {
          window._paq.push(['setCustomUrl', pageView.url]);
        }

        // Set document title if provided
        if (pageView.title) {
          window._paq.push(['setDocumentTitle', pageView.title]);
        }

        // Track custom dimensions if present
        if (pageView.properties) {
          this.trackCustomDimensions(pageView.properties);
        }

        // Track the page view
        window._paq.push(['trackPageView']);

        this.log('Page view tracked successfully', pageView);
      } catch (error) {
        this.log('Error tracking page view', error);
      }
    }
  }

  /**
   * Track custom dimensions from properties
   * Properties with keys like "dimension1", "dimension2", etc. are tracked as custom dimensions
   */
  private trackCustomDimensions(properties?: Record<string, any>): void {
    if (!properties) return;

    Object.entries(properties).forEach(([key, value]) => {
      // Match dimension1, dimension2, etc.
      const dimensionMatch = key.match(/^dimension(\d+)$/i);
      if (dimensionMatch) {
        const dimensionId = parseInt(dimensionMatch[1], 10);
        window._paq.push(['setCustomDimension', dimensionId, String(value)]);
      }
    });
  }

  /**
   * Grant tracking consent (use when requireConsent is enabled)
   */
  public grantConsent(): void {
    if (typeof window !== 'undefined' && window._paq) {
      window._paq.push(['setConsentGiven']);
      this.log('Consent granted');
    }
  }

  /**
   * Revoke tracking consent
   */
  public revokeConsent(): void {
    if (typeof window !== 'undefined' && window._paq) {
      window._paq.push(['forgetConsentGiven']);
      this.log('Consent revoked');
    }
  }

  /**
   * Grant cookie consent (use when requireCookieConsent is enabled)
   */
  public grantCookieConsent(): void {
    if (typeof window !== 'undefined' && window._paq) {
      window._paq.push(['setCookieConsentGiven']);
      this.log('Cookie consent granted');
    }
  }

  /**
   * Revoke cookie consent
   */
  public revokeCookieConsent(): void {
    if (typeof window !== 'undefined' && window._paq) {
      window._paq.push(['forgetCookieConsentGiven']);
      this.log('Cookie consent revoked');
    }
  }

  /**
   * Track a site search
   */
  public trackSiteSearch(keyword: string, category?: string, resultsCount?: number): void {
    if (typeof window !== 'undefined' && window._paq && this.enabled) {
      window._paq.push(['trackSiteSearch', keyword, category, resultsCount]);
      this.log('Site search tracked', { keyword, category, resultsCount });
    }
  }

  /**
   * Track a goal conversion
   */
  public trackGoal(goalId: number, customRevenue?: number): void {
    if (typeof window !== 'undefined' && window._paq && this.enabled) {
      window._paq.push(['trackGoal', goalId, customRevenue]);
      this.log('Goal tracked', { goalId, customRevenue });
    }
  }

  /**
   * Reset the user ID (useful on logout)
   */
  public resetUserId(): void {
    if (typeof window !== 'undefined' && window._paq) {
      window._paq.push(['resetUserId']);
      this.log('User ID reset');
    }
  }

  public enable(): void {
    super.enable();
    this.log('Matomo tracking enabled');
  }

  public disable(): void {
    super.disable();
    this.log('Matomo tracking disabled');
  }
}

