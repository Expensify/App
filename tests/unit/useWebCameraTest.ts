/** Verify that the camera is only started an extra time when the browser can't tell the regular lens without it. */
import {act, renderHook, waitFor} from '@testing-library/react-native';

import useWebCamera from '@hooks/useWebCamera.web';

import createMock from '../utils/createMock';

const FRONT = 'front';
const ULTRA_WIDE = 'ultra-wide';
const REGULAR = 'regular';
const TELEPHOTO = 'telephoto';
const MICROPHONE = createMock<MediaDeviceInfo>({kind: 'audioinput', deviceId: 'microphone'});
const DEFAULT_CONSTRAINTS = {facingMode: {exact: 'environment'}};

const originalMediaDevices = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices');
const originalPermissions = Object.getOwnPropertyDescriptor(navigator, 'permissions');

const mockIsMobile = jest.fn<boolean, []>();
const mockIsMobileWebKit = jest.fn<boolean, []>();
const mockIsFocused = jest.fn<boolean, []>();
jest.mock('@libs/Browser', () => ({isMobile: () => mockIsMobile(), isMobileWebKit: () => mockIsMobileWebKit()}));
jest.mock('@react-navigation/native', () => ({useIsFocused: () => mockIsFocused()}));

const startCamera = jest.fn<Promise<MediaStream>, [MediaStreamConstraints]>();
const stopCamera = jest.fn<void, []>();
const listDevices = jest.fn<Promise<MediaDeviceInfo[]>, []>();
const queryPermission = jest.fn<Promise<PermissionStatus>, []>();

function setLenses(...deviceIDs: string[]) {
    listDevices.mockResolvedValue([...deviceIDs.map((deviceId) => createMock<MediaDeviceInfo>({kind: 'videoinput', deviceId})), MICROPHONE]);
}

function setPermission(state: PermissionState) {
    queryPermission.mockResolvedValue(createMock<PermissionStatus>({state}));
}

function createStream(settings: MediaTrackSettings & {zoom?: number} = {}) {
    const track = createMock<MediaStreamTrack>({stop: stopCamera, getSettings: () => settings});
    return createMock<MediaStream>({getTracks: () => [track]});
}

function restoreProperty(name: string, descriptor: PropertyDescriptor | undefined) {
    if (descriptor) {
        Object.defineProperty(navigator, name, descriptor);
        return;
    }
    Reflect.deleteProperty(navigator, name);
}

