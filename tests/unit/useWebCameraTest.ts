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
jest.mock('@libs/Browser', () => ({isMobile: () => mockIsMobile(), isMobileWebKit: () => mockIsMobileWebKit()}));
jest.mock('@react-navigation/native', () => ({useIsFocused: () => true}));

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
        const {result} = renderHook(() => useWebCamera());

        await waitFor(() => expect(result.current.videoConstraints).toEqual({deviceId: REGULAR}));
        expect(result.current.cameraPermissionState).toBe('granted');
        expect(startCamera).not.toHaveBeenCalled();
    });

    it('does not use a lens that is gone at the next visit', async () => {
        const firstVisit = renderHook(() => useWebCamera());
        await waitFor(() => expect(firstVisit.result.current.videoConstraints).toEqual({deviceId: REGULAR}));
        firstVisit.unmount();

        setLenses(FRONT, ULTRA_WIDE);
        const {result} = renderHook(() => useWebCamera());

        await waitFor(() => expect(result.current.videoConstraints).toEqual({deviceId: ULTRA_WIDE}));
        expect(startCamera).not.toHaveBeenCalled();
    });

    it('starts the camera to find the lens when the browser hides the IDs', async () => {
        setLenses('');
        startCamera.mockImplementation(() => {
            setLenses(FRONT, ULTRA_WIDE, REGULAR);
            return Promise.resolve(createStream());
        });
        const {result} = renderHook(() => useWebCamera());

        await waitFor(() => expect(result.current.videoConstraints).toEqual({deviceId: REGULAR}));
        expect(startCamera).toHaveBeenCalledTimes(1);
        expect(stopCamera).toHaveBeenCalledTimes(1);
    });

    it('starts the camera to find the lens when the list cannot be read', async () => {
        listDevices.mockRejectedValue(new Error('Not available'));
        const {result} = renderHook(() => useWebCamera());

        await waitFor(() => expect(result.current.videoConstraints).toEqual(DEFAULT_CONSTRAINTS));
        expect(startCamera).toHaveBeenCalledTimes(1);
        expect(stopCamera).toHaveBeenCalledTimes(1);
    });

    it('finds the regular lens with a running camera in WebKit, where the last lens can be the telephoto one', async () => {
        mockIsMobileWebKit.mockReturnValue(true);
        setLenses(FRONT, REGULAR, TELEPHOTO);
        startCamera.mockResolvedValue(createStream({deviceId: REGULAR, zoom: 1}));
        const {result} = renderHook(() => useWebCamera());

        await waitFor(() => expect(result.current.videoConstraints).toEqual({deviceId: REGULAR}));
        expect(startCamera).toHaveBeenCalledTimes(1);
        expect(stopCamera).toHaveBeenCalledTimes(1);
    });

    it('starts the camera only on request while the permission has not been given', async () => {
        setPermission('prompt');
        const {result} = renderHook(() => useWebCamera());
        await waitFor(() => expect(result.current.isQueriedPermissionState).toBe(true));
        expect(result.current.cameraPermissionState).toBe('prompt');
        expect(listDevices).not.toHaveBeenCalled();
        expect(startCamera).not.toHaveBeenCalled();

        act(() => result.current.requestCameraPermission());

        await waitFor(() => expect(result.current.videoConstraints).toEqual({deviceId: REGULAR}));
        expect(result.current.cameraPermissionState).toBe('granted');
        expect(startCamera).toHaveBeenCalledTimes(1);
    });

    it('shows the permission page when the permission was taken back since the last visit', async () => {
        const firstVisit = renderHook(() => useWebCamera());
        await waitFor(() => expect(firstVisit.result.current.videoConstraints).toEqual({deviceId: REGULAR}));
        firstVisit.unmount();

        setPermission('denied');
        const {result} = renderHook(() => useWebCamera());

        await waitFor(() => expect(result.current.isQueriedPermissionState).toBe(true));
        expect(result.current.cameraPermissionState).toBe('denied');
        expect(result.current.videoConstraints).toBeUndefined();
        expect(startCamera).not.toHaveBeenCalled();
    });

    it('shows the permission page when the camera is refused', async () => {
        setPermission('prompt');
        startCamera.mockRejectedValue(new Error('Permission denied'));
        const {result} = renderHook(() => useWebCamera());
        await waitFor(() => expect(result.current.isQueriedPermissionState).toBe(true));

        act(() => result.current.requestCameraPermission());

        await waitFor(() => expect(result.current.cameraPermissionState).toBe('denied'));
    });

    it('leaves the camera alone on a computer', async () => {
        mockIsMobile.mockReturnValue(false);
        const {result} = renderHook(() => useWebCamera());

        await waitFor(() => expect(result.current.isQueriedPermissionState).toBe(true));
        expect(listDevices).not.toHaveBeenCalled();
        expect(startCamera).not.toHaveBeenCalled();
        expect(result.current.videoConstraints).toBeUndefined();
    });
});
