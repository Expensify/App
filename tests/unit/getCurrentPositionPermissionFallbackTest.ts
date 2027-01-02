import getCurrentPosition from '@libs/getCurrentPosition';
import {GeolocationErrorCode} from '@libs/getCurrentPosition/getCurrentPosition.types';
import getCurrentPositionWithinCap from '@libs/getCurrentPosition/getCurrentPositionWithinCap';

import CONST from '@src/CONST';

import {getCurrentPositionAsync, requestForegroundPermissionsAsync} from 'expo-location';

jest.mock('expo-location', () => ({
    PermissionStatus: {GRANTED: 'granted'},
    requestForegroundPermissionsAsync: jest.fn(),
    getCurrentPositionAsync: jest.fn(),
}));

describe('submission location fallback', () => {
    const position = {coords: {latitude: 12, longitude: 34, altitude: null, accuracy: null, altitudeAccuracy: null, heading: null, speed: null}, timestamp: 0};

    beforeEach(() => {
        jest.clearAllMocks();
        jest.useFakeTimers();
    });

    afterEach(() => jest.useRealTimers());

    it('uses browser location without asking Expo for permission again', async () => {
        // Given Expo permission requests would reject but its position reader succeeds
        jest.mocked(requestForegroundPermissionsAsync).mockRejectedValue(new Error('query unsupported'));
        jest.mocked(getCurrentPositionAsync).mockResolvedValue(position);
        const settled = jest.fn();

        // When submission uses the direct fallback
        getCurrentPositionWithinCap(settled, true);
        await Promise.resolve();

        // Then GPS is returned without the unsupported prerequisite
        expect(requestForegroundPermissionsAsync).not.toHaveBeenCalled();
        expect(settled).toHaveBeenCalledWith({lat: 12, long: 34}, CONST.TELEMETRY.SUBMIT_EXPENSE_LOCATION_SOURCE.WAITED);
        jest.advanceTimersByTime(CONST.GPS.SUBMIT_WAIT_TIMEOUT);
        expect(settled).toHaveBeenCalledTimes(1);
    });

    it('reports a rejected permission request through the error callback', async () => {
        // Given permission querying succeeds elsewhere but Expo's second query rejects
        jest.mocked(requestForegroundPermissionsAsync).mockRejectedValue(new Error('query failed'));
        const success = jest.fn();
        const error = jest.fn();

        // When the ordinary reader requests permission
        await expect(getCurrentPosition(success, error)).resolves.toBeUndefined();

        // Then it cannot escape as an unhandled rejection or start a position read
        expect(success).not.toHaveBeenCalled();
        expect(error).toHaveBeenCalledTimes(1);
        expect(getCurrentPositionAsync).not.toHaveBeenCalled();
    });

    it('submits without GPS exactly once when the browser denies the fallback read', async () => {
        // Given the browser itself denies location
        jest.mocked(getCurrentPositionAsync).mockRejectedValue({code: GeolocationErrorCode.PERMISSION_DENIED, message: 'denied'});
        const settled = jest.fn();

        // When the direct read runs
        getCurrentPositionWithinCap(settled, true);
        await Promise.resolve();
        jest.advanceTimersByTime(CONST.GPS.SUBMIT_WAIT_TIMEOUT);

        // Then denial releases the write without GPS and the cap cannot submit twice
        expect(settled).toHaveBeenCalledTimes(1);
        expect(settled).toHaveBeenCalledWith(undefined, CONST.TELEMETRY.SUBMIT_EXPENSE_LOCATION_SOURCE.NONE);
    });
});
