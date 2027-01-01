import {act, renderHook} from '@testing-library/react-native';

import {DEFAULT_ZOOM_RANGE, ZOOM_RANGE_BOUNCE_FACTORS} from '@components/MultiGestureCanvas/constants';
import useCanvasPinchGesture from '@components/MultiGestureCanvas/useCanvasPinchGesture';

import type {PinchGestureActiveEvent, PinchGestureConfig} from 'react-native-gesture-handler';

import {usePinchGesture} from 'react-native-gesture-handler';
import {useSharedValue} from 'react-native-reanimated';

import createMock from '../utils/createMock';

type TranslationReaction = {prepare: () => number[]; react: (values: number[], previous: number[] | null) => void};

let mockTranslationReaction: TranslationReaction | undefined;

// Capture the callbacks so tests can replay one continuous pinch, including frames beyond the visible zoom limit.
jest.mock('react-native-gesture-handler', () => ({
    ...jest.requireActual<Record<string, unknown>>('react-native-gesture-handler'),
    usePinchGesture: jest.fn(() => ({})),
}));

jest.mock('react-native-reanimated', () => ({
    ...jest.requireActual<Record<string, unknown>>('react-native-reanimated/mock'),
    // The Reanimated mock does not run reactions when shared values change, so each gesture frame runs this one explicitly.
    useAnimatedReaction: (prepare: TranslationReaction['prepare'], react: TranslationReaction['react']) => {
        mockTranslationReaction = {prepare, react};
    },
}));

/** Starts a pinch away from the canvas center so incorrect focal translation is visible in the assertions. */
function renderPinchGesture(initialScale: number) {
    const {result} = renderHook(() => {
        const props = {
            canvasSize: {width: 200, height: 200},
            zoomRange: DEFAULT_ZOOM_RANGE,
            zoomScale: useSharedValue(initialScale),
            pinchScale: useSharedValue(initialScale),
            offsetX: useSharedValue(0),
            offsetY: useSharedValue(0),
            pinchTranslateX: useSharedValue(0),
            pinchTranslateY: useSharedValue(0),
            shouldDisableTransformationGestures: useSharedValue(false),
            isTransformGestureActive: useSharedValue(false),
            stopAnimation: jest.fn(),
            onScaleChanged: undefined,
        };
        useCanvasPinchGesture(props);
        return props;
    });
    const config: PinchGestureConfig | undefined = jest.mocked(usePinchGesture).mock.calls.at(-1)?.[0];
    if (!config || typeof config.onUpdate !== 'function') {
        throw new Error('Expected the pinch gesture to have an onUpdate callback');
    }
    const onUpdate = config.onUpdate;
    let previousScale = 1;

    const createPinchEvent = (scale: number) => createMock<PinchGestureActiveEvent>({scale, scaleChange: scale / previousScale, numberOfPointers: 2, focalX: 150, focalY: 140});
    const runTranslationReaction = () => {
        if (!mockTranslationReaction) {
            throw new Error('Expected the pinch translation reaction to be registered');
        }
        mockTranslationReaction.react(mockTranslationReaction.prepare(), null);
    };

    act(() => config.onActivate?.(createPinchEvent(1)));

    return {
        props: result.current,
        updatePinch: (scale: number) => {
            act(() => {
                onUpdate(createPinchEvent(scale));
                previousScale = scale;
                runTranslationReaction();
            });
        },
        endPinch: () => {
            act(() => {
                config.onDeactivate?.({...createPinchEvent(previousScale), canceled: false});
                runTranslationReaction();
            });
        },
    };
}

