import {render} from '@testing-library/react-native';

import ScreenVisibilityProvider from '@components/ScreenWrapper/ScreenVisibilityProvider';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import AnimatedEmptyStateBackground from '@pages/inbox/report/AnimatedEmptyStateBackground';

import CONST from '@src/CONST';

import React from 'react';
import {PixelRatio} from 'react-native';

type MockSensorReading = {x: number; y: number; z: number; interfaceOrientation: number};

type MockReaction = {
    prepare: () => MockSensorReading;
    react: (reading: MockSensorReading, previous: MockSensorReading | null) => void;
};

type MockTransform = Array<{translateX?: number; translateY?: number; scale?: number}>;

// How many gyroscope listeners are mounted, so a test can tell whether the background is still listening
let mockSensorListenerCount = 0;
const mockReactions = new Set<MockReaction>();
let mockSensorReading: MockSensorReading = {x: 0, y: 0, z: 0, interfaceOrientation: 0};
let mockStyleUpdater: (() => {transform?: MockTransform}) | undefined;
let mockIsReducedMotionEnabled = false;

// The Reanimated mock runs no worklets, so these hooks are replaced with versions that run them when a reading arrives.
// Like the real hooks, the sensor and the reaction start in an effect and stop when their component unmounts.
jest.mock('react-native-reanimated', () => {
    const {useEffect} = jest.requireActual<typeof React>('react');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...require('react-native-reanimated/mock'),
        clamp: (value: number, lowerBound: number, upperBound: number) => Math.min(Math.max(value, lowerBound), upperBound),
        useReducedMotion: () => mockIsReducedMotionEnabled,
        useAnimatedSensor: () => {
            useEffect(() => {
                mockSensorListenerCount++;
                return () => {
                    mockSensorListenerCount--;
                };
            }, []);
            return {sensor: {get: () => mockSensorReading}, unregister: () => {}, isAvailable: true};
        },
        useAnimatedReaction: (prepare: MockReaction['prepare'], react: MockReaction['react']) => {
            useEffect(() => {
                const reaction = {prepare, react};
                mockReactions.add(reaction);
                return () => {
                    mockReactions.delete(reaction);
                };
            }, [prepare, react]);
        },
        useAnimatedStyle: (updater: () => {transform?: MockTransform}) => {
            mockStyleUpdater = updater;
            return updater();
        },
    };
});

jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
const mockedUseResponsiveLayout = jest.mocked(useResponsiveLayout);

jest.mock('@hooks/useStyleUtils', () => () => ({
    getReportWelcomeBackgroundContainerStyle: () => ({}),
    getReportWelcomeBackgroundImageStyle: () => ({}),
}));
jest.mock('@hooks/useThemeIllustrations', () => () => ({EmptyStateBackgroundImage: () => null}));
jest.mock('@hooks/useWindowDimensions', () => () => ({windowWidth: 300, windowHeight: 700}));
jest.mock('@components/ImageSVG', () => () => null);

// One screen pixel in the units of the style
const ONE_PIXEL = 1 / PixelRatio.get();

function mockLayout(shouldUseNarrowLayout: boolean) {
    mockedUseResponsiveLayout.mockReturnValue({...CONST.NAVIGATION_TESTS.DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE, shouldUseNarrowLayout});
}

function renderBackground(isScreenVisible = true) {
    return render(
        <ScreenVisibilityProvider isVisible={isScreenVisible}>
            <AnimatedEmptyStateBackground />
        </ScreenVisibilityProvider>,
    );
}

/** Delivers one gyroscope reading and runs what Reanimated runs on the next frame. Returns the image's transform. */
function receiveReading(x: number, y: number): MockTransform | undefined {
    mockSensorReading = {x, y, z: 0, interfaceOrientation: 0};
    for (const {prepare, react} of mockReactions) {
        react(prepare(), null);
    }
    return mockStyleUpdater?.().transform;
}

/** The gyroscope reading that moves the image by the given shift, in the units of the style */
function getReadingForShift(shift: number) {
    return shift / CONST.ANIMATION_GYROSCOPE_VALUE;
}

describe('AnimatedEmptyStateBackground', () => {
    beforeEach(() => {
        mockSensorListenerCount = 0;
        mockReactions.clear();
        mockSensorReading = {x: 0, y: 0, z: 0, interfaceOrientation: 0};
        mockStyleUpdater = undefined;
        mockIsReducedMotionEnabled = false;
        mockLayout(true);
    });

    it('listens to the gyroscope on a narrow screen that the user can see', () => {
        renderBackground();

        expect(mockSensorListenerCount).toBe(1);
    });

    it('does not listen to the gyroscope on a wide layout, where the image does not move', () => {
        mockLayout(false);
        renderBackground();

        expect(mockSensorListenerCount).toBe(0);
    });

    it('does not listen to the gyroscope when reduced motion is on', () => {
        mockIsReducedMotionEnabled = true;
        renderBackground();

        expect(mockSensorListenerCount).toBe(0);
    });

    it('stops listening to the gyroscope while its screen is covered and listens again when it is uncovered', () => {
        const {rerender} = renderBackground(false);
        expect(mockSensorListenerCount).toBe(0);

        rerender(
            <ScreenVisibilityProvider isVisible>
                <AnimatedEmptyStateBackground />
            </ScreenVisibilityProvider>,
        );
        expect(mockSensorListenerCount).toBe(1);

        rerender(
            <ScreenVisibilityProvider isVisible={false}>
                <AnimatedEmptyStateBackground />
            </ScreenVisibilityProvider>,
        );
        expect(mockSensorListenerCount).toBe(0);
    });

    it('keeps the image still for readings that add up to less than a screen pixel and moves it by their full sum after that', () => {
        renderBackground();

        // A phone lying on a table keeps reporting tiny rotations
        const tinyReading = getReadingForShift(0.3 * ONE_PIXEL);
        let transform = receiveReading(-tinyReading, tinyReading);
        expect(transform?.at(0)?.translateX).toBe(0);
        expect(transform?.at(1)?.translateY).toBe(0);

        receiveReading(-tinyReading, tinyReading);
        transform = receiveReading(-tinyReading, tinyReading);
        expect(transform?.at(0)?.translateX).toBe(0);
        expect(transform?.at(1)?.translateY).toBe(0);

        // The fourth reading takes the sum past a pixel, so the image moves by everything the phone turned
        transform = receiveReading(-tinyReading, tinyReading);
        expect(transform?.at(0)?.translateX).toBeCloseTo(1.2 * ONE_PIXEL);
        expect(transform?.at(1)?.translateY).toBeCloseTo(1.2 * ONE_PIXEL);
    });
});
