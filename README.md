# Analytics Gateway

Send the same browser events to GA4, Mixpanel, and PostHog from one TypeScript API. Analytics Gateway ships with built-in adapters for GA4, Mixpanel, Amplitude, LogRocket, PostHog, and Matomo and loads the SDKs for the providers you configure.

## Features

- **Multi-Provider Support**: Built-in support for Mixpanel, Google Analytics 4 (GA4), LogRocket, Amplitude, PostHog, and Matomo
- **Automatic Script Loading**: Each provider automatically loads its required script when initialized - no manual script tags needed!
- **Easy Toggle**: Enable/disable individual providers or all providers at once
- **Unified Interface**: Single API for tracking events, user identification, and page views across all providers
- **TypeScript Support**: Full TypeScript support with comprehensive type definitions
- **Flexible Configuration**: Configure providers during instantiation with runtime updates
- **Global Properties**: Set properties that are automatically included in all events
- **Debug Mode**: Built-in debugging and logging capabilities
- **Framework Agnostic**: Works with any JavaScript framework (React, Vue, Angular, vanilla JS, etc.)
- **Zero Dependencies**: No runtime dependencies, providers load via CDN dynamically

## Supported Providers

- **Mixpanel**: Event tracking, user identification, and custom properties
- **Google Analytics 4**: Event tracking, user properties, and page views
- **LogRocket**: Session recording, error tracking, and user identification
- **Amplitude**: Event tracking, user properties, and behavioral analytics
- **PostHog**: Event tracking, user identification, and page views
- **Matomo**: Web analytics, custom events and dimensions, user identification, and goal tracking

## Installation

```bash
npm install analytics-gateway
```

The library has **zero runtime dependencies**. The gateway loads the SDKs for your configured providers via script tags.

### Optional Peer Dependencies

- Analytics provider SDKs are optional and loaded dynamically at runtime

## Quick Start

### Basic Usage

```typescript
import { AnalyticsGateway } from "analytics-gateway";

const analytics = new AnalyticsGateway({
  providers: {
    ga4: { enabled: true, measurementId: "G-XXXXXXXXXX" },
    mixpanel: { enabled: true, token: "your-mixpanel-token" },
    posthog: { enabled: true, apiKey: "phc_your_project_token" },
  },
});

analytics.trackEvent({
  name: "signup_started",
  properties: { source: "homepage" },
});
```

### Toggle Providers

```typescript
// Disable a specific provider
analytics.disableProvider("mixpanel");

// Enable a provider
analytics.enableProvider("logrocket");

// Disable all providers
analytics.disableAllProviders();

// Enable all providers
analytics.enableAllProviders();

// Check provider status
const status = analytics.getProviderStatus();
console.log(status); // { mixpanel: false, ga4: true, logrocket: true, amplitude: true }
```

### Update Configuration

```typescript
// Update configuration at runtime
analytics.updateConfig({
  providers: {
    mixpanel: {
      enabled: false, // Disable Mixpanel
      token: "your-mixpanel-token",
    },
  },
  globalProperties: {
    appVersion: "1.1.0", // Update app version
  },
});
```

## React Integration

### Automatic Script Loading

The library automatically loads required scripts for each enabled provider. You don't need to manually load scripts!

```tsx
import React, { useEffect, useState } from "react";
import { AnalyticsGateway } from "analytics-gateway";

const AnalyticsExample = () => {
  const [analyticsGateway, setAnalyticsGateway] =
    useState<AnalyticsGateway | null>(null);

  useEffect(() => {
    // Simply initialize - scripts load automatically!
    const gateway = new AnalyticsGateway({
      providers: {
        amplitude: {
          enabled: true,
          apiKey: "your-api-key",
        },
        mixpanel: {
          enabled: true,
          token: "your-token",
        },
        ga4: {
          enabled: true,
          measurementId: "G-XXXXXXXXXX",
        },
      },
    });

    setAnalyticsGateway(gateway);
  }, []);

  return (
    <div>
      {/* Your component content */}
      {analyticsGateway && <p>Analytics ready!</p>}
    </div>
  );
};
```

### Using the Analytics Provider

