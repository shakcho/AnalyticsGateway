import { BaseProvider } from './BaseProvider';
import { AnalyticsEvent, AnalyticsUser, AnalyticsPageView } from '../types';
import { ScriptLoader } from '../utils/scriptLoader';

declare global {
  interface Window {
    gtag: (...args: any[]) => void;
    dataLayer: any[];
  }
}

export class GA4Provider extends BaseProvider {
  private measurementId: string;
  private debugMode: boolean;
  private options: Record<string, any>;

  constructor(
    measurementId: string,
    debugMode: boolean = false,
    options: Record<string, any> = {},
  ) {
    super('GA4');
    this.measurementId = measurementId;
    this.debugMode = debugMode;
    this.options = options;
    this.initialize();
  }

  private async initialize(): Promise<void> {
    if (typeof window === 'undefined') {
      return;
    }

    try {
      window.dataLayer ||= [];
      window.gtag ||= function () {
        window.dataLayer.push(arguments);
      };

      window.gtag('js', new Date());
      window.gtag('config', this.measurementId, {
        debug_mode: this.debugMode,
        send_page_view: false,
      });

      const script = ScriptLoader.loadScript({
        src: `https://www.googletagmanager.com/gtag/js?id=${this.measurementId}`,
        async: true,
      });
      this.enable();
      await script;
    } catch (error) {
      this.disable();
      this.log('Failed to initialize GA4', error);
    }
  }

  protected trackEventInternal(event: AnalyticsEvent): void {
    if (typeof window !== 'undefined' && window.gtag) {
      try {
        window.gtag('event', event.name, {
          event_category: 'custom',
          event_label: event.name,
          ...event.properties,
        });
        this.log('Event tracked successfully', event);
      } catch (error) {
        this.log('Error tracking event', error);
      }
    }
  }

  protected identifyUserInternal(user: AnalyticsUser): void {
    if (typeof window !== 'undefined' && window.gtag) {
      try {
        // Set user ID for GA4
        window.gtag('config', this.measurementId, {
          user_id: user.id,
        });

        // Set user properties if available
        if (user.properties) {
          window.gtag('set', 'user_properties', user.properties);
        }

        this.log('User identified successfully', user);
      } catch (error) {
        this.log('Error identifying user', error);
      }
    }
  }

  protected trackPageViewInternal(pageView: AnalyticsPageView): void {
    if (typeof window !== 'undefined' && window.gtag) {
      try {
        window.gtag('config', this.measurementId, {
          page_title: pageView.title,
          page_location: pageView.url,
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
    this.log('GA4 tracking enabled');
  }

  public disable(): void {
    super.disable();
    this.log('GA4 tracking disabled');
  }
}
