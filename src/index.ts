// Main export - this is what consumers should use
export { AnalyticsGateway } from './AnalyticsGateway';

// Backward compatibility alias
export { AnalyticsGateway as AnalyticsProxy } from './AnalyticsGateway';

// Type exports for TypeScript users
export type {
  AnalyticsEvent,
  AnalyticsUser,
  AnalyticsPageView,
  ProviderConfig,
  AnalyticsGatewayConfig,
  IAnalyticsProvider,
  MatomoOptions,
  ProviderName,
} from './types';

// Backward compatibility type alias
export type { AnalyticsGatewayConfig as AnalyticsProxyConfig } from './types';

// Note: Individual providers (MixpanelProvider, GA4Provider, etc.) are NOT exported
// Consumers should use AnalyticsGateway which manages all providers internally
// This keeps the API simple and implementation details hidden
