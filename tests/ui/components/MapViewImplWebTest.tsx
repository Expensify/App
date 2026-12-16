import {act, fireEvent, render, screen} from '@testing-library/react-native';

import MapViewImpl from '@components/MapView/MapViewImpl.web';
import type {MapViewProps, WayPoint} from '@components/MapView/MapViewTypes';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as ReactNavigation from '@react-navigation/native';
import type * as ReactNative from 'react-native';

import React from 'react';

type Coordinate = [number, number];
type UserLocation = {longitude: number; latitude: number};
type ResizeCallback = (entries: Array<{contentRect: {width: number; height: number}}>) => void;

const mockFlyTo = jest.fn();
const mockFitBounds = jest.fn();
const mockUseOnyx = jest.fn();

// The camera calls the component makes are what these tests count, so the map only exposes those
const mockMapRef = {
    flyTo: mockFlyTo,
    resize: jest.fn(),
    getContainer: () => ({clientWidth: 400, clientHeight: 400}),
    getMap: () => ({
        fitBounds: mockFitBounds,
        isStyleLoaded: () => true,
        setLanguage: jest.fn(),
        setWorldview: jest.fn(),
        once: jest.fn(),
        off: jest.fn(),
    }),
};

jest.mock('mapbox-gl/dist/mapbox-gl.css', () => ({}));
jest.mock('@components/MapView/mapbox.css', () => ({}));
jest.mock('react-map-gl/mapbox', () => {
    const ReactActual = jest.requireActual<typeof React>('react');
    function MockMap({ref, children}: {ref?: React.Ref<typeof mockMapRef>; children?: React.ReactNode}) {
        ReactActual.useImperativeHandle(ref, () => mockMapRef, []);
        return children;
    }
    return {__esModule: true, default: MockMap, Marker: () => null};
});
jest.mock('@components/Button', () => {
    const ReactActual = jest.requireActual<typeof React>('react');
    const {Pressable} = jest.requireActual<typeof ReactNative>('react-native');
    function MockButton({onPress, accessibilityLabel}: {onPress: () => void; accessibilityLabel: string}) {
        return ReactActual.createElement(Pressable, {onPress, accessibilityLabel, accessibilityRole: 'button'});
    }
    MockButton.Icon = () => null;
    return MockButton;
});
jest.mock('@components/ImageSVG', () => () => null);
jest.mock('@components/MapView/Directions', () => () => null);
jest.mock('@components/MapView/MapMarkerIcon', () => () => null);
jest.mock('@components/MapView/PendingMapView', () => () => null);
jest.mock('@components/MapView/AlternateDirections.web', () => ({ALTERNATE_DIRECTIONS_LAYER_IDS: []}));
jest.mock('@components/MapView/responder', () => ({panHandlers: {}}));
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (...args: unknown[]) => mockUseOnyx(...args) as unknown,
}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useTheme', () => jest.fn(() => ({})));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => ({})));
jest.mock('@hooks/useStyleUtils', () => jest.fn(() => ({getTextColorStyle: () => ({})})));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key, preferredLocale: 'en'})));
jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));
jest.mock('@userActions/UserLocation', () => ({clearUserLocation: jest.fn(), setUserLocation: jest.fn()}));
jest.mock('@libs/getCurrentPosition', () => jest.fn());
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'),
    // Reading the device location is not what these tests cover, the stored location is set directly instead
    useFocusEffect: jest.fn(),
}));

let resizeCallbacks: ResizeCallback[] = [];
let mockUserLocation: UserLocation | undefined;

const INITIAL_LOCATION: Coordinate = [-122.4194, 37.7749];
const START: Coordinate = [-122.4, 37.78];
const STOP: Coordinate = [-122.3, 37.8];
const ROUTE: Coordinate[] = [START, [-122.35, 37.79], STOP];

// Every parent render builds new arrays and objects, so each call returns fresh references for the same values
function buildWaypoints(coordinates: Coordinate[], ids = coordinates.map((_, index) => `waypoint${index}`)): WayPoint[] {
    return coordinates.map((coordinate, index) => ({
        id: ids.at(index) ?? `waypoint${index}`,
        coordinate: [coordinate[0], coordinate[1]],
        markerType: index === 0 ? 'START_WAYPOINT' : 'STOP_WAYPOINT',
    }));
}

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

