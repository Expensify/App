import {renderHook} from '@testing-library/react-native';

import useCanvasPanGesture from '@components/MultiGestureCanvas/useCanvasPanGesture';

import type {PanGestureActiveEvent, PanGestureConfig} from 'react-native-gesture-handler';

import {Dimensions} from 'react-native';
import {usePanGesture} from 'react-native-gesture-handler';
import {useSharedValue} from 'react-native-reanimated';

import createMock from '../utils/createMock';

// The hook only hands its callbacks to usePanGesture, so the gesture is replaced with a stub that keeps the config.
// This lets each test call onActivate, onUpdate and onDeactivate the way the native handler would.
jest.mock('react-native-gesture-handler', () => ({
    ...jest.requireActual<Record<string, unknown>>('react-native-gesture-handler'),
    usePanGesture: jest.fn(() => ({})),
}));

const CANVAS_SIZE = {width: 300, height: 600};
const CONTENT_SIZE = {width: 300, height: 600};
const SCREEN_HEIGHT = Dimensions.get('screen').height;

// The events passed to onActivate and onDeactivate, taken from the config because the library does not export names for them in every version
type PanGestureStartEvent = Parameters<NonNullable<PanGestureConfig['onActivate']>>[0];
type PanGestureEndEvent = Parameters<NonNullable<PanGestureConfig['onDeactivate']>>[0];

type PanGestureOptions = {
    /** Scale applied to the content, where 1 means the content is fitted to the canvas */
    scale?: number;

    /** Horizontal offset left behind by an earlier pan or pinch */
    offsetX?: number;

    /** Whether the pager around the canvas is being swiped */
    isPagerScrolling?: boolean;

    /** Whether a swipe down is already in progress when the gesture is rendered */
    isSwipingDownToClose?: boolean;

    /** Whether the canvas ignores swipes down */
    shouldDisableSwipeDownToClose?: boolean;

    /** Called when a swipe down closes the canvas */
    onSwipeDown?: () => void;
};

/**
 * Renders the hook with working shared values and returns the config it passed to usePanGesture.
 */
function renderPanGesture({
    scale = 1,
    offsetX: initialOffsetX = 0,
    isPagerScrolling = false,
    isSwipingDownToClose: isInitiallySwipingDown = false,
    shouldDisableSwipeDownToClose = false,
    onSwipeDown,
}: PanGestureOptions = {}) {
    const {result} = renderHook(() => {
        const zoomScale = useSharedValue(scale);
        const totalScale = useSharedValue(scale);
        const offsetX = useSharedValue(initialOffsetX);
        const offsetY = useSharedValue(0);
        const panTranslateX = useSharedValue(0);
        const panTranslateY = useSharedValue(0);
        const shouldDisableTransformationGestures = useSharedValue(isPagerScrolling);
        const isSwipingDownToClose = useSharedValue(isInitiallySwipingDown);

        useCanvasPanGesture({
            canvasSize: CANVAS_SIZE,
            contentSize: CONTENT_SIZE,
            zoomScale,
            totalScale,
            offsetX,
            offsetY,
            panTranslateX,
            panTranslateY,
            shouldDisableTransformationGestures,
            stopAnimation: jest.fn(),
            isSwipingDownToClose,
            shouldDisableSwipeDownToClose,
            onSwipeDown,
            simultaneousWith: undefined,
        });

        return {isSwipingDownToClose, panTranslateX};
    });

    const config: PanGestureConfig | undefined = jest.mocked(usePanGesture).mock.calls.at(-1)?.[0];
    if (!config) {
        throw new Error('Expected the hook to pass a config to usePanGesture');
    }

    return {config, isSwipingDownToClose: result.current.isSwipingDownToClose, panTranslateX: result.current.panTranslateX};
}

/** Reads the two ends of an offset range, which the hook passes as shared values so they follow the zoom. */
function getRange(offset: PanGestureConfig['activeOffsetX']) {
    if (!Array.isArray(offset)) {
        throw new Error('Expected the offset to be a range');
    }
    const [start, end] = offset.map((value) => (typeof value === 'number' ? value : value.get()));
    return {start, end};
}