```tsx
import React from "react";
import { AnalyticsProvider, useAnalytics } from "analytics-gateway";

const App = () => {
  const config = {
    providers: {
      mixpanel: {
        enabled: true,
        token: "your-mixpanel-token",
      },
      ga4: {
        enabled: true,
        measurementId: "G-XXXXXXXXXX",
      },
    },
  };

  return (
    <AnalyticsProvider config={config}>
      <YourApp />
    </AnalyticsProvider>
  );
};

const YourComponent = () => {
  const analytics = useAnalytics();

  const handleClick = () => {
    analytics.trackEvent({
      name: "Button Clicked",
      properties: { buttonId: "my-button" },
    });
  };

  return <button onClick={handleClick}>Click Me</button>;
};
```

## Configuration Options

### Provider Configuration

Each provider can be configured with the following options:

#### Mixpanel

```typescript
mixpanel: {
  enabled: boolean;
  token: string;
  debug?: boolean;
}
```

#### Google Analytics 4

```typescript
ga4: {
  enabled: boolean;
  measurementId: string;
  debugMode?: boolean;
}
```

#### LogRocket

```typescript
logrocket: {
  enabled: boolean;
  appId: string;
  options?: Record<string, any>;
}
```

#### Amplitude

```typescript
amplitude: {
  enabled: boolean;
  apiKey: string;
  options?: Record<string, any>;
}
```

#### PostHog

```typescript
posthog: {
  enabled: boolean;
  apiKey: string;
  apiHost?: string;
  options?: Record<string, unknown>;
}
```

Set `apiKey` to your public PostHog project token. The default host is `https://us.i.posthog.com`. Set `apiHost` to `https://eu.i.posthog.com` for an EU project.

The adapter queues up to 100 gateway calls while the SDK loads. Disabling the provider clears its queue and stops gateway calls. Gateway controls leave PostHog consent settings intact.

Autocapture, automatic page views and page leaves, and session replay default to off. Use `options` to configure these SDK features.

#### Matomo

```typescript
matomo: {
  enabled: true,
  siteId: "1",
  trackerUrl: "https://analytics.example.com/matomo/",
  options: { requireConsent: true },
}
```

Set `trackerUrl` to your Matomo installation directory. The gateway loads `matomo.js` and sends requests to `matomo.php` under that directory. It queues up to 100 tracking calls during startup and clears them if the provider is disabled.

Matomo maps the event name to the action. Supply `category`, `name` or `label`, and numeric `value` in the event properties. Pass configured custom dimensions such as `dimension1` on an event or page view to apply them to that request.

Link tracking and heartbeat pings default to off. Enable them through `options` to let the Matomo SDK collect them directly. Gateway toggles control calls through the gateway.

If your app requires consent, set `requireConsent` or `requireCookieConsent` before initialization and call the corresponding method only after the visitor makes a choice.

```typescript
const matomo = analytics.getProvider("matomo");
matomo?.grantConsent();
// When the visitor withdraws consent:
matomo?.revokeConsent();
```

The provider also exposes `grantCookieConsent()`, `revokeCookieConsent()`, `resetUserId()`, `trackSiteSearch()`, and `trackGoal()`.

### Global Configuration

```typescript
{
  providers: { /* provider configs */ };
  globalProperties?: Record<string, any>; // Properties included in all events
  enableDebug?: boolean; // Enable debug logging
}
```

## API Reference

### Core Methods

#### `trackEvent(event: AnalyticsEvent)`

Track a custom event across all enabled providers.

```typescript
analytics.trackEvent({
  name: "Purchase Completed",
  properties: {
    amount: 99.99,
    currency: "USD",
    productId: "prod-123",
  },
  userId: "user-456",
  timestamp: Date.now(),
});
```

#### `identifyUser(user: AnalyticsUser)`

Identify a user across all enabled providers.

```typescript
analytics.identifyUser({
  id: "user-123",
  properties: {
    name: "John Doe",
    email: "john@example.com",
    plan: "premium",
  },
});
```

#### `trackPageView(pageView: AnalyticsPageView)`

Track a page view across all enabled providers.

```typescript
analytics.trackPageView({
  url: "/dashboard",
  title: "Dashboard",
  properties: {
    referrer: "google.com",
    utm_source: "email",
  },
});
```

### Provider Management

#### `enableProvider(providerName: ProviderName)`

Enable a specific analytics provider.

#### `disableProvider(providerName: ProviderName)`

Disable a specific analytics provider.

#### `enableAllProviders()`

