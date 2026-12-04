export interface AnalyticsEvent {
  name: string;
  properties?: Record<string, any>;
  userId?: string;
  timestamp?: number;
}

export interface AnalyticsUser {
  id: string;
  properties?: Record<string, any>;
}

export interface AnalyticsPageView {
  url: string;
  title?: string;
  properties?: Record<string, any>;
}

export interface ProviderConfig {
  enabled: boolean;
  [key: string]: any;
}

export interface MatomoOptions {
  enableLinkTracking?: boolean;
  disableCookies?: boolean;
  enableHeartBeatTimer?: boolean;
  heartBeatTimerDelay?: number;
  enableCrossDomainLinking?: boolean;
  crossDomainLinkingDomains?: string[];
  secureCookie?: boolean;
  cookieDomain?: string;
  cookiePath?: string;
  requireConsent?: boolean;
  requireCookieConsent?: boolean;
}

export interface AnalyticsGatewayConfig {
  providers: {
    mixpanel?: ProviderConfig & {
      token?: string;
      debug?: boolean;
    };
    ga4?: ProviderConfig & {
      measurementId?: string;
      debugMode?: boolean;
    };
    logrocket?: ProviderConfig & {
      appId?: string;
      options?: Record<string, any>;
    };
    amplitude?: ProviderConfig & {
      apiKey?: string;
      options?: Record<string, any>;
    };
    posthog?: ProviderConfig & {
      apiKey?: string;
      apiHost?: string;
      options?: Record<string, unknown>;
    };
    matomo?: ProviderConfig & {
      siteId?: string;
      trackerUrl?: string;
      options?: MatomoOptions;
    };
  };
  globalProperties?: Record<string, any>;
  enableDebug?: boolean;
}

export interface IAnalyticsProvider {
  name: string;
  isEnabled(): boolean;
  enable(): void;
  disable(): void;
  trackEvent(event: AnalyticsEvent): void;
  identifyUser(user: AnalyticsUser): void;
  trackPageView(pageView: AnalyticsPageView): void;
  setGlobalProperties(properties: Record<string, any>): void;
}

export type ProviderName =
  'mixpanel' | 'ga4' | 'logrocket' | 'amplitude' | 'posthog' | 'matomo';
