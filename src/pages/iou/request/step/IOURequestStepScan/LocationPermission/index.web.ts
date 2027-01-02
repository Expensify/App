import CONST from '@src/CONST';

import type {PermissionStatus} from 'react-native-permissions';

import {RESULTS} from 'react-native-permissions';

function requestLocationPermission(): Promise<PermissionStatus> {
    return new Promise((resolve) => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                () => resolve(RESULTS.GRANTED),
                (error) => resolve(error.TIMEOUT || error.POSITION_UNAVAILABLE ? RESULTS.BLOCKED : RESULTS.DENIED),
                {
                    timeout: CONST.GPS.TIMEOUT,
                    enableHighAccuracy: true,
                },
            );
        } else {
            resolve(RESULTS.UNAVAILABLE);
        }
    });
}

async function getLocationPermission(): Promise<PermissionStatus> {
    try {
        if (typeof navigator === 'undefined' || !navigator.geolocation || typeof navigator.permissions?.query !== 'function') {
            return RESULTS.UNAVAILABLE;
        }

        const result = await navigator.permissions.query({name: 'geolocation'});
        if (result.state === 'prompt') {
            return RESULTS.DENIED;
        }
        return result.state === 'granted' ? RESULTS.GRANTED : RESULTS.BLOCKED;
    } catch {
        // Query support is separate from Geolocation support; submission can still attempt a browser location read.
        return RESULTS.UNAVAILABLE;
    }
}

export {requestLocationPermission, getLocationPermission};
