import { BaseProvider } from './BaseProvider';
import {
  AnalyticsEvent,
  AnalyticsPageView,
  AnalyticsUser,
  MatomoOptions,
} from '../types';
import { ScriptLoader } from '../utils/scriptLoader';

type Dimensions = Record<string, string>;

interface MatomoTracker {
  trackEvent(
    category: string,
    action: string,
    name: string | undefined,
    value: number | undefined,
    dimensions: Dimensions,
  ): void;
  trackPageView(title: string | undefined, dimensions: Dimensions): void;
  setCustomUrl(url: string): void;
  setUserId(id: string): void;
  resetUserId(): void;
  setCustomDimension(id: number, value: string): void;
  deleteCustomDimension(id: number): void;
  setConsentGiven(): void;
  forgetConsentGiven(): void;
  setCookieConsentGiven(): void;
  forgetCookieConsentGiven(): void;
  trackSiteSearch(
    keyword: string,
    category?: string,
    resultsCount?: number,
  ): void;
  trackGoal(id: number, revenue?: number): void;
  requireConsent(): void;
  requireCookieConsent(): void;
  disableCookies(): void;
  setSecureCookie(enabled: boolean): void;
  setCookieDomain(domain: string): void;
  setCookiePath(path: string): void;
  setDomains(domains: string[]): void;
  enableCrossDomainLinking(): void;
  enableLinkTracking(): void;
  enableHeartBeatTimer(delay: number): void;
}

interface MatomoSdk {
  getTracker(url: string, siteId: string): MatomoTracker;
}

function getSdk(): MatomoSdk | undefined {
  const sdk: unknown = Reflect.get(window, 'Matomo');
  if (
    typeof sdk === 'object' &&
    sdk !== null &&
    'getTracker' in sdk &&
    typeof sdk.getTracker === 'function'
  ) {
    return sdk as MatomoSdk;
  }
}

function dimensionsFrom(properties?: Record<string, unknown>): Dimensions {
  const dimensions: Dimensions = {};
  for (const [key, value] of Object.entries(properties ?? {})) {
    const name = key.toLowerCase();
    if (
      /^dimension[1-9]\d*$/.test(name) &&
      (typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'boolean')
    ) {
      dimensions[name] = String(value);
    }
  }
  return dimensions;
}

interface TrackerCall {
  tracking: boolean;
  run: (tracker: MatomoTracker) => void;
}

export class MatomoProvider extends BaseProvider {
  private tracker?: MatomoTracker;
  private pending: TrackerCall[] = [];
  private failed = false;
  private userDimensionIds: number[] = [];

  constructor(siteId: string, trackerUrl: string, options: MatomoOptions = {}) {
    super('Matomo');
    if (typeof window !== 'undefined') {
      this.enable();
      void this.initialize(siteId, trackerUrl, options);
    }
  }

  private async initialize(
    siteId: string,
    trackerUrl: string,
    options: MatomoOptions,
  ): Promise<void> {
    try {
      const base = new URL(trackerUrl, window.location.href);
      if (
        !['http:', 'https:'].includes(base.protocol) ||
        base.username ||
        base.password ||
        base.search ||
        base.hash
      ) {
        throw new Error('Invalid Matomo tracker URL');
      }
      base.pathname = base.pathname.replace(/\/?$/, '/');

      if (!getSdk()) {
        await ScriptLoader.loadScript({ src: new URL('matomo.js', base).href });
      }
      const sdk = getSdk();
      if (!sdk) throw new Error('Matomo SDK has no tracker factory');

      const tracker = sdk.getTracker(new URL('matomo.php', base).href, siteId);
      if (options.requireConsent) tracker.requireConsent();
      if (options.requireCookieConsent) tracker.requireCookieConsent();
      if (options.disableCookies) tracker.disableCookies();
      if (options.secureCookie !== undefined)
        tracker.setSecureCookie(options.secureCookie);
      if (options.cookieDomain) tracker.setCookieDomain(options.cookieDomain);
      if (options.cookiePath) tracker.setCookiePath(options.cookiePath);
      if (options.enableCrossDomainLinking) {
        if (options.crossDomainLinkingDomains?.length)
          tracker.setDomains(options.crossDomainLinkingDomains);
        tracker.enableCrossDomainLinking();
      }

      this.tracker = tracker;
      const pending = this.pending;
      this.pending = [];
      for (const call of pending) this.dispatch(call);
      if (this.enabled && options.enableLinkTracking)
        tracker.enableLinkTracking();
      if (this.enabled && options.enableHeartBeatTimer)
        tracker.enableHeartBeatTimer(options.heartBeatTimerDelay ?? 15);
    } catch (error) {
      this.failed = true;
      this.pending = [];
      this.disable();
      this.log('Failed to initialize Matomo', error);
    }
  }

