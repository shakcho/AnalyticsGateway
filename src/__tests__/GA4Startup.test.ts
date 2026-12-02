import { expect, it, vi } from 'vitest';
import { AnalyticsGateway } from '../AnalyticsGateway';
import { ScriptLoader } from '../utils/scriptLoader';

it('queues the first GA4 event after configuration while the script is still loading', () => {
  const pendingScript = new Promise<void>(() => {});
  const loadScript = vi
    .spyOn(ScriptLoader, 'loadScript')
    .mockReturnValue(pendingScript);

  try {
    const analytics = new AnalyticsGateway({
      providers: { ga4: { enabled: true, measurementId: 'G-TEST' } },
    });

    analytics.trackEvent({
      name: 'first_event',
      properties: { source: 'quick_start' },
    });

    expect(window.dataLayer.map((command) => Array.from(command))).toEqual([
      ['js', expect.any(Date)],
      ['config', 'G-TEST', expect.objectContaining({ send_page_view: false })],
      [
        'event',
        'first_event',
        expect.objectContaining({ source: 'quick_start' }),
      ],
    ]);
  } finally {
    loadScript.mockRestore();
    Reflect.deleteProperty(window, 'gtag');
    Reflect.deleteProperty(window, 'dataLayer');
  }
});