/** Activates the gesture with the given number of fingers down. */
function activatePan(config: PanGestureConfig, numberOfPointers: number) {
    config.onActivate?.(createMock<PanGestureStartEvent>({numberOfPointers}));
}

/** Sends a pan update for a gesture that is already active. */
function updatePan(config: PanGestureConfig, event: Pick<PanGestureActiveEvent, 'numberOfPointers' | 'changeX' | 'changeY'>) {
    if (typeof config.onUpdate !== 'function') {
        throw new Error('Expected the pan gesture to have an onUpdate callback');
    }
    config.onUpdate(createMock<PanGestureActiveEvent>({...event, velocityX: 0, velocityY: 0}));
}

/** Ends the gesture the way the handler does when all fingers are lifted. */
function endPan(config: PanGestureConfig) {
    config.onDeactivate?.(createMock<PanGestureEndEvent>({}));
}

describe('useCanvasPanGesture', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('sharing swipes with the system', () => {
        it('gives up on a short sideways move when the content is not zoomed', () => {
            // Given content that is not zoomed, so there is nothing to pan sideways
            const {config} = renderPanGesture();

            // When the sideways limits passed to the native gesture are read
            const failRange = getRange(config.failOffsetX);
            const activeRange = getRange(config.activeOffsetX);

            // Then the gesture fails within a few points and never activates sideways before that, because iOS only
            // starts its swipe back once this gesture has failed
            expect(failRange).toEqual({start: -10, end: 10});
            expect(activeRange.start).toBeLessThan(failRange.start ?? 0);
            expect(activeRange.end).toBeGreaterThan(failRange.end ?? 0);
        });

        it('activates on any move when the content is zoomed', () => {
            // Given zoomed content, which the user can drag in every direction
            const {config} = renderPanGesture({scale: 2});

            // When the limits passed to the native gesture are read
            const activeRangeX = getRange(config.activeOffsetX);
            const activeRangeY = getRange(config.activeOffsetY);
            const failRangeX = getRange(config.failOffsetX);

            // Then any move starts the pan and a sideways move does not fail it, because failing would let the system
            // swipe back leave the page while the user is moving the content
            expect(Math.abs(activeRangeX.start ?? NaN)).toBe(0);
            expect(activeRangeX.end).toBe(0);
            expect(Math.abs(activeRangeY.start ?? NaN)).toBe(0);
            expect(activeRangeY.end).toBe(0);
            expect(failRangeX.end).toBeGreaterThan(CANVAS_SIZE.width);
        });

        it('activates on a move down only when swipe down to close is available', () => {
            // Given content that is not zoomed, once with swipe down to close and once without it
            const {config: configWithSwipeDown} = renderPanGesture();
            const {config: configWithoutSwipeDown} = renderPanGesture({shouldDisableSwipeDownToClose: true});

            // When the downward limits passed to the native gesture are read
            const rangeWithSwipeDown = getRange(configWithSwipeDown.activeOffsetY);
            const rangeWithoutSwipeDown = getRange(configWithoutSwipeDown.activeOffsetY);

            // Then only the first one starts on a move down, because the other canvas has nothing to do with that swipe
            expect(rangeWithSwipeDown.end).toBe(20);
            expect(rangeWithoutSwipeDown.end).toBeGreaterThan(SCREEN_HEIGHT);
        });
    });

    describe('starting a swipe down to close', () => {
        it('starts a swipe down when the gesture activates with a single finger on content that is not zoomed', () => {
            // Given content that is not zoomed, where the gesture can only activate on a move down
            const {config, isSwipingDownToClose} = renderPanGesture();

            // When the gesture activates with one finger down
            activatePan(config, 1);

            // Then the swipe down starts, because this is the gesture that closes the canvas
            expect(isSwipingDownToClose.get()).toBe(true);
        });

        it('does not start a swipe down when the gesture activates with two fingers', () => {
            // Given content that is not zoomed, which is the only state where a swipe down can start
            const {config, isSwipingDownToClose} = renderPanGesture();

            // When the gesture activates while two fingers are down
            activatePan(config, 2);

            // Then no swipe down starts, because two fingers are a pinch. Treating it as a swipe used to leave the
            // canvas unable to pan horizontally after a slow vertical pinch.
            expect(isSwipingDownToClose.get()).toBe(false);
        });

        it('does not start a swipe down when the content is zoomed', () => {
            // Given zoomed content, where a drag moves the content
            const {config, isSwipingDownToClose} = renderPanGesture({scale: 2});

            // When the gesture activates with one finger down
            activatePan(config, 1);

            // Then no swipe down starts, because closing the canvas would interrupt the user looking around the content
            expect(isSwipingDownToClose.get()).toBe(false);
        });
    });

    describe('ending a swipe down to close', () => {
        it('ends the swipe down when the gesture finishes without having moved the content', () => {
            // Given a swipe down that started on content that is not zoomed
            const {config, isSwipingDownToClose} = renderPanGesture();
            activatePan(config, 1);
            expect(isSwipingDownToClose.get()).toBe(true);

            // When the gesture ends before any pan update moved the content
            endPan(config);

            // Then the swipe down is over. No snap-back animation runs when the content has not moved, so the gesture has
            // to end the swipe itself, otherwise horizontal panning stays blocked.
            expect(isSwipingDownToClose.get()).toBe(false);
        });

        it('ends the swipe down when the gesture finishes with the content inside its vertical bounds', () => {
            // Given zoomed content that was panned sideways and stayed inside its bounds, with a swipe down still marked as in progress
            const {config, isSwipingDownToClose} = renderPanGesture({scale: 2, offsetX: 10, isSwipingDownToClose: true});

            // When the gesture ends, which is the last point where a swipe left in progress can be cleared
            endPan(config);

            // Then the swipe down is over, because content inside its vertical bounds does not run the snap-back
            // animation that would otherwise end it
            expect(isSwipingDownToClose.get()).toBe(false);
        });

        it('ends the swipe down when the gesture finishes while the pager is being swiped', () => {
            // Given a swipe down still marked as in progress while the pager around the canvas is being swiped
            const {config, isSwipingDownToClose} = renderPanGesture({isPagerScrolling: true, isSwipingDownToClose: true});

            // When the gesture ends, which is the last point where a swipe left in progress can be cleared
            endPan(config);

            // Then the swipe down is over, because the gesture skips returning the content to its bounds while the pager
            // is being swiped
            expect(isSwipingDownToClose.get()).toBe(false);
        });

        it('closes the canvas when a single finger swipes far enough down', async () => {
            // Given a swipe down that started on content that is not zoomed
            const onSwipeDown = jest.fn();
            const {config, isSwipingDownToClose} = renderPanGesture({onSwipeDown});
            activatePan(config, 1);

            // When the finger drags the content down by a full screen height and the gesture ends
            updatePan(config, {numberOfPointers: 1, changeX: 0, changeY: SCREEN_HEIGHT});
            endPan(config);
            await Promise.resolve();

            // Then the canvas is closed and the swipe down is over, so the one-finger gesture keeps working
            expect(onSwipeDown).toHaveBeenCalledTimes(1);
            expect(isSwipingDownToClose.get()).toBe(false);
        });
    });

    describe('panning after a pinch', () => {
        it('pans the content horizontally after two fingers spread apart vertically', () => {
            // Given content that is not zoomed, on which two fingers spread apart vertically, as at the start of a pinch
            const {config, panTranslateX} = renderPanGesture();
            activatePan(config, 2);
            endPan(config);

            // When one finger then drags sideways
            updatePan(config, {numberOfPointers: 1, changeX: 25, changeY: 0});

            // Then the content follows the finger, which is what the stuck swipe down used to prevent
            expect(panTranslateX.get()).toBe(25);
        });
    });
});