Enable all configured analytics providers.

#### `disableAllProviders()`

Disable all analytics providers.

#### `isProviderEnabled(providerName: ProviderName): boolean`

Check if a specific provider is enabled.

#### `getProviderStatus(): Record<ProviderName, boolean>`

Get the status of all providers.

#### `getAvailableProviders(): ProviderName[]`

Get a list of all available provider names.

### Configuration Management

#### `setGlobalProperties(properties: Record<string, any>)`

Set global properties that will be included in all events.

#### `updateConfig(newConfig: Partial<AnalyticsGatewayConfig>)`

Update the configuration at runtime.

#### `getConfig(): AnalyticsGatewayConfig`

Get the current configuration.

## TypeScript Support

The library is built with TypeScript and provides comprehensive type definitions:

```typescript
import type {
  AnalyticsEvent,
  AnalyticsUser,
  AnalyticsPageView,
  AnalyticsGatewayConfig,
  ProviderName,
  IAnalyticsProvider,
} from "analytics-gateway";
```

## Error Handling

The library includes built-in error handling and logging:

- All provider operations are wrapped in try-catch blocks
- Errors are logged to the console in development mode
- Failed operations don't break the application flow
- Debug mode provides detailed logging for troubleshooting

## Browser Compatibility

- Modern browsers (Chrome 60+, Firefox 55+, Safari 12+, Edge 79+)
- ES2020 support required
- DOM APIs for script loading and page view tracking

## Development

This project uses [Vite](https://vitejs.dev/) for fast building and development.

### Building the Library

```bash
npm run build
```

Builds the library for production using Vite. Outputs ES modules (`.mjs`) and CommonJS (`.cjs`) formats with TypeScript declarations.

### Development Mode

```bash
npm run dev
```

Runs Vite in watch mode for development, automatically rebuilding on file changes.

### Running Tests

```bash
# Run tests once
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with UI
npm run test:ui

# Run tests with coverage
npm run test:coverage
```

Tests are powered by [Vitest](https://vitest.dev/), a blazing fast unit test framework.

### Linting

```bash
# Check for linting issues
npm run lint

# Fix linting issues automatically
npm run lint:fix
```

### Type Checking

```bash
npm run type-check
```

Runs TypeScript compiler to check for type errors without emitting files.

## Examples

The `examples/` directory contains working examples with their own dependencies. To run the examples:

```bash
cd examples
npm install
npm run dev
```

This will start a development server with live examples you can interact with. See [examples/README.md](examples/README.md) for more details.

## Dependency Structure

This project follows a clean dependency structure:

### Main Library (`package.json`)

- **Runtime dependencies**: None
- **Peer dependencies**: `react` (optional, for hooks)
- **Dev dependencies**: Build tools, testing frameworks, TypeScript types

### Examples (`examples/package.json`)

- **Dependencies**: React, analytics provider SDKs (Mixpanel, Amplitude, etc.)
- **Dev dependencies**: Vite, React plugins

This separation ensures:

- The library bundle stays minimal (no external dependencies bundled)
- Examples can use actual analytics SDKs for testing
- Users only install what they need

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions, please open an issue on GitHub or contact the maintainers.

## CI and releases

Pull requests to `main` run lint, formatting, TypeScript, tests, the library build, and an npm pack check. Run `npm run check` locally to run the source checks. Use `npm run format` to apply formatting.

After a merge, the workflow runs the checks again before semantic-release publishes to npm and creates a GitHub release with notes. Use a Conventional Commit title when squash-merging. A `fix:` produces a patch, a `feat:` produces a minor release, and a breaking change produces a major release. A merge with only maintenance commits does not publish.

To enable publishing, configure the npm trusted publisher for `analytics-gateway` with owner `shakcho`, repository `AnalyticsGateway`, and workflow filename `release.yml`. Allow the **Publish** action and leave **Environment name** blank. The workflow uses GitHub Actions OIDC.

The `v1.0.1` tag marks the commit already published to npm (`6fc92ebde970963fde51fb187dfab6cd4f1b107d`). Keep that tag in the repository so semantic-release can calculate the next version.

After merging, open the [CI and release workflow](https://github.com/shakcho/AnalyticsGateway/actions/workflows/release.yml) and check the Release job for that merge. After a successful publish, confirm the version with `npm view analytics-gateway version`.
