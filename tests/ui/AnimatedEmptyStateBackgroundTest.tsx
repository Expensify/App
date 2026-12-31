import {fireEvent, render, screen} from '@testing-library/react-native';

import ScreenVisibilityProvider from '@components/ScreenWrapper/ScreenVisibilityProvider';
import Text from '@components/Text';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import AnimatedEmptyStateBackground from '@pages/inbox/report/AnimatedEmptyStateBackground';

import CONST from '@src/CONST';

import type * as Reanimated from 'react-native-reanimated';

import React from 'react';
import {ErrorBoundary} from 'react-error-boundary';
import {PixelRatio, View} from 'react-native';
import {SensorType} from 'react-native-reanimated';

type MockGyroscopeReading = {x: number; y: number; z: number; interfaceOrientation: number};

type MockRotationReading = {qw: number; qx: number; qy: number; qz: number; interfaceOrientation: number};

type MockSensorReading = MockGyroscopeReading | MockRotationReading;

type MockReaction = {
    prepare: () => MockSensorReading;
    react: (reading: MockSensorReading, previous: MockSensorReading | null) => void;

    /** What the reaction last received, which Reanimated passes to its next run */
    previousReading: MockSensorReading | null;
};

type MockTransform = Array<{translateX?: number; translateY?: number; scale?: number}>;

// Like the real shared value, `set` takes either the next value or a function of the current one
type MockSharedValueUpdater<Value> = (currentValue: Value) => Value;

// How many gyroscope listeners are mounted, so a test can tell whether the background is still listening
let mockSensorListenerCount = 0;
const mockRegisterSensor = jest.fn();
const mockLogWarn = jest.fn();
const mockReactions = new Set<MockReaction>();
const mockStartingReading: MockSensorReading = {x: 0, y: 0, z: 0, interfaceOrientation: 0};
let mockSensorReading: MockSensorReading = mockStartingReading;
let mockStyleUpdater: (() => {transform?: MockTransform}) | undefined;
let mockIsReducedMotionEnabled = false;

// Whether the background prefers the rotation sensor, as it does on Android, and whether the device has one
let mockShouldPreferRotationSensor = false;
let mockHasRotationSensor = true;

// The sensors with a mounted listener
const mockListenedSensors: Reanimated.SensorType[] = [];

// Whether the background counts the frames between readings, as it does on web, where Chrome reads the gyroscope less often than once per frame
let mockShouldCountElapsedFrames = false;

