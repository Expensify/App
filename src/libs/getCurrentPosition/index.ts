import type {PermissionResponse} from 'expo-location';

import {getCurrentPositionAsync, PermissionStatus, requestForegroundPermissionsAsync} from 'expo-location';

import type {GetCurrentPosition} from './getCurrentPosition.types';

import {GeolocationErrorCode} from './getCurrentPosition.types';
import getGeolocationError from './getGeolocationError';

const getCurrentPosition: GetCurrentPosition = async (success, error, options, shouldSkipPermissionRequest = false) => {
    try {
        // Expo's web permission request requires the Permissions API, but its position reader does not.
        if (!shouldSkipPermissionRequest) {
            const foregroundPermissionResponse: PermissionResponse = await requestForegroundPermissionsAsync();
            if (foregroundPermissionResponse.status !== PermissionStatus.GRANTED) {
                error({code: GeolocationErrorCode.PERMISSION_DENIED, message: 'User denied access to location.'});
                return;
            }
        }
        const currentPosition = await getCurrentPositionAsync(options);
        success(currentPosition);
    } catch (caughtError) {
        const geolocationError = getGeolocationError(caughtError);
        error(geolocationError);
    }
};

export default getCurrentPosition;