describe('useCanvasPinchGesture', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockTranslationReaction = undefined;
    });

    it.each([
        {
            limit: 'upper',
            initialScale: DEFAULT_ZOOM_RANGE.max,
            overshoot: 2,
            furtherOvershoot: 10,
            reverse: 9.9,
            boundary: DEFAULT_ZOOM_RANGE.max * ZOOM_RANGE_BOUNCE_FACTORS.max,
            expectedScale: DEFAULT_ZOOM_RANGE.max * ZOOM_RANGE_BOUNCE_FACTORS.max * 0.99,
        },
        {
            limit: 'lower',
            initialScale: DEFAULT_ZOOM_RANGE.min,
            overshoot: 0.1,
            furtherOvershoot: 0.01,
            reverse: 0.0101,
            boundary: DEFAULT_ZOOM_RANGE.min * ZOOM_RANGE_BOUNCE_FACTORS.min,
            expectedScale: DEFAULT_ZOOM_RANGE.min * ZOOM_RANGE_BOUNCE_FACTORS.min * 1.01,
        },
    ])('responds to the first reversal after overshooting the $limit bounce limit', ({initialScale, overshoot, furtherOvershoot, reverse, boundary, expectedScale}) => {
        // Given a pinch whose raw cumulative scale keeps moving past the bounce limit
        const {props, updatePinch} = renderPinchGesture(initialScale);
        updatePinch(overshoot);
        expect(props.zoomScale.get()).toBeCloseTo(boundary);
        const saturatedTranslationX = props.pinchTranslateX.get();
        const saturatedTranslationY = props.pinchTranslateY.get();
        updatePinch(furtherOvershoot);
        expect(props.zoomScale.get()).toBeCloseTo(boundary);
        expect(props.pinchTranslateX.get()).toBeCloseTo(saturatedTranslationX);
        expect(props.pinchTranslateY.get()).toBeCloseTo(saturatedTranslationY);

        // When the fingers reverse slightly without lifting or undoing all the raw overshoot
        updatePinch(reverse);

        // Then zoom responds on that frame and translation follows the displayed scale, not the raw scale
        expect(props.zoomScale.get()).toBeCloseTo(expectedScale);
        expect(props.pinchTranslateX.get()).toBeCloseTo(50 * (1 - expectedScale / initialScale));
        expect(props.pinchTranslateY.get()).toBeCloseTo(40 * (1 - expectedScale / initialScale));
    });

    it.each([
        {limit: 'upper', initialScale: DEFAULT_ZOOM_RANGE.max, overshoot: 2, reverse: 1, expectedScale: (DEFAULT_ZOOM_RANGE.max * ZOOM_RANGE_BOUNCE_FACTORS.max) / 2},
        {limit: 'lower', initialScale: DEFAULT_ZOOM_RANGE.min, overshoot: 0.1, reverse: 0.2, expectedScale: DEFAULT_ZOOM_RANGE.min * ZOOM_RANGE_BOUNCE_FACTORS.min * 2},
    ])('discards the $limit bounce translation when returning inside the normal range', ({initialScale, overshoot, reverse, expectedScale}) => {
        // Given a pinch with an offset accumulated outside the normal zoom range
        const {props, updatePinch, endPinch} = renderPinchGesture(initialScale);
        updatePinch(overshoot);

        // When the same gesture returns inside the normal range and ends
        updatePinch(reverse);

        // Then no old bounce offset is added to the focal translation, either before or after release
        const expectedX = 50 * (1 - expectedScale / initialScale);
        const expectedY = 40 * (1 - expectedScale / initialScale);
        expect(props.zoomScale.get()).toBeCloseTo(expectedScale);
        expect(props.pinchTranslateX.get()).toBeCloseTo(expectedX);
        expect(props.pinchTranslateY.get()).toBeCloseTo(expectedY);
        endPinch();
        expect(props.offsetX.get()).toBeCloseTo(expectedX);
        expect(props.offsetY.get()).toBeCloseTo(expectedY);
        expect(props.pinchTranslateX.get()).toBe(0);
        expect(props.pinchTranslateY.get()).toBe(0);
        expect(props.pinchScale.get()).toBeCloseTo(expectedScale);
    });
});
