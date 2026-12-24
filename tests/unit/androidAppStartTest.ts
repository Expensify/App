import {extendAppStart, getAppStartSpan, markAppStartAsClassicTransition, startAppStart} from '@libs/telemetry/appStart/index.android';

import CONST from '@src/CONST';

const mockSpan = {isRecording: jest.fn(() => false), setAttribute: jest.fn()};
const mockExtendAppStart = jest.fn(() => {
    mockSpan.isRecording.mockReturnValue(true);
});

jest.mock('@sentry/react-native', () => ({
    extendAppStart: () => mockExtendAppStart(),
    getExtendedAppStartSpan: () => mockSpan,
    finishExtendedAppStart: jest.fn(),
}));

describe('appStart (Android)', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockSpan.isRecording.mockReturnValue(false);
    });

    it('adds the startup stages once, after the app start is extended', () => {
        // Given telemetry setup, which runs before the app start can be extended
        const addStages = jest.fn();
        startAppStart({startTime: 1000, addStages});
        expect(addStages).not.toHaveBeenCalled();

        // When the root component mounts, and mounts again after the Activity is recreated
        extendAppStart();
        extendAppStart();

        // Then the stages are attached to the app start one time, because they describe a single launch
        expect(addStages).toHaveBeenCalledTimes(1);
        expect(addStages).toHaveBeenCalledWith(mockSpan);
    });

    it('returns no span while the app start is not extended', () => {
        // Given Sentry's placeholder span, which records nothing
        // When a parent for the bootsplash span is needed
        // Then there is none, because children of the placeholder would be lost
        expect(getAppStartSpan()).toBeUndefined();
    });

    it('marks an app start that began in Classic', () => {
        // Given an extended app start
        extendAppStart();

        // When NewDot learns that it was opened from Classic
        markAppStartAsClassicTransition();

        // Then the span carries the mark the middleware uses to drop it
        expect(mockSpan.setAttribute).toHaveBeenCalledWith(CONST.TELEMETRY.ATTRIBUTE_IS_CLASSIC_TRANSITION, true);
    });
});
