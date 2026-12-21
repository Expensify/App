import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

type PageStartSkipReason = ValueOf<typeof CONST.TELEMETRY.PAGE_START_SKIP_REASON>;

/** All times are in ms since `performance.timeOrigin`. */
type PageStartTiming = {
    /** navigate, reload, back_forward or prerender */
    navigationType: string;

    /** When the user started waiting (for a prerendered page, when it was shown) */
    pageStart: number;

    /** When the HTML finished downloading */
    documentLoaded: number;

    /** When the last of our scripts finished downloading */
    scriptsLoaded: number;

    /** When our JavaScript started running, the old start of ManualAppStartup */
    jsStart: number;

    /** Script bytes downloaded before the app started, 0 when all came from the cache */
    scriptTransferBytes: number;

    effectiveConnectionType?: string;

    /** Why the span starts at `jsStart` instead, when page start would not be the user's real wait */
    skipReason?: PageStartSkipReason;
};

export type {PageStartSkipReason, PageStartTiming};
