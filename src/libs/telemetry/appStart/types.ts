import type {Span} from '@sentry/core';

type StartAppStartParams = {
    /** Native app start in epoch ms, undefined when it is unknown or stale */
    startTime: number | undefined;

    /** Receives the span that startup stages should be children of. On Android it runs once the app start is extended, not right away. */
    addStages: (span: Span) => void;
};

type AppStart = {
    /** Whether Sentry sends its own app start transaction, which then replaces the ManualAppStartup span we start ourselves */
    isSentryAppStartEnabled: boolean;

    startAppStart: (params: StartAppStartParams) => void;

    /** Keeps the app start open past the first React render. Must run in a layout effect of the root component. */
    extendAppStart: () => void;

    /** Marks the app start as a switch from Classic, so that time spent in Classic is not reported as startup. */
    markAppStartAsClassicTransition: () => void;

    getAppStartSpan: () => Span | undefined;

    /** Sends the app start. Must run after the BootsplashVisible span has ended, because that span sets the end time. */
    finishAppStart: () => void;
};

export type {AppStart, StartAppStartParams};
