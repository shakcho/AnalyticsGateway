import { afterEach, expect, it, vi } from 'vitest';
import { AnalyticsGateway } from '../AnalyticsGateway';
import { ScriptLoader } from '../utils/scriptLoader';

const matomo = {
  enabled: true,
  siteId: '7',
  trackerUrl: 'https://matomo.example.com/install/',
  options: { requireConsent: true },
};

function setup() {
  const tracker = {
    requireConsent: vi.fn(),
    setConsentGiven: vi.fn(),
    forgetConsentGiven: vi.fn(),
    trackEvent: vi.fn(),
    trackPageView: vi.fn(),
    setCustomUrl: vi.fn(),
    setUserId: vi.fn(),
  };
  const getTracker = vi.fn(() => tracker);
  let complete = () => {};
  const loadScript = vi.spyOn(ScriptLoader, 'loadScript').mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        complete = () => {
          Reflect.set(window, 'Matomo', { getTracker });
          resolve();
        };
      }),
  );

  const gateway = new AnalyticsGateway({ providers: { matomo } });
  return { gateway, tracker, getTracker, loadScript, complete };
}

afterEach(() => {
  Reflect.deleteProperty(window, 'Matomo');
  vi.restoreAllMocks();
});

it('sends the first event with scoped dimensions after configuring consent', async () => {
  const { gateway, tracker, getTracker, loadScript, complete } = setup();
  const pageQueue = [['setSiteId', 'existing']];
  Reflect.set(window, '_paq', pageQueue);
  try {
    gateway.identifyUser({ id: 'user-1' });
    gateway.trackEvent({
      name: 'first',
      properties: { value: 5, dimension1: 'Trial' },
    });
    gateway.trackEvent({ name: 'second' });
    gateway.trackPageView({
      url: '/signup',
      title: 'Signup',
      properties: { dimension2: 'US' },
    });

    expect(tracker.trackEvent).not.toHaveBeenCalled();
    expect(loadScript).toHaveBeenCalledWith({
      src: 'https://matomo.example.com/install/matomo.js',
    });
    complete();
    await vi.waitFor(() => expect(tracker.requireConsent).toHaveBeenCalled());

    expect(getTracker).toHaveBeenCalledWith(
      'https://matomo.example.com/install/matomo.php',
      '7',
    );
    expect(tracker.requireConsent.mock.invocationCallOrder[0]).toBeLessThan(
      tracker.trackEvent.mock.invocationCallOrder[0],
    );
    expect(tracker.setUserId).toHaveBeenCalledWith('user-1');
    expect(tracker.trackEvent.mock.calls).toEqual([
      ['Custom', 'first', undefined, 5, { dimension1: 'Trial' }],
      ['Custom', 'second', undefined, undefined, {}],
    ]);
    expect(tracker.setCustomUrl).toHaveBeenCalledWith('/signup');
    expect(tracker.trackPageView).toHaveBeenCalledWith('Signup', {
      dimension2: 'US',
    });
    expect(Reflect.get(window, '_paq')).toBe(pageQueue);
    expect(pageQueue).toEqual([['setSiteId', 'existing']]);
  } finally {
    Reflect.deleteProperty(window, '_paq');
  }
});

it('discards pending events on disable while preserving explicit consent calls', async () => {
  const { gateway, tracker, complete } = setup();
  gateway.trackEvent({ name: 'discarded' });
  gateway.disableProvider('matomo');
  gateway.getProvider('matomo')?.revokeConsent();
  complete();
  await vi.waitFor(() => expect(tracker.requireConsent).toHaveBeenCalled());

  expect(gateway.isProviderEnabled('matomo')).toBe(false);
  expect(tracker.trackEvent).not.toHaveBeenCalled();
  expect(tracker.forgetConsentGiven).toHaveBeenCalledTimes(1);
  gateway.enableProvider('matomo');
  gateway.trackEvent({ name: 'kept' });
  expect(tracker.trackEvent.mock.calls).toEqual([
    ['Custom', 'kept', undefined, undefined, {}],
  ]);
  expect(tracker.setConsentGiven).not.toHaveBeenCalled();
});