  public enable(): void {
    if (!this.failed && typeof window !== 'undefined') super.enable();
  }

  public disable(): void {
    super.disable();
    this.pending = this.pending.filter(({ tracking }) => !tracking);
  }

  private dispatch(call: TrackerCall): void {
    if (this.failed || (call.tracking && !this.enabled)) return;
    if (!this.tracker) {
      if (this.pending.length < 100 || !call.tracking) this.pending.push(call);
      return;
    }
    try {
      call.run(this.tracker);
    } catch (error) {
      this.log('Matomo call failed', error);
    }
  }

  private track(run: TrackerCall['run']): void {
    this.dispatch({ tracking: true, run });
  }

  protected trackEventInternal(event: AnalyticsEvent): void {
    const { category, name, label, value } = event.properties ?? {};
    this.track((tracker) =>
      tracker.trackEvent(
        typeof category === 'string' && category ? category : 'Custom',
        event.name,
        typeof name === 'string' && name
          ? name
          : typeof label === 'string'
            ? label
            : undefined,
        typeof value === 'number' && Number.isFinite(value) ? value : undefined,
        dimensionsFrom(event.properties),
      ),
    );
  }

  protected identifyUserInternal(user: AnalyticsUser): void {
    this.track((tracker) => {
      this.clearUserDimensions(tracker);
      tracker.setUserId(user.id);
      for (const [key, value] of Object.entries(
        dimensionsFrom(user.properties),
      )) {
        tracker.setCustomDimension(
          Number(key.slice('dimension'.length)),
          value,
        );
      }
    });
  }

  protected trackPageViewInternal(pageView: AnalyticsPageView): void {
    this.track((tracker) => {
      tracker.setCustomUrl(pageView.url);
      tracker.trackPageView(
        pageView.title,
        dimensionsFrom(pageView.properties),
      );
    });
  }

  public grantConsent(): void {
    this.dispatch({
      tracking: false,
      run: (tracker) => tracker.setConsentGiven(),
    });
  }

  public revokeConsent(): void {
    this.dispatch({
      tracking: false,
      run: (tracker) => tracker.forgetConsentGiven(),
    });
  }

  public grantCookieConsent(): void {
    this.dispatch({
      tracking: false,
      run: (tracker) => tracker.setCookieConsentGiven(),
    });
  }

  public revokeCookieConsent(): void {
    this.dispatch({
      tracking: false,
      run: (tracker) => tracker.forgetCookieConsentGiven(),
    });
  }

  public resetUserId(): void {
    this.dispatch({
      tracking: false,
      run: (tracker) => {
        tracker.resetUserId();
        this.clearUserDimensions(tracker);
      },
    });
  }

  private clearUserDimensions(tracker: MatomoTracker): void {
    for (const id of this.userDimensionIds) tracker.deleteCustomDimension(id);
    this.userDimensionIds = [];
  }

  public trackSiteSearch(
    keyword: string,
    category?: string,
    resultsCount?: number,
  ): void {
    this.track((tracker) =>
      tracker.trackSiteSearch(keyword, category, resultsCount),
    );
  }

  public trackGoal(goalId: number, revenue?: number): void {
    this.track((tracker) => tracker.trackGoal(goalId, revenue));
  }
}
