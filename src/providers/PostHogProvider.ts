import { BaseProvider } from './BaseProvider';
import { AnalyticsEvent, AnalyticsUser, AnalyticsPageView } from '../types';
import { ScriptLoader } from '../utils/scriptLoader';

type Properties = Record<string, unknown>;

interface PostHogClient {
  capture(event: string, properties?: Properties): void;
  identify(id: string, properties?: Properties): void;
}

interface PostHogBootstrap {
  init(token: string, options: Properties, name: string): void;
}

let nextInstance = 0;
const scriptLoads = new WeakMap<PostHogBootstrap, Promise<void>>();

function isBootstrap(value: unknown): value is PostHogBootstrap {
  return (
    typeof value === 'object' &&
    value !== null &&
    'init' in value &&
    typeof value.init === 'function'
  );
}

function getBootstrap(apiHost: string): PostHogBootstrap {
  const existing: unknown = Reflect.get(window, 'posthog');
  if (isBootstrap(existing)) return existing;
  if (existing !== undefined) {
    throw new Error('The existing PostHog global has no init method');
  }

  const assetHost = new URL(apiHost);
  if (
    assetHost.hostname === 'us.i.posthog.com' ||
    assetHost.hostname === 'eu.i.posthog.com'
  ) {
    assetHost.hostname = assetHost.hostname.replace(
      '.i.posthog.com',
      '-assets.i.posthog.com',
    );
  }
  const src = new URL('static/array.js', assetHost.href.replace(/\/?$/, '/'))
    .href;
  const initializations: [string, Properties, string][] = [];
  const bootstrap = Object.assign([], {
    __SV: 1,
    _i: initializations,
    init(token: string, options: Properties, name: string) {
      initializations.push([token, options, name]);
      if (!scriptLoads.has(bootstrap)) {
        scriptLoads.set(bootstrap, ScriptLoader.loadScript({ src }));
      }
    },
  });
  Reflect.set(window, 'posthog', bootstrap);

  return bootstrap;
}

export class PostHogProvider extends BaseProvider {
  private client?: PostHogClient;
  private pending: ((client: PostHogClient) => void)[] = [];
  private failed = false;

  constructor(token: string, apiHost?: string, options: Properties = {}) {
    super('PostHog');
    if (typeof window === 'undefined') return;

    try {
      const host = apiHost ?? options.api_host ?? 'https://us.i.posthog.com';
      if (typeof host !== 'string') throw new Error('Invalid PostHog API host');
      const url = new URL(host);
      if (
        !['https:', 'http:'].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.search ||
        url.hash
      ) {
        throw new Error('Invalid PostHog API host');
      }

      const bootstrap = getBootstrap(host);
      this.enable();
      bootstrap.init(
        token,
        {
          autocapture: false,
          capture_pageview: false,
          capture_pageleave: false,
          disable_session_recording: true,
          ...options,
          api_host: host,
          loaded: (client: PostHogClient) => {
            this.client = client;
            const pending = this.pending;
            this.pending = [];
            for (const call of pending) this.dispatch(call);
            if (typeof options.loaded === 'function') options.loaded(client);
          },
        },
        `analytics_gateway_posthog_${++nextInstance}`,
      );
      void scriptLoads
        .get(bootstrap)
        ?.catch((error: unknown) => this.fail(error));
    } catch (error) {
      this.fail(error);
    }
  }

  public enable(): void {
    if (!this.failed && typeof window !== 'undefined') super.enable();
  }

  public disable(): void {
    super.disable();
    this.pending = [];
  }

  protected trackEventInternal(event: AnalyticsEvent): void {
    this.dispatch((client) => client.capture(event.name, event.properties));
  }

  protected identifyUserInternal(user: AnalyticsUser): void {
    this.dispatch((client) => client.identify(user.id, user.properties));
  }

  protected trackPageViewInternal(pageView: AnalyticsPageView): void {
    this.dispatch((client) =>
      client.capture('$pageview', {
        $current_url: pageView.url,
        $title: pageView.title,
        ...pageView.properties,
      }),
    );
  }

  private dispatch(call: (client: PostHogClient) => void): void {
    if (!this.enabled) return;
    if (!this.client) {
      if (this.pending.length < 100) this.pending.push(call);
      return;
    }

    try {
      call(this.client);
    } catch (error) {
      this.log('PostHog call failed', error);
    }
  }

  private fail(error: unknown): void {
    this.failed = true;
    this.disable();
    this.log('Failed to initialize PostHog', error);
  }
}
