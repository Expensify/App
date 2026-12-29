import type shouldReadLocationDirectly from '@libs/shouldReadLocationDirectly';

import type * as LocationPermissionModule from '@pages/iou/request/step/IOURequestStepScan/LocationPermission';

jest.mock('react-native-permissions', () => ({
    RESULTS: {GRANTED: 'granted', DENIED: 'denied', UNAVAILABLE: 'unavailable', BLOCKED: 'blocked', LIMITED: 'limited'},
}));

// Jest resolves the bare path to the native file, so load the web one by name
const {getLocationPermission} = jest.requireActual<typeof LocationPermissionModule>('@pages/iou/request/step/IOURequestStepScan/LocationPermission/index.web.ts');
const canReadDirectly = jest.requireActual<{default: typeof shouldReadLocationDirectly}>('@libs/shouldReadLocationDirectly/index.web.ts').default;

describe('getLocationPermission on web', () => {
    const originalGeolocation = navigator.geolocation;
    const originalPermissions = navigator.permissions;

    afterEach(() => {
        Object.defineProperty(navigator, 'geolocation', {value: originalGeolocation, configurable: true});
        Object.defineProperty(navigator, 'permissions', {value: originalPermissions, configurable: true});
    });

    it.each([
        undefined,
        {},
        {query: 'not callable'},
        {
            query: () => {
                throw new TypeError('unsupported');
            },
        },
    ])('settles when the query API is missing or throws: %p', async (permissions) => {
        // Given a usable location reader independent of permission query support
        const getCurrentPosition = jest.fn();
        Object.defineProperty(navigator, 'geolocation', {value: {getCurrentPosition}, configurable: true});
        Object.defineProperty(navigator, 'permissions', {value: permissions, configurable: true});

        // When a passive check runs before submission
        const status = await getLocationPermission();

        // Then it never rejects or asks the browser to prompt for location
        expect(status).toBe('unavailable');
        expect(getCurrentPosition).not.toHaveBeenCalled();
        expect(canReadDirectly(status)).toBe(true);
    });

    it.each([
        ['granted', 'granted'],
        ['prompt', 'denied'],
        ['denied', 'blocked'],
    ])('preserves the %s mapping', async (state, expected) => {
        // Given a supported permission query
        Object.defineProperty(navigator, 'geolocation', {value: {}, configurable: true});
        Object.defineProperty(navigator, 'permissions', {value: {query: () => Promise.resolve({state})}, configurable: true});

        // When location permission is checked
        const status = await getLocationPermission();

        // Then supported browsers keep their existing behavior
        expect(status).toBe(expected);
        expect(canReadDirectly(status)).toBe(false);
    });

    it('does not allow a submission read when Geolocation itself is missing', async () => {
        // Given a browser without a location reader
        Object.defineProperty(navigator, 'geolocation', {value: undefined, configurable: true});

        // When permission and submission eligibility are checked
        const status = await getLocationPermission();

        // Then unavailable does not mean a location read can be attempted
        expect(status).toBe('unavailable');
        expect(canReadDirectly(status)).toBe(false);
    });

    it('settles as unavailable when the Permissions API rejects the geolocation query', async () => {
        // Given a browser that has geolocation but rejects a geolocation query in the Permissions API
        Object.defineProperty(navigator, 'geolocation', {value: {}, configurable: true});
        Object.defineProperty(navigator, 'permissions', {value: {query: () => Promise.reject(new TypeError('unsupported'))}, configurable: true});

        // When the permission is checked
        const status = await getLocationPermission();

        // Then it settles instead of hanging, because the scan submit waits on this before it goes out
        expect(status).toBe('unavailable');
    });
});
