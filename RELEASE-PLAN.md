# Analytics Gateway release and adoption plan

Start with frontend teams that already use GA4 and Mixpanel. Their immediate task is to send the same product event to both tools without duplicating tracking calls across the app.

**Pitch:** Send the same browser events to GA4 and Mixpanel from one TypeScript API.

## Before publishing

1. Verify first-event delivery for all four adapters, including slow and failed script loads. Define what enable and disable mean during startup. Check that repeated initialization and shared scripts work, then document the behavior developers can rely on.
2. Add a clean-install CI job that builds, packs, and installs the tarball, then runs the exact quick start. Check the first GA4 and Mixpanel event against test projects. Keep provider credentials out of fixtures and logs.
3. Add a hosted demo next to the two-provider quick start. Show which events are queued or dispatched. Document how to confirm actual delivery in GA4 DebugView and Mixpanel. Make the CDN loading behavior visible.
4. Add a GitHub description and topics such as `ga4`, `mixpanel`, `analytics`, and `typescript`. Link the demo from GitHub and the README. Publish a tagged release and describe the behavior verified in that release.

## First month after the release

1. Invite five developers already using both GA4 and Mixpanel to try the quick start. Observe whether each can send a test event to both dashboards without help. A starting target is four of five. Record where each attempt stalls and ask a week later whether they kept the integration.
2. Publish one working guide titled “Send the same signup event to GA4 and Mixpanel in TypeScript.” Include a copyable example, the demo, and expected output in both dashboards.
3. Share the guide in one TypeScript or frontend community where project posts are welcome. Lead with the integration problem and ask for feedback on the quick start. Invite a maintainer who has written about multi-provider analytics to try the guide if the pilot goes well.
4. Review GitHub referral traffic and weekly npm downloads alongside pilot completions and continued usage. If few developers reach the guide, improve distribution. If they reach it but fail to deliver both events, fix the setup. If delivery succeeds but teams remove the library, use their reasons to decide what to build next.
