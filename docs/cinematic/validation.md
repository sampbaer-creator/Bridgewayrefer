# Validation · December 16, 2026

Chrome, one fresh context per width and origin. First homepage navigation, 2.2 s observation after DOMContentLoaded. Both sweeps returned 200 for 66/66 page requests with no positive root overflow. Screenshots and desktop/mobile WebM recordings are local review artifacts. The production build comparison preceded the final hydration hook correction, which was retested separately in development. No authenticated API or email test.

|Width|Live LCP ms|Local LCP ms|Live CLS|Local CLS|Live script transfer B|Local script transfer B|
|---|---|---|---|---|---|---|
|390|1264|3052|.018|.024|221323|218461|
|768|1048|660|.008|.006|221320|229467|
|1440|1212|812|.005|.009|221320|229467|

The initial local mobile run exceeded 2500 ms while rendering media. This does not identify the cause. Three fresh mobile Chrome contexts with touch at 390 px per origin then recorded LCP of 1444/1124/3892 ms live and 752/624/684 ms locally. All six center taps switched the card to Reset. Longest event per tap was 104/104/104 ms live and 96/104/112 ms locally. These are Event Timing samples, not field INP. Origin, network, machine load and build settings differ. No performance gain can be inferred. Script transfer counts use Resource Timing script initiators, not bundle size.

Reduced-motion replay at 390 px confirmed a static first slide during the sample, off-white button text and a 44 px control. The clock and logo no longer overlap. Both preview buttons could be activated. Replacing the preference hook cleared the observed hydration mismatch. Physical Safari, power and GPU profiling, full keyboard and assistive technology coverage and a controlled same-host comparison remain outstanding. Local sign-in had no auth backend. No customer submission was attempted.
