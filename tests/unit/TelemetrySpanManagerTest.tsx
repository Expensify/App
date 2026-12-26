import {render} from '@testing-library/react-native';

import {endSpanWithAttributes, getSpanStartTime} from '@libs/telemetry/activeSpans';

import TelemetrySpanManager from '@pages/iou/request/step/confirmation/TelemetrySpanManager';

import CONST from '@src/CONST';

import type {RefObject} from 'react';

import React from 'react';

jest.mock('@libs/telemetry/activeSpans', () => ({
    cancelSpan: jest.fn(),
    endSpan: jest.fn(),
    endSpanWithAttributes: jest.fn(),
    getSpan: jest.fn(),
    getSpanStartTime: jest.fn(),
    startSpan: jest.fn(),
}));

function renderManager(committedAtRef: RefObject<number | undefined>) {
    return render(
        <TelemetrySpanManager
            iouType={CONST.IOU.TYPE.SUBMIT}
            requestType={CONST.IOU.REQUEST_TYPE.SCAN}
            hasReceipt={false}
            renderStartedAt={1_100}
            committedAtRef={committedAtRef}
        />,
    );
}

describe('TelemetrySpanManager', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.spyOn(performance, 'now').mockReturnValue(1_410);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('ends the mount span with the three phases of the mount', () => {
        // Given a mount span that started at 1000 ms, and a page that started rendering at 1100 ms and committed at 1350 ms
        jest.mocked(getSpanStartTime).mockReturnValue(1_000);

        // When the manager mounts at 1410 ms, after the page's first commit
        renderManager({current: 1_350});

        // Then the mount span ends with the time before the render, the render and the time after the commit, so Sentry can split it
        expect(endSpanWithAttributes).toHaveBeenCalledWith(CONST.TELEMETRY.SPAN_CONFIRMATION_MOUNT, {
            [CONST.TELEMETRY.ATTRIBUTE_IOU_TYPE]: CONST.IOU.TYPE.SUBMIT,
            [CONST.TELEMETRY.ATTRIBUTE_IOU_REQUEST_TYPE]: CONST.IOU.REQUEST_TYPE.SCAN,
            [CONST.TELEMETRY.ATTRIBUTE_BEFORE_RENDER_MS]: 100,
            [CONST.TELEMETRY.ATTRIBUTE_RENDER_MS]: 250,
            [CONST.TELEMETRY.ATTRIBUTE_AFTER_COMMIT_MS]: 60,
        });
    });

    it('ends the mount span without phases when no mount span is open', () => {
        // Given no open mount span, as when the confirmation page is opened outside the scan and distance flows
        jest.mocked(getSpanStartTime).mockReturnValue(undefined);

        // When the manager mounts
        renderManager({current: 1_350});

        // Then only the IOU attributes are written, because phases without a span start would not add up to a duration
        expect(endSpanWithAttributes).toHaveBeenCalledWith(CONST.TELEMETRY.SPAN_CONFIRMATION_MOUNT, {
            [CONST.TELEMETRY.ATTRIBUTE_IOU_TYPE]: CONST.IOU.TYPE.SUBMIT,
            [CONST.TELEMETRY.ATTRIBUTE_IOU_REQUEST_TYPE]: CONST.IOU.REQUEST_TYPE.SCAN,
        });
    });
});
