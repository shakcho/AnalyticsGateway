import { afterEach, expect, it, vi } from 'vitest';
import { AnalyticsGateway } from '../AnalyticsGateway';
import { ScriptLoader } from '../utils/scriptLoader';

function setup() {
  const client = {
    capture: vi.fn(),
    identify: vi.fn(),
    opt_in_capturing: vi.fn(),
    opt_out_capturing: vi.fn(),
  };
  const init = vi.fn();
  Reflect.set(window, 'posthog', { init });
  const analytics = new AnalyticsGateway({
    providers: { posthog: { enabled: true, apiKey: 'phc_test' } },
    globalProperties: { source: 'gateway' },
  });

  return {
    analytics,
    client,
    options: init.mock.calls[0][1],
    finishLoading: () => init.mock.calls[0][1].loaded(client),
  };
}

afterEach(() => {
  Reflect.deleteProperty(window, 'posthog');
  vi.restoreAllMocks();
});

it('flushes startup calls in order with manual capture defaults', () => {
  const { analytics, client, options, finishLoading } = setup();
  analytics.identifyUser({ id: 'test-user' });
  analytics.trackEvent({ name: 'signup_started' });
  analytics.trackPageView({ url: '/signup', title: 'Signup' });
  expect(client.capture).not.toHaveBeenCalled();

  finishLoading();

  expect(options).toMatchObject({
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    disable_session_recording: true,
  });
  expect(client.identify).toHaveBeenCalledWith('test-user', undefined);
  expect(client.capture.mock.calls).toEqual([
    ['signup_started', { source: 'gateway' }],
    [
      '$pageview',
      { $current_url: '/signup', $title: 'Signup', source: 'gateway' },
    ],
  ]);
  expect(client.identify.mock.invocationCallOrder[0]).toBeLessThan(
    client.capture.mock.invocationCallOrder[0],
  );
});

it('drops queued calls on disable and never changes SDK consent', () => {
  const { analytics, client, finishLoading } = setup();
  analytics.trackEvent({ name: 'discarded' });
  analytics.disableProvider('posthog');
  finishLoading();

  expect(analytics.isProviderEnabled('posthog')).toBe(false);
  expect(client.capture).not.toHaveBeenCalled();
  analytics.enableProvider('posthog');
  analytics.trackEvent({ name: 'kept' });
  expect(client.capture.mock.calls).toEqual([['kept', { source: 'gateway' }]]);
  expect(client.opt_in_capturing).not.toHaveBeenCalled();
  expect(client.opt_out_capturing).not.toHaveBeenCalled();
});

it('registers the project before loading the EU browser SDK', async () => {
  const loadScript = vi
    .spyOn(ScriptLoader, 'loadScript')
    .mockImplementation(async ({ src }) => {
      expect(src).toBe('https://eu-assets.i.posthog.com/static/array.js');
      expect(Reflect.get(window, 'posthog')._i[0]).toEqual([
        'phc_eu',
        expect.objectContaining({ api_host: 'https://eu.i.posthog.com' }),
        expect.stringMatching(/^analytics_gateway_posthog_/),
      ]);
      throw new Error('SDK blocked');
    });

  const analytics = new AnalyticsGateway({
    providers: {
      posthog: {
        enabled: true,
        apiKey: 'phc_eu',
        apiHost: 'https://eu.i.posthog.com',
      },
    },
  });

  expect(loadScript).toHaveBeenCalledTimes(1);
  await vi.waitFor(() =>
    expect(analytics.isProviderEnabled('posthog')).toBe(false),
  );
});