// The map only mounts once its container reports a real size
function reportContainerSize() {
    act(() => {
        for (const callback of resizeCallbacks) {
            callback([{contentRect: {width: 400, height: 400}}]);
        }
    });
}

// Renders a mounted map and forgets the camera calls made while mounting, so tests count only what happens next
function renderMap(props: MapViewProps) {
    const result = render(<MapViewImpl {...props} />, {createNodeMock: () => ({})});
    reportContainerSize();

    mockFlyTo.mockClear();
    mockFitBounds.mockClear();
    return result;
}

describe('MapViewImpl (web)', () => {
    beforeEach(() => {
        resizeCallbacks = [];
        mockUserLocation = undefined;
        mockFlyTo.mockClear();
        mockFitBounds.mockClear();
        mockUseOnyx.mockImplementation((key: string) => [key === ONYXKEYS.USER_LOCATION ? mockUserLocation : undefined]);
        global.ResizeObserver = jest.fn((callback: ResizeCallback) => {
            resizeCallbacks.push(callback);
            return {observe: jest.fn(), unobserve: jest.fn(), disconnect: jest.fn()};
        }) as unknown as typeof ResizeObserver;
    });

    it('does not move the camera when the parent re-renders an empty map with new references', () => {
        // Given an empty map that has already panned to the current position
        const {rerender} = renderMap(buildProps());

        // When the parent re-renders with a new empty waypoints array and a new initial state, as switching Distance tabs does
        rerender(<MapViewImpl {...buildProps()} />);
        rerender(<MapViewImpl {...buildProps()} />);

        // Then the camera is not moved again, because the position and waypoints did not change
        expect(mockFlyTo).not.toHaveBeenCalled();
        expect(mockFitBounds).not.toHaveBeenCalled();
    });

    it('does not refit the route when the parent re-renders unchanged waypoints with new references', () => {
        // Given a route with two waypoints that the map has already framed
        const {rerender} = renderMap(buildProps({waypoints: buildWaypoints([START, STOP]), directionCoordinates: [...ROUTE]}));

        // When the parent re-renders with new waypoint and route arrays holding the same coordinates
        rerender(<MapViewImpl {...buildProps({waypoints: buildWaypoints([START, STOP]), directionCoordinates: [...ROUTE]})} />);

        // Then the map is not framed again, because nothing the camera depends on changed
        expect(mockFitBounds).not.toHaveBeenCalled();
        expect(mockFlyTo).not.toHaveBeenCalled();
    });

    it('does not fly to a single waypoint again when the parent re-renders it with new references', () => {
        // Given a single waypoint that the map has already flown to
        const {rerender} = renderMap(buildProps({waypoints: buildWaypoints([START])}));

        // When the parent re-renders with a new waypoints array holding the same coordinate
        rerender(<MapViewImpl {...buildProps({waypoints: buildWaypoints([START])})} />);

        // Then the camera stays where it is
        expect(mockFlyTo).not.toHaveBeenCalled();
    });

    it('frames the route when the map mounts', () => {
        // Given a route with two waypoints whose map has not mounted yet
        render(<MapViewImpl {...buildProps({waypoints: buildWaypoints([START, STOP]), directionCoordinates: [...ROUTE]})} />, {createNodeMock: () => ({})});
        expect(mockFitBounds).not.toHaveBeenCalled();

        // When the container reports a real size and the map mounts
        reportContainerSize();

        // Then the route is framed, as it was before re-renders stopped refitting it
        expect(mockFitBounds).toHaveBeenCalledTimes(1);
    });

    it('pans with an animation when the current position arrives after the map mounted', () => {
        // Given an empty map centered on the initial location
        const {rerender} = renderMap(buildProps());

        // When the device location is stored
        mockUserLocation = {longitude: -122.41, latitude: 37.77};
        rerender(<MapViewImpl {...buildProps()} />);

        // Then the map pans to it with an animation, since it is a new position
        expect(mockFlyTo).toHaveBeenCalledTimes(1);
        expect(mockFlyTo).toHaveBeenLastCalledWith(expect.objectContaining({center: [-122.41, 37.77], animate: true}));

        // When the parent re-renders again with new references and the same location
        rerender(<MapViewImpl {...buildProps()} />);

        // Then the map does not pan again
        expect(mockFlyTo).toHaveBeenCalledTimes(1);
    });

    it('refits the route when a waypoint moves', () => {
        // Given a route with two waypoints
        const {rerender} = renderMap(buildProps({waypoints: buildWaypoints([START, STOP]), directionCoordinates: [...ROUTE]}));

        // When the stop moves to another place
        const newStop: Coordinate = [-122.2, 37.85];
        rerender(<MapViewImpl {...buildProps({waypoints: buildWaypoints([START, newStop]), directionCoordinates: [START, newStop]})} />);

        // Then the map is framed again around the new waypoints
        expect(mockFitBounds).toHaveBeenCalledTimes(1);
    });

    it('refits the route when a waypoint is added', () => {
        // Given a single waypoint
        const {rerender} = renderMap(buildProps({waypoints: buildWaypoints([START])}));

        // When a second waypoint is added
        rerender(<MapViewImpl {...buildProps({waypoints: buildWaypoints([START, STOP])})} />);

        // Then the map is framed around both waypoints
        expect(mockFitBounds).toHaveBeenCalledTimes(1);
    });

    it('refits the route when the route geometry arrives', () => {
        // Given two waypoints whose route has not loaded yet
        const {rerender} = renderMap(buildProps({waypoints: buildWaypoints([START, STOP]), directionCoordinates: []}));

        // When the route loads and reaches beyond the waypoints
        rerender(<MapViewImpl {...buildProps({waypoints: buildWaypoints([START, STOP]), directionCoordinates: [START, [-122.1, 37.9], STOP]})} />);

        // Then the map is framed again to show the whole route
        expect(mockFitBounds).toHaveBeenCalledTimes(1);
    });

    it('refits the route when GPS trip trimming moves waypoints that keep the same IDs', () => {
        // Given GPS trip edit waypoints, whose IDs stay 'waypoint0' and 'waypoint1' while the trim slider moves
        const ids = ['waypoint0', 'waypoint1'];
        const {rerender} = renderMap(buildProps({waypoints: buildWaypoints([START, STOP], ids), directionCoordinates: [...ROUTE]}));

        // When trimming moves the start of the trip
        const trimmedStart: Coordinate = [-122.35, 37.79];
        rerender(<MapViewImpl {...buildProps({waypoints: buildWaypoints([trimmedStart, STOP], ids), directionCoordinates: [trimmedStart, STOP]})} />);

        // Then the map is framed again, because the coordinates changed even though the IDs did not
        expect(mockFitBounds).toHaveBeenCalledTimes(1);
    });

    it('pans back to the current position when all waypoints are cleared', () => {
        // Given a single waypoint on the map
        const {rerender} = renderMap(buildProps({waypoints: buildWaypoints([START])}));

        // When the waypoint is removed
        rerender(<MapViewImpl {...buildProps({waypoints: []})} />);

        // Then the map pans back to the current position and does not try to frame waypoints
        expect(mockFlyTo).toHaveBeenCalledTimes(1);
        expect(mockFlyTo).toHaveBeenLastCalledWith(expect.objectContaining({center: INITIAL_LOCATION}));
        expect(mockFitBounds).not.toHaveBeenCalled();
    });

    it('centers on the current position when the Center button is pressed', () => {
        // Given an empty map with a known device location
        mockUserLocation = {longitude: -122.41, latitude: 37.77};
        renderMap(buildProps());

        // When the user presses the Center button
        fireEvent.press(screen.getByLabelText('common.center'));

        // Then the map flies to the device location
        expect(mockFlyTo).toHaveBeenCalledTimes(1);
        expect(mockFlyTo).toHaveBeenLastCalledWith(expect.objectContaining({center: [-122.41, 37.77], zoom: CONST.MAPBOX.SINGLE_MARKER_ZOOM}));
    });

    it('frames the route when the Center button is pressed and there is no device location', () => {
        // Given a route with two waypoints and no device location
        renderMap(buildProps({waypoints: buildWaypoints([START, STOP]), directionCoordinates: [...ROUTE]}));

        // When the user presses the Center button
        fireEvent.press(screen.getByLabelText('common.center'));

        // Then the map frames the route
        expect(mockFitBounds).toHaveBeenCalledTimes(1);
    });
});
