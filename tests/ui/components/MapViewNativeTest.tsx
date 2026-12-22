import {act, fireEvent, render, screen} from '@testing-library/react-native';

import MapView from '@components/MapView/MapView';
import type {MapViewProps, WayPoint} from '@components/MapView/MapViewTypes';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';

type Coordinate = [number, number];
type UserLocation = {longitude: number; latitude: number};

const mockSetCamera = jest.fn();
const mockUseOnyx = jest.fn();
// Records the handlers the component gives the map, so a test can act as the user on the map
const mockMapHandlers = jest.fn<void, [{onTouchStart?: () => void}]>();
// Lets a test hide the map's tab
let mockIsFocused = true;
const mockNavigation = {isFocused: () => mockIsFocused};

jest.mock('@rnmapbox/maps', () => {
    const ReactActual = jest.requireActual<typeof React>('react');
    function MockMapView({onTouchStart, children}: {onTouchStart?: () => void; children?: React.ReactNode}) {
        mockMapHandlers({onTouchStart});
        return children;
    }
    // The camera calls the component makes are what these tests count, so the camera only exposes setCamera
    function MockCamera({ref}: {ref?: React.Ref<{setCamera: typeof mockSetCamera}>}) {
        ReactActual.useImperativeHandle(ref, () => ({setCamera: mockSetCamera}), []);
        return null;
    }
    return {__esModule: true, default: {MapView: MockMapView, Camera: MockCamera, setAccessToken: jest.fn()}, MarkerView: () => null};
});
jest.mock('@components/Button', () => {
    const ReactActual = jest.requireActual<typeof React>('react');
    const {Pressable} = jest.requireActual<{
        Pressable: React.ComponentType<{onPress: () => void; accessibilityLabel: string; accessibilityRole: string}>;
    }>('react-native');
    function MockButton({onPress, accessibilityLabel}: {onPress: () => void; accessibilityLabel: string}) {
        return ReactActual.createElement(Pressable, {onPress, accessibilityLabel, accessibilityRole: 'button'});
    }
    MockButton.Icon = () => null;
    return MockButton;
});
jest.mock('@components/ImageSVG', () => () => null);
jest.mock('@components/MapView/Compass', () => () => null);
jest.mock('@components/MapView/Directions', () => () => null);
jest.mock('@components/MapView/MapMarkerIcon', () => () => null);
jest.mock('@components/MapView/PendingMapView', () => () => null);
jest.mock('@components/MapView/responder', () => ({panHandlers: {}}));
jest.mock('@components/MapView/useAccessToken', () => jest.fn(() => true));
jest.mock('@components/MapView/useMapboxLanguage', () => jest.fn());
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (...args: unknown[]) => mockUseOnyx(...args) as unknown,
}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useTheme', () => jest.fn(() => ({})));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => ({})));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key, preferredLocale: 'en'})));
jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));
jest.mock('@libs/actions/UserLocation', () => ({clearUserLocation: jest.fn(), setUserLocation: jest.fn()}));
jest.mock('@libs/getCurrentPosition', () => jest.fn());
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'),
    // The focus framing and the device location read are not what these tests cover, the stored location is set directly instead
    useFocusEffect: jest.fn(),
    useNavigation: () => mockNavigation,
}));

let mockUserLocation: UserLocation | undefined;

const INITIAL_LOCATION: Coordinate = [-122.4194, 37.7749];
const DEVICE_LOCATION: UserLocation = {longitude: -122.41, latitude: 37.77};
const START: Coordinate = [-122.4, 37.78];

// Every parent render builds new arrays and objects, so each call returns fresh references for the same values
function buildProps(overrides: Partial<MapViewProps> = {}): MapViewProps {
    return {
        accessToken: 'token',
        style: {},
        styleURL: CONST.MAPBOX.STYLE_URL,
        mapPadding: CONST.MAPBOX.PADDING,
        initialState: {location: [INITIAL_LOCATION[0], INITIAL_LOCATION[1]], zoom: CONST.MAPBOX.DEFAULT_ZOOM},
        waypoints: [],
        directionCoordinates: [],
        ...overrides,
    };
}

