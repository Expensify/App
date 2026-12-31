import getConfirmationMountPhaseAttributes from '@pages/iou/request/step/confirmation/getConfirmationMountPhaseAttributes';

import CONST from '@src/CONST';

describe('getConfirmationMountPhaseAttributes', () => {
    it('splits the mount into the time before the render, the render and the time after the commit', () => {
        // Given a mount span that started 100 ms before the page rendered, a 250 ms render and a 60 ms wait after the commit
        const timestamps = {mountStartedAt: 1_000, renderStartedAt: 1_100, committedAt: 1_350, endedAt: 1_410};

        // When the phases are computed
        const attributes = getConfirmationMountPhaseAttributes(timestamps);

        // Then each phase is reported on its own, so their sum is the mount span's duration
        expect(attributes).toEqual({
            [CONST.TELEMETRY.ATTRIBUTE_BEFORE_RENDER_MS]: 100,
            [CONST.TELEMETRY.ATTRIBUTE_RENDER_MS]: 250,
            [CONST.TELEMETRY.ATTRIBUTE_AFTER_COMMIT_MS]: 60,
        });
    });

    it('rounds the phases to whole milliseconds', () => {
        // Given timestamps with fractions, as performance.now() returns them
        const timestamps = {mountStartedAt: 1_000.2, renderStartedAt: 1_100.9, committedAt: 1_350.1, endedAt: 1_410.9};

        // When the phases are computed
        const attributes = getConfirmationMountPhaseAttributes(timestamps);

        // Then each phase is a whole number, which keeps the Sentry attribute easy to aggregate, and they add up to the rounded duration
        expect(attributes).toEqual({
            [CONST.TELEMETRY.ATTRIBUTE_BEFORE_RENDER_MS]: 101,
            [CONST.TELEMETRY.ATTRIBUTE_RENDER_MS]: 249,
            [CONST.TELEMETRY.ATTRIBUTE_AFTER_COMMIT_MS]: 61,
        });
        expect(Object.values(attributes).reduce((sum, phase) => sum + phase, 0)).toBe(Math.round(timestamps.endedAt - timestamps.mountStartedAt));
    });

    it('never reports a negative phase when every phase is shorter than a millisecond', () => {
        // Given phases of half a millisecond each, where rounding each phase on its own would make the last one negative
        const timestamps = {mountStartedAt: 1_000, renderStartedAt: 1_000.5, committedAt: 1_001, endedAt: 1_001};

        // When the phases are computed
        const attributes = getConfirmationMountPhaseAttributes(timestamps);

        // Then no phase is negative and they still add up to the rounded duration
        expect(attributes).toEqual({
            [CONST.TELEMETRY.ATTRIBUTE_BEFORE_RENDER_MS]: 1,
            [CONST.TELEMETRY.ATTRIBUTE_RENDER_MS]: 0,
            [CONST.TELEMETRY.ATTRIBUTE_AFTER_COMMIT_MS]: 0,
        });
    });

    it('reports no phases when no mount span is open', () => {
        // Given no mount span, for example when the confirmation page was opened without the scan or distance flow
        const timestamps = {mountStartedAt: undefined, renderStartedAt: 1_100, committedAt: 1_350, endedAt: 1_410};

        // When the phases are computed
        const attributes = getConfirmationMountPhaseAttributes(timestamps);

        // Then nothing is reported, because without a start the phases can't add up to a span duration
        expect(attributes).toEqual({});
    });

    it('reports no phases when the page rendered before the mount span started', () => {
        // Given a page that was already rendered inline when the mount span started
        const timestamps = {mountStartedAt: 2_000, renderStartedAt: 1_100, committedAt: 1_350, endedAt: 2_100};

        // When the phases are computed
        const attributes = getConfirmationMountPhaseAttributes(timestamps);

        // Then nothing is reported, because part of the render happened outside the span and the phases would not add up
        expect(attributes).toEqual({});
    });

    it('reports no phases when the commit time was not recorded', () => {
        // Given a mount span and a render start, but no commit time, as when the commit marker is not rendered
        const timestamps = {mountStartedAt: 1_000, renderStartedAt: 1_100, committedAt: undefined, endedAt: 1_410};

        // When the phases are computed
        const attributes = getConfirmationMountPhaseAttributes(timestamps);

        // Then nothing is reported, because the render and after-commit phases can't be told apart
        expect(attributes).toEqual({});
    });

    it('reports no phases when the commit time is before the render start', () => {
        // Given a commit time earlier than the render start, which React's order rules out but a wrong clock could produce
        const timestamps = {mountStartedAt: 1_000, renderStartedAt: 1_100, committedAt: 1_050, endedAt: 1_410};

        // When the phases are computed
        const attributes = getConfirmationMountPhaseAttributes(timestamps);

        // Then nothing is reported, so Sentry never gets a negative render phase
        expect(attributes).toEqual({});
    });

    it('reports no phases when the span ended before the commit', () => {
        // Given an end time earlier than the commit time
        const timestamps = {mountStartedAt: 1_000, renderStartedAt: 1_100, committedAt: 1_350, endedAt: 1_300};

        // When the phases are computed
        const attributes = getConfirmationMountPhaseAttributes(timestamps);

        // Then nothing is reported, so Sentry never gets a negative after-commit phase
        expect(attributes).toEqual({});
    });
});
