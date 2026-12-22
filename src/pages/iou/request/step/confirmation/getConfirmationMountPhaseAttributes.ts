/**
 * Splits ManualConfirmationMount into the time before the confirmation page starts rendering, the render up to the
 * commit, and the time from the commit until the span ends. The split shows which of these grows on slow devices.
 */
import CONST from '@src/CONST';

/** Timestamps on the `performance.now()` clock */
type ConfirmationMountTimestamps = {
    /** When the mount span started, or undefined when no mount span is open */
    mountStartedAt: number | undefined;

    /** When the confirmation page body first rendered */
    renderStartedAt: number;

    /** When React committed the first render (layout effects ran), or undefined when the commit marker did not record it */
    committedAt: number | undefined;

    /** When the mount span ends (passive effects ran) */
    endedAt: number;
};

function getConfirmationMountPhaseAttributes({mountStartedAt, renderStartedAt, committedAt, endedAt}: ConfirmationMountTimestamps): Record<string, number> {
    // The phases must add up to the span's duration. Without a span start or a commit time, or when the timestamps are out
    // of order, the split can't be measured, so none is reported rather than one that doesn't add up.
    if (mountStartedAt === undefined || committedAt === undefined || renderStartedAt < mountStartedAt || committedAt < renderStartedAt || endedAt < committedAt) {
        return {};
    }

    const renderStartMs = Math.round(renderStartedAt - mountStartedAt);
    const commitMs = Math.round(committedAt - mountStartedAt);
    const durationMs = Math.round(endedAt - mountStartedAt);

    return {
        [CONST.TELEMETRY.ATTRIBUTE_BEFORE_RENDER_MS]: renderStartMs,
        [CONST.TELEMETRY.ATTRIBUTE_RENDER_MS]: commitMs - renderStartMs,
        [CONST.TELEMETRY.ATTRIBUTE_AFTER_COMMIT_MS]: durationMs - commitMs,
    };
}

export default getConfirmationMountPhaseAttributes;