function buildSingleWaypoint(): WayPoint[] {
    return [{id: 'waypoint0', coordinate: [START[0], START[1]], markerType: 'START_WAYPOINT'}];
}

// Renders the map and forgets the camera calls made while mounting, so tests count only what happens next
function renderMap(props: MapViewProps) {
    const result = render(<MapView {...props} />);
    mockSetCamera.mockClear();
    return result;
}

describe('MapView (native)', () => {
    beforeEach(() => {
        mockUserLocation = undefined;
        mockIsFocused = true;
        mockMapHandlers.mockClear();
        mockSetCamera.mockClear();
        mockUseOnyx.mockImplementation((key: string) => [key === ONYXKEYS.USER_LOCATION ? mockUserLocation : undefined]);
    });

    it('does not move the camera when the parent re-renders an empty map with new references', () => {
        // Given an empty map that has already moved to the current position
        const {rerender} = renderMap(buildProps());

        // When the parent re-renders with a new empty waypoints array and a new initial state, as switching Distance tabs does
        rerender(<MapView {...buildProps()} />);
        rerender(<MapView {...buildProps()} />);

        // Then the camera is not moved again, because the position and waypoints did not change
        expect(mockSetCamera).not.toHaveBeenCalled();
    });

    it('moves the camera when the current position arrives', () => {
        // Given an empty map centered on the initial location
        const {rerender} = renderMap(buildProps());

        // When the device location is stored
        mockUserLocation = DEVICE_LOCATION;
        rerender(<MapView {...buildProps()} />);

        // Then the camera moves to it, because it is a new position
        expect(mockSetCamera).toHaveBeenCalledTimes(1);
        expect(mockSetCamera).toHaveBeenLastCalledWith(expect.objectContaining({centerCoordinate: [DEVICE_LOCATION.longitude, DEVICE_LOCATION.latitude]}));
    });

    it('does not move the camera when the current position arrives while the map is hidden', () => {
        // Given an empty map whose tab the user has left before the device location arrived
        const {rerender} = renderMap(buildProps());
        mockIsFocused = false;

        // When the device location is stored
        mockUserLocation = DEVICE_LOCATION;
        rerender(<MapView {...buildProps()} />);

        // Then the camera does not move, because nobody can see it and the map is framed when it is shown again
        expect(mockSetCamera).not.toHaveBeenCalled();
    });

    it('does not move the camera to a new position after the user touched the map', () => {
        // Given an empty map that the user has touched
        const {rerender} = renderMap(buildProps());
        act(() => mockMapHandlers.mock.lastCall?.[0].onTouchStart?.());

        // When the device location arrives afterwards
        mockUserLocation = DEVICE_LOCATION;
        rerender(<MapView {...buildProps()} />);

        // Then the camera stays where the user left it, because touching the map turns off the automatic pan
        expect(mockSetCamera).not.toHaveBeenCalled();
    });

    it('moves the camera back to the current position when all waypoints are cleared', () => {
        // Given a single waypoint on the map
        const {rerender} = renderMap(buildProps({waypoints: buildSingleWaypoint()}));

        // When the waypoint is removed
        rerender(<MapView {...buildProps({waypoints: []})} />);

        // Then the camera moves back to the current position, because with no waypoints it follows the current position again
        expect(mockSetCamera).toHaveBeenCalledTimes(1);
        expect(mockSetCamera).toHaveBeenLastCalledWith(expect.objectContaining({centerCoordinate: INITIAL_LOCATION}));
    });

    it('centers on the current position when the Center button is pressed', () => {
        // Given an empty map with a known device location
        mockUserLocation = DEVICE_LOCATION;
        renderMap(buildProps());

        // When the user presses the Center button
        fireEvent.press(screen.getByLabelText('common.center'));

        // Then the camera moves to the device location, because it is the only center target
        expect(mockSetCamera).toHaveBeenCalledTimes(1);
        expect(mockSetCamera).toHaveBeenLastCalledWith(
            expect.objectContaining({centerCoordinate: [DEVICE_LOCATION.longitude, DEVICE_LOCATION.latitude], zoomLevel: CONST.MAPBOX.SINGLE_MARKER_ZOOM}),
        );
    });
});