describe('useWebCamera', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockIsMobile.mockReturnValue(true);
        mockIsMobileWebKit.mockReturnValue(false);
        mockIsFocused.mockReturnValue(true);
        startCamera.mockReset().mockResolvedValue(createStream());
        listDevices.mockReset();
        queryPermission.mockReset();
        setLenses(FRONT, ULTRA_WIDE, REGULAR);
        setPermission('granted');
        Object.defineProperty(navigator, 'mediaDevices', {value: {getUserMedia: startCamera, enumerateDevices: listDevices}, configurable: true});
        Object.defineProperty(navigator, 'permissions', {value: {query: queryPermission}, configurable: true});
    });

    afterAll(() => {
        restoreProperty('mediaDevices', originalMediaDevices);
        restoreProperty('permissions', originalPermissions);
    });

    it('uses the last lens of the list without starting the camera when it is allowed', async () => {
        // Given a phone with several lenses on which the camera is already allowed
        // When a camera screen opens
        const {result} = renderHook(() => useWebCamera());

        // Then the viewfinder gets the regular lens, and the camera is not started an extra time because that delays the picture
        await waitFor(() => expect(result.current.videoConstraints).toEqual({deviceId: REGULAR}));
        expect(result.current.cameraPermissionState).toBe('granted');
        expect(startCamera).not.toHaveBeenCalled();
    });

    it('does not start the camera an extra time when the user comes back to the tab', async () => {
        // Given an open viewfinder that is turned off because the user went to another tab
        const {result, rerender} = renderHook(() => useWebCamera());
        await waitFor(() => expect(result.current.videoConstraints).toEqual({deviceId: REGULAR}));
        mockIsFocused.mockReturnValue(false);
        rerender({});
        expect(result.current.videoConstraints).toBeUndefined();

        // When the user comes back
        mockIsFocused.mockReturnValue(true);
        rerender({});

        // Then the lens is read from the list again, and the viewfinder is the only one that starts the camera
        await waitFor(() => expect(listDevices).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(result.current.videoConstraints).toEqual({deviceId: REGULAR}));
        expect(startCamera).not.toHaveBeenCalled();
    });

    it('does not use a lens that is gone at the next visit', async () => {
        // Given a first visit that used the regular lens
        const firstVisit = renderHook(() => useWebCamera());
        await waitFor(() => expect(firstVisit.result.current.videoConstraints).toEqual({deviceId: REGULAR}));
        firstVisit.unmount();

        // When that lens is no longer in the list at the next visit
        setLenses(FRONT, ULTRA_WIDE);
        const {result} = renderHook(() => useWebCamera());

        // Then the last lens of the new list is used, because a remembered one could not be opened
        await waitFor(() => expect(result.current.videoConstraints).toEqual({deviceId: ULTRA_WIDE}));
        expect(startCamera).not.toHaveBeenCalled();
    });

    it('starts the camera to find the lens when the browser hides the IDs', async () => {
        // Given a browser that hides the IDs until the page has used the camera
        setLenses('');
        startCamera.mockImplementation(() => {
            setLenses(FRONT, ULTRA_WIDE, REGULAR);
            return Promise.resolve(createStream());
        });

        // When a camera screen opens
        const {result} = renderHook(() => useWebCamera());

        // Then the camera is started once and stopped again, because the lens can't be chosen without the IDs
        await waitFor(() => expect(result.current.videoConstraints).toEqual({deviceId: REGULAR}));
        expect(startCamera).toHaveBeenCalledTimes(1);
        expect(stopCamera).toHaveBeenCalledTimes(1);
    });

    it('starts the camera to find the lens when the list cannot be read', async () => {
        // Given a browser that fails to list the lenses
        listDevices.mockRejectedValue(new Error('Not available'));

        // When a camera screen opens
        const {result} = renderHook(() => useWebCamera());

        // Then the viewfinder still opens with any back camera, so that the user can take a photo
        await waitFor(() => expect(result.current.videoConstraints).toEqual(DEFAULT_CONSTRAINTS));
        expect(startCamera).toHaveBeenCalledTimes(1);
        expect(stopCamera).toHaveBeenCalledTimes(1);
    });

    it('opens any back camera when the browser has no list of lenses', async () => {
        // Given a browser without enumerateDevices
        Object.defineProperty(navigator, 'mediaDevices', {value: {getUserMedia: startCamera}, configurable: true});

        // When a camera screen opens
        const {result} = renderHook(() => useWebCamera());

        // Then the viewfinder opens with any back camera, and the user doesn't see the permission page
        await waitFor(() => expect(result.current.videoConstraints).toEqual(DEFAULT_CONSTRAINTS));
        expect(result.current.cameraPermissionState).toBe('granted');
        expect(startCamera).toHaveBeenCalledTimes(1);
    });

    it('finds the regular lens with a running camera in WebKit', async () => {
        // Given an iPhone browser, where the last lens can be the telephoto one
        mockIsMobileWebKit.mockReturnValue(true);
        setLenses(FRONT, REGULAR, TELEPHOTO);
        startCamera.mockResolvedValue(createStream({deviceId: REGULAR, zoom: 1}));

        // When a camera screen opens
        const {result} = renderHook(() => useWebCamera());

        // Then the lens comes from the running camera, because only its zoom tells which one is the regular lens
        await waitFor(() => expect(result.current.videoConstraints).toEqual({deviceId: REGULAR}));
        expect(startCamera).toHaveBeenCalledTimes(1);
        expect(stopCamera).toHaveBeenCalledTimes(1);
    });

    it('starts the camera only on request while the permission has not been given', async () => {
        // Given a first visit, where the camera is neither allowed nor blocked
        setPermission('prompt');
        const {result} = renderHook(() => useWebCamera());
        await waitFor(() => expect(result.current.isQueriedPermissionState).toBe(true));
        expect(result.current.cameraPermissionState).toBe('prompt');
        expect(listDevices).not.toHaveBeenCalled();
        expect(startCamera).not.toHaveBeenCalled();

        // When the user presses Continue on the permission page
        act(() => result.current.requestCameraPermission());

        // Then the camera is started, because this is what makes the browser ask for the permission
        await waitFor(() => expect(result.current.videoConstraints).toEqual({deviceId: REGULAR}));
        expect(result.current.cameraPermissionState).toBe('granted');
        expect(startCamera).toHaveBeenCalledTimes(1);
    });

    it('shows the permission page when the permission was taken back since the last visit', async () => {
        // Given a first visit with an allowed camera
        const firstVisit = renderHook(() => useWebCamera());
        await waitFor(() => expect(firstVisit.result.current.videoConstraints).toEqual({deviceId: REGULAR}));
        firstVisit.unmount();

        // When the camera is blocked at the next visit
        setPermission('denied');
        const {result} = renderHook(() => useWebCamera());

        // Then the viewfinder doesn't open, because the user has to allow the camera first
        await waitFor(() => expect(result.current.isQueriedPermissionState).toBe(true));
        expect(result.current.cameraPermissionState).toBe('denied');
        expect(result.current.videoConstraints).toBeUndefined();
        expect(startCamera).not.toHaveBeenCalled();
    });

    it('shows the permission page when the camera is refused', async () => {
        // Given a first visit where the user is going to refuse the camera
        setPermission('prompt');
        startCamera.mockRejectedValue(new Error('Permission denied'));
        const {result} = renderHook(() => useWebCamera());
        await waitFor(() => expect(result.current.isQueriedPermissionState).toBe(true));

        // When the user presses Continue and refuses
        act(() => result.current.requestCameraPermission());

        // Then the permission page explains how to allow it, instead of an endless spinner
        await waitFor(() => expect(result.current.cameraPermissionState).toBe('denied'));
    });

    it('leaves the camera alone on a computer', async () => {
        // Given a desktop browser, which has no viewfinder
        mockIsMobile.mockReturnValue(false);

        // When the hook is used with an allowed camera
        const {result} = renderHook(() => useWebCamera());

        // Then nothing turns the camera on
        await waitFor(() => expect(result.current.isQueriedPermissionState).toBe(true));
        expect(listDevices).not.toHaveBeenCalled();
        expect(startCamera).not.toHaveBeenCalled();
        expect(result.current.videoConstraints).toBeUndefined();
    });
});
