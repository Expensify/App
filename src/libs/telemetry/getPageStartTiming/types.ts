import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

type PageStartSkipReason = ValueOf<typeof CONST.TELEMETRY.PAGE_START_SKIP_REASON>;

/** Timestamps are in milliseconds since `performance.timeOrigin`. */
type PageStartTiming = {
    /** The navigation timing entry's `type`, such as navigate, reload, back_forward or prerender */
    navigationType: string;

    /** Navigation start, or the moment a prerendered page was shown */
    pageStart: number;

    /** When the HTML document finished downloading */
    documentLoaded: number;

    /** When the last of our own scripts finished downloading, never before `documentLoaded` */
    scriptsLoaded: number;

    /** When this code runs, which is when ManualAppStartup started before page start was used */
    jsStart: number;

    /** Bytes of our own scripts fetched over the network before `jsStart`; 0 when all of them came from the cache */
    scriptTransferBytes: number;

    effectiveConnectionType?: string;

    /** Set when the span must keep starting at `jsStart`, because page start would not measure the user's wait */
    skipReason?: PageStartSkipReason;
};

export type {PageStartSkipReason, PageStartTiming};