// The Reanimated mock runs no worklets, so these hooks are replaced with versions that run them when a reading arrives.
// Like the real hooks, the sensor and the reaction start in an effect and stop when their component unmounts, the reaction runs
// once on mount with the sensor's starting value, and a shared value keeps its value across renders.
jest.mock('react-native-reanimated', () => {
    const {useEffect, useState} = jest.requireActual<typeof React>('react');
    const reanimatedMock = jest.requireActual<typeof Reanimated>('react-native-reanimated/mock');

    function isUpdater<Value>(nextValue: Value | MockSharedValueUpdater<Value>): nextValue is MockSharedValueUpdater<Value> {
        return typeof nextValue === 'function';
    }

    return {
        ...reanimatedMock,
        clamp: (value: number, lowerBound: number, upperBound: number) => Math.min(Math.max(value, lowerBound), upperBound),
        useReducedMotion: () => mockIsReducedMotionEnabled,
        useSharedValue: <Value,>(initialValue: Value) => {
            const [sharedValue] = useState(() => {
                let value = initialValue;
                return {
                    get: () => value,
                    set: (nextValue: Value | MockSharedValueUpdater<Value>) => {
                        value = isUpdater(nextValue) ? nextValue(value) : nextValue;
                    },
                };
            });
            return sharedValue;
        },
        useAnimatedSensor: (sensorType: Reanimated.SensorType) => {
            const isAvailable = sensorType !== reanimatedMock.SensorType.ROTATION || mockHasRotationSensor;
            useEffect(() => {
                mockRegisterSensor();
                // Like the real hook, a sensor the device does not have gets no listener and throws no error
                if (!isAvailable) {
                    return;
                }
                mockSensorListenerCount++;
                mockListenedSensors.push(sensorType);
                return () => {
                    mockSensorListenerCount--;
                    mockListenedSensors.splice(mockListenedSensors.indexOf(sensorType), 1);
                };
            }, [isAvailable, sensorType]);
            return {sensor: {get: () => (isAvailable ? mockSensorReading : mockStartingReading)}, unregister: () => {}, isAvailable};
        },
        useAnimatedReaction: (prepare: MockReaction['prepare'], react: MockReaction['react']) => {
            useEffect(() => {
                react(mockStartingReading, null);
                const reaction = {prepare, react, previousReading: mockStartingReading};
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

jest.mock('@pages/inbox/report/gyroscopeSettings', () => ({
    __esModule: true,
    default: {
        sensorConfig: {},
        get shouldCountElapsedFrames() {
            return mockShouldCountElapsedFrames;
        },
        get shouldPreferRotationSensor() {
            return mockShouldPreferRotationSensor;
        },
    },
}));

jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
const mockedUseResponsiveLayout = jest.mocked(useResponsiveLayout);

jest.mock('@hooks/useStyleUtils', () => () => ({
    getReportWelcomeBackgroundContainerStyle: () => ({}),
    getReportWelcomeBackgroundImageStyle: () => ({}),
}));
jest.mock('@hooks/useThemeIllustrations', () => () => ({EmptyStateBackgroundImage: () => null}));
jest.mock('@hooks/useWindowDimensions', () => () => ({windowWidth: 300, windowHeight: 700}));
jest.mock('@components/Text', () => {
    const {Text: MockText} = jest.requireActual<{Text: typeof Text}>('react-native');
    return MockText;
});
jest.mock('@components/ImageSVG', () => {
    const {View: MockView} = jest.requireActual<{View: typeof View}>('react-native');
    return () => <MockView testID="background-image" />;
});
jest.mock('@libs/Log', () => ({
    warn: (...args: unknown[]) => {
        mockLogWarn(...args);
    },
}));

// One screen pixel in the units of the style
const ONE_PIXEL = 1 / PixelRatio.get();

// How far the image may move sideways and up or down, in points, as set in the component
const IMAGE_LIMIT_X = 30;
const IMAGE_LIMIT_Y = 20;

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
    return receiveSensorReading({x, y, z: 0, interfaceOrientation: 0});
}

/** Delivers the rotation reading of a phone that is turned by an angle, in radians, around the axis across (x) or the axis along (y) the screen */
function receiveRotation(axis: 'x' | 'y', angle: number, interfaceOrientation = 0): MockTransform | undefined {
    const sine = Math.sin(angle / 2);
    // Reanimated reports Android's y axis as -z
    return receiveSensorReading({qw: Math.cos(angle / 2), qx: axis === 'x' ? sine : 0, qy: 0, qz: axis === 'y' ? -sine : 0, interfaceOrientation});
}

function receiveSensorReading(nextReading: MockSensorReading): MockTransform | undefined {
    mockSensorReading = nextReading;
    for (const reaction of mockReactions) {
        const reading = reaction.prepare();
        // Like the real hook, a reaction does not run for a sensor that gave no new reading
        if (reading === reaction.previousReading) {
            continue;
        }
        reaction.react(reading, reaction.previousReading);
        reaction.previousReading = reading;
    }
    return mockStyleUpdater?.().transform;
}

/** The gyroscope reading that moves the image by the given shift, in the units of the style */
function getReadingForShift(shift: number) {
    return shift / CONST.ANIMATION_GYROSCOPE_VALUE;
}

/** The turn, in radians, that moves the image by the given shift: the gyroscope adds its value up on each of the 60 frames of a second */
function getTurnForShift(shift: number) {
    return shift / CONST.ANIMATION_GYROSCOPE_VALUE / 60;
}

describe('AnimatedEmptyStateBackground', () => {
    beforeEach(() => {
        mockSensorListenerCount = 0;
        mockRegisterSensor.mockReset();
        mockLogWarn.mockClear();
        mockReactions.clear();
        mockSensorReading = {x: 0, y: 0, z: 0, interfaceOrientation: 0};
        mockStyleUpdater = undefined;
        mockIsReducedMotionEnabled = false;
        mockShouldCountElapsedFrames = false;
        mockShouldPreferRotationSensor = false;
        mockHasRotationSensor = true;
        mockListenedSensors.length = 0;
        mockLayout(true);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('contains denied sensor registration without removing the background or blocking report actions, and does not retry on visibility changes', () => {
        // Given a browser that exposes a gyroscope but refuses to register it in the sensor effect
        const sensorError = new Error('Access to the gyroscope is denied');
        sensorError.name = 'SecurityError';
        mockRegisterSensor.mockImplementation(() => {
            throw sensorError;
        });
        jest.spyOn(console, 'error').mockImplementation(() => {});
        const onReportAction = jest.fn();
        const onAppError = jest.fn();
        const report = (isVisible: boolean) => (
            <ErrorBoundary
                fallbackRender={() => <Text>App error page</Text>}
                onError={onAppError}
            >
                <ScreenVisibilityProvider isVisible={isVisible}>
                    <View>
                        <AnimatedEmptyStateBackground />
                        <Text
                            onPress={onReportAction}
                            sentryLabel={CONST.SENTRY_LABEL.REPORT.REPORT_ACTION_ITEM_CREATED}
                        >
                            Report action
                        </Text>
                    </View>
                </ScreenVisibilityProvider>
            </ErrorBoundary>
        );

        // When the report mounts and sensor registration fails
        const {rerender} = render(report(true));
        fireEvent.press(screen.getByText('Report action'));

        // Then only decorative motion is disabled; the report stays usable and the failure is nonfatal
        expect(screen.getByTestId('background-image')).toBeOnTheScreen();
        expect(onReportAction).toHaveBeenCalledTimes(1);
        expect(screen.queryByText('App error page')).toBeNull();
        expect(onAppError).not.toHaveBeenCalled();
        expect(mockSensorListenerCount).toBe(0);
        expect(mockReactions.size).toBe(0);
        expect(mockStyleUpdater?.().transform).toEqual([{translateX: 0}, {translateY: 0}, {scale: 1.15}]);
        expect(mockLogWarn).toHaveBeenCalledWith('[AnimatedEmptyStateBackground] Gyroscope unavailable, decorative motion disabled', {error: sensorError.message});
        const registrationAttempts = mockRegisterSensor.mock.calls.length;
        expect(registrationAttempts).toBeGreaterThan(0);

        // When the report is covered and uncovered, or its layout changes
        rerender(report(false));
        rerender(report(true));
        mockLayout(false);
        rerender(report(true));
        mockLayout(true);
        rerender(report(true));

        // Then the failed boundary stays mounted and denied access is not retried
        expect(mockRegisterSensor).toHaveBeenCalledTimes(registrationAttempts);
        expect(mockLogWarn).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId('background-image')).toBeOnTheScreen();
        fireEvent.press(screen.getByText('Report action'));
        expect(onReportAction).toHaveBeenCalledTimes(2);
        expect(onAppError).not.toHaveBeenCalled();
    });

    it('releases the sensor and animation reaction when the background unmounts', () => {
        // Given working motion with an active sensor and reaction
        const {unmount} = renderBackground();
        expect(mockSensorListenerCount).toBe(1);
        expect(mockReactions.size).toBe(1);

        // When the report background is removed
        unmount();

        // Then no sensor listener or animation reaction remains active
        expect(mockSensorListenerCount).toBe(0);
        expect(mockReactions.size).toBe(0);
    });

    it('listens to the gyroscope on a narrow screen that the user can see', () => {
        // Given a phone layout, where the image follows the phone's movements
        mockLayout(true);

        // When the screen with the image is the one in front
        renderBackground();

        // Then the gyroscope is read, because the user can see the image move
        expect(mockSensorListenerCount).toBe(1);
    });

    it('does not listen to the gyroscope on a wide layout, where the image does not move', () => {
        // Given a wide layout, where the image never moves
        mockLayout(false);

        // When the screen with the image is the one in front
        renderBackground();

        // Then the gyroscope is not read, because its readings would change nothing on screen
        expect(mockSensorListenerCount).toBe(0);
    });

    it('does not listen to the gyroscope when reduced motion is on', () => {
        // Given the user asked the system for reduced motion, so the image must not move
        mockIsReducedMotionEnabled = true;

        // When the screen with the image is the one in front
        renderBackground();

        // Then the gyroscope is not read, because its readings would change nothing on screen
        expect(mockSensorListenerCount).toBe(0);
    });

    it('stops listening to the gyroscope while its screen is covered and listens again when it is uncovered', () => {
        // Given the screen with the image is covered by another page, so the user cannot see the image
        const {rerender} = renderBackground(false);

        // Then the gyroscope is not read, so a covered screen costs no sensor or frame work
        expect(mockSensorListenerCount).toBe(0);

        // When the page on top is closed and the screen is in front again
        rerender(
            <ScreenVisibilityProvider isVisible>
                <AnimatedEmptyStateBackground />
            </ScreenVisibilityProvider>,
        );

        // Then the gyroscope is read again, so the image follows the phone as before
        expect(mockSensorListenerCount).toBe(1);

        // When another page covers the screen again
        rerender(
            <ScreenVisibilityProvider isVisible={false}>
                <AnimatedEmptyStateBackground />
            </ScreenVisibilityProvider>,
        );

        // Then the gyroscope is released again, so a screen that is covered a second time costs no sensor or frame work either
        expect(mockSensorListenerCount).toBe(0);
    });

    it('keeps the image still for readings that add up to less than a screen pixel and moves it by their full sum after that', () => {
        // Given a phone lying on a table, which keeps reporting tiny rotations
        renderBackground();
        const tinyReading = getReadingForShift(0.3 * ONE_PIXEL);

        // When three of them arrive, adding up to less than a pixel
        receiveReading(-tinyReading, tinyReading);
        receiveReading(-tinyReading, tinyReading);
        let transform = receiveReading(-tinyReading, tinyReading);

        // Then the image stays where it is, because a new style for a shift nobody can see would redraw the whole screen
        expect(transform?.at(0)?.translateX).toBe(0);
        expect(transform?.at(1)?.translateY).toBe(0);

        // When a fourth one takes the sum past a pixel
        transform = receiveReading(-tinyReading, tinyReading);

        // Then the image moves by everything the phone turned, so no movement is lost to the threshold
        expect(transform?.at(0)?.translateX).toBeCloseTo(1.2 * ONE_PIXEL);
        expect(transform?.at(1)?.translateY).toBeCloseTo(1.2 * ONE_PIXEL);
    });

    it('keeps the image still for tiny readings in either direction and moves it the other way once they add up to a screen pixel', () => {
        // Given a phone lying still, whose tiny readings go back and forth around zero
        renderBackground();
        const tinyReading = getReadingForShift(0.3 * ONE_PIXEL);

        // When many of them arrive
        for (const direction of [1, -1, 1, -1, 1, -1, 1, -1]) {
            const transform = receiveReading(direction * tinyReading, direction * tinyReading);

            // Then the image never moves, because readings that cancel out never add up to a pixel
            expect(transform?.at(0)?.translateX).toBe(0);
            expect(transform?.at(1)?.translateY).toBe(0);
        }

        // When the phone then turns slowly the other way, in readings that only add up to a pixel on the fourth one
        receiveReading(tinyReading, -tinyReading);
        receiveReading(tinyReading, -tinyReading);
        receiveReading(tinyReading, -tinyReading);
        const transform = receiveReading(tinyReading, -tinyReading);

        // Then the image moves the other way by the full sum, so negative readings follow the same rule as positive ones
        expect(transform?.at(0)?.translateX).toBeCloseTo(-1.2 * ONE_PIXEL);
        expect(transform?.at(1)?.translateY).toBeCloseTo(-1.2 * ONE_PIXEL);
    });

    it('stops the image at its limits and moves it back as soon as the phone turns back', () => {
        // Given the phone turns much further than the image may move
        renderBackground();
        const largeReading = getReadingForShift(100);

        // When it keeps turning past the limit
        receiveReading(largeReading, largeReading);
        let transform = receiveReading(largeReading, largeReading);

        // Then the image stops at its limits, so it never slides out of its frame
        expect(transform?.at(0)?.translateX).toBe(IMAGE_LIMIT_X);
        expect(transform?.at(1)?.translateY).toBe(-IMAGE_LIMIT_Y);

        // When the phone turns back by a little more than a pixel
        const smallReading = getReadingForShift(1.2 * ONE_PIXEL);
        transform = receiveReading(-smallReading, -smallReading);

        // Then the image moves back by that much at once, because the turn past the limit was not added up
        expect(transform?.at(0)?.translateX).toBeCloseTo(IMAGE_LIMIT_X - 1.2 * ONE_PIXEL);
        expect(transform?.at(1)?.translateY).toBeCloseTo(-IMAGE_LIMIT_Y + 1.2 * ONE_PIXEL);
    });

    it('keeps the image where it was while its screen is covered and moves on from there when the screen is uncovered', () => {
        // Given the phone has turned the image a few pixels away from the middle
        const {rerender} = renderBackground();
        const reading = getReadingForShift(5 * ONE_PIXEL);
        receiveReading(-reading, reading);

        // When another page covers the screen and the phone turns meanwhile
        rerender(
            <ScreenVisibilityProvider isVisible={false}>
                <AnimatedEmptyStateBackground />
            </ScreenVisibilityProvider>,
        );
        let transform = receiveReading(-reading, reading);

        // Then the image rests, because nobody can see it and the gyroscope is released
        expect(transform?.at(0)?.translateX).toBeCloseTo(5 * ONE_PIXEL);
        expect(transform?.at(1)?.translateY).toBeCloseTo(5 * ONE_PIXEL);

        // When the page on top is closed
        rerender(
            <ScreenVisibilityProvider isVisible>
                <AnimatedEmptyStateBackground />
            </ScreenVisibilityProvider>,
        );
        transform = mockStyleUpdater?.().transform;

        // Then the image is still where the user last saw it, so it does not jump back to the middle
        expect(transform?.at(0)?.translateX).toBeCloseTo(5 * ONE_PIXEL);
        expect(transform?.at(1)?.translateY).toBeCloseTo(5 * ONE_PIXEL);

        // When the phone turns again, now that the gyroscope is read again
        const smallReading = getReadingForShift(2 * ONE_PIXEL);
        transform = receiveReading(-smallReading, smallReading);

        // Then the image moves on from where it was, because the new listener starts from the kept position and not from the middle
        expect(transform?.at(0)?.translateX).toBeCloseTo(7 * ONE_PIXEL);
        expect(transform?.at(1)?.translateY).toBeCloseTo(7 * ONE_PIXEL);
    });

    it('on web, moves the image as far for a reading that comes after several frames as for a reading on every frame', () => {
        // Given web, where Chrome gives fewer readings than frames, and a clock the test controls
        mockShouldCountElapsedFrames = true;
        let now = 1000;
        jest.spyOn(performance, 'now').mockImplementation(() => now);
        renderBackground();
        const reading = getReadingForShift(ONE_PIXEL);

        // When the first reading arrives
        let transform = receiveReading(-reading, reading);

        // Then it counts for one frame, because there is no earlier reading to measure from
        expect(transform?.at(0)?.translateX).toBeCloseTo(ONE_PIXEL);

        // When the next reading arrives 200 ms later, the gap between readings when Chrome reads 5 times a second
        now += 200;
        transform = receiveReading(-reading, reading);

        // Then it counts for the 12 frames since the previous one, so the image moves as far as if a reading had come on every frame
        expect(transform?.at(0)?.translateX).toBeCloseTo(13 * ONE_PIXEL);
        expect(transform?.at(1)?.translateY).toBeCloseTo(13 * ONE_PIXEL);

        // When a reading arrives after a 2-second pause, for example after the browser tab was in the background
        now += 2000;
        transform = receiveReading(-reading, reading);

        // Then it counts for no more than 12 frames, so the pause does not throw the image to its limit
        expect(transform?.at(0)?.translateX).toBeCloseTo(25 * ONE_PIXEL);
    });

    describe('on Android, where the rotation sensor is preferred', () => {
        beforeEach(() => {
            mockShouldPreferRotationSensor = true;
        });

        it('listens to the rotation sensor and not to the gyroscope', () => {
            // Given a device with a rotation sensor

            // When the screen with the image is the one in front
            renderBackground();

            // Then only the rotation sensor is read, because the gyroscope would wake the app at the fastest rate any listener in the app asks for
            expect(mockListenedSensors).toEqual([SensorType.ROTATION]);
        });

        it('listens to the gyroscope on a device without a rotation sensor and moves the image with it', () => {
            // Given a device without a rotation sensor
            mockHasRotationSensor = false;

            // When the screen with the image is the one in front and the phone turns
            const {unmount} = renderBackground();
            const reading = getReadingForShift(5 * ONE_PIXEL);
            expect(mockListenedSensors).toEqual([SensorType.GYROSCOPE]);
            const transform = receiveReading(-reading, reading);

            // Then the image follows the gyroscope as before
            expect(transform?.at(0)?.translateX).toBeCloseTo(5 * ONE_PIXEL);
            expect(transform?.at(1)?.translateY).toBeCloseTo(5 * ONE_PIXEL);

            // When the report background is removed
            unmount();

            // Then the gyroscope is released
            expect(mockSensorListenerCount).toBe(0);
        });

        it('starts from the position the phone is in and moves the image by the turns after that', () => {
            // Given a phone that is already turned when the screen opens
            renderBackground();
            const start = 1;

            // When the first reading arrives
            let transform = receiveRotation('y', start);

            // Then the image stays in the middle, because the first reading only says where the phone is
            expect(transform?.at(0)?.translateX).toBe(0);

            // When the phone turns
            transform = receiveRotation('y', start + getTurnForShift(5 * ONE_PIXEL));

            // Then the image moves as far as the gyroscope would have moved it
            expect(transform?.at(0)?.translateX).toBeCloseTo(5 * ONE_PIXEL);
            expect(transform?.at(1)?.translateY).toBeCloseTo(0);
        });

        it('moves the image up and down for turns around the axis across the screen', () => {
            // Given a phone whose position is known
            renderBackground();
            receiveRotation('x', 0);

            // When the phone turns around the axis across its screen
            const transform = receiveRotation('x', getTurnForShift(-5 * ONE_PIXEL));

            // Then the image moves up or down only, in the same direction as with the gyroscope
            expect(transform?.at(0)?.translateX).toBeCloseTo(0);
            expect(transform?.at(1)?.translateY).toBeCloseTo(5 * ONE_PIXEL);
        });

        it('follows the axes of the screen when its content is rotated', () => {
            // Given a phone held sideways, so the screen's content is rotated by 90 degrees
            renderBackground();
            receiveRotation('x', 0, 90);

            // When the phone turns around the axis that is now along the screen
            const transform = receiveRotation('x', getTurnForShift(5 * ONE_PIXEL), 90);

            // Then the image moves sideways, as it does for a turn around that axis in portrait
            expect(transform?.at(0)?.translateX).toBeCloseTo(5 * ONE_PIXEL);
            expect(transform?.at(1)?.translateY).toBeCloseTo(0);
        });

        it('does not catch up on turns made during a pause in the readings', () => {
            // Given a phone whose position is known, and a clock the test controls
            let now = 1000;
            jest.spyOn(performance, 'now').mockImplementation(() => now);
            renderBackground();
            receiveRotation('y', 0);

            // When the app was in the background for a minute and the phone is in another position afterwards
            now += 60000;
            let transform = receiveRotation('y', 1);

            // Then the image stays where it was, so it does not jump
            expect(transform?.at(0)?.translateX).toBe(0);

            // When the phone turns after that
            now += 100;
            transform = receiveRotation('y', 1 + getTurnForShift(5 * ONE_PIXEL));

            // Then the image follows again
            expect(transform?.at(0)?.translateX).toBeCloseTo(5 * ONE_PIXEL);
        });

        it('contains a sensor that cannot be registered without removing the background', () => {
            // Given a device that refuses to register the sensor
            mockRegisterSensor.mockImplementation(() => {
                throw new Error('Access to the sensor is denied');
            });
            jest.spyOn(console, 'error').mockImplementation(() => {});

            // When the screen with the image is the one in front
            renderBackground();

            // Then only the decorative motion is disabled
            expect(screen.getByTestId('background-image')).toBeOnTheScreen();
            expect(mockSensorListenerCount).toBe(0);
            expect(mockLogWarn).toHaveBeenCalledTimes(1);
        });
    });
});
