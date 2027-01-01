import {act, fireEvent, render, screen} from '@testing-library/react-native';

import MapViewImpl from '@components/MapView/MapViewImpl.web';
import type {MapViewProps, WayPoint} from '@components/MapView/MapViewTypes';
import utils from '@components/MapView/utils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {UserLocation} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';

type Coordinate = [number, number];
type MapHandlers = {onLoad?: () => void; onDrag?: () => void};

const mockFlyTo = jest.fn();
const mockFitBounds = jest.fn();
const mockUseOnyx = jest.fn();
// Records the handlers the component gives the map, so a test can act as the user on the map
const mockMapHandlers = jest.fn<void, [MapHandlers]>();
// Record when a map is created, with the token it got, and when it is removed
const mockMapCreated = jest.fn<void, [string | undefined]>();
const mockMapRemoved = jest.fn();
// Lets a test hide the map's tab and show it again
let mockIsFocused = true;
const mockNavigation = {isFocused: () => mockIsFocused};
const mockFocusEffects = new Set<() => void>();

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
    function MockMap({ref, onLoad, onDrag, mapboxAccessToken, children}: MapHandlers & {ref?: React.Ref<typeof mockMapRef>; mapboxAccessToken?: string; children?: React.ReactNode}) {
        // The real map reads the token only on creation too
        const [token] = ReactActual.useState(mapboxAccessToken);
        ReactActual.useEffect(() => {
            mockMapCreated(token);
            return () => {
                mockMapRemoved();
            };
        }, [token]);
        ReactActual.useImperativeHandle(ref, () => mockMapRef, []);
        mockMapHandlers({onLoad, onDrag});
        return children;
    }
    return {__esModule: true, default: MockMap, Marker: () => null};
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
    useNavigation: () => mockNavigation,
    // Runs the effect like the real hook does: on mount and on changes while focused, and again on every focus
    useFocusEffect: (effect: () => void) => {
        const {useEffect} = jest.requireActual<typeof React>('react');
        useEffect(() => {
            if (mockIsFocused) {
                effect();
            }
            mockFocusEffects.add(effect);
            return () => {
                mockFocusEffects.delete(effect);
            };
        }, [effect]);
    },
}));

let mockUserLocation: UserLocation | undefined;

// Records every observer so a test can report a container size to the map's wrapper and to the map itself
let resizeObservers: MockResizeObserver[] = [];
class MockResizeObserver implements ResizeObserver {
    callback: ResizeObserverCallback;

    observe = jest.fn();

    unobserve = jest.fn();

    disconnect = jest.fn(() => {
        resizeObservers = resizeObservers.filter((observer) => observer !== this);
    });

    constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
        resizeObservers.push(this);
    }
}

// The component only reads the reported content size
const CONTAINER_SIZE_ENTRY: ResizeObserverEntry = {
    contentRect: {x: 0, y: 0, width: 400, height: 400, top: 0, left: 0, right: 400, bottom: 400, toJSON: () => ({})},
    borderBoxSize: [],
    contentBoxSize: [],
    devicePixelContentBoxSize: [],
    target: document.createElement('div'),
};
const COLLAPSED_CONTAINER_SIZE_ENTRY: ResizeObserverEntry = {
    ...CONTAINER_SIZE_ENTRY,
    contentRect: {...CONTAINER_SIZE_ENTRY.contentRect, width: 0, height: 0, right: 0, bottom: 0},
};

const INITIAL_LOCATION: Coordinate = [-122.4194, 37.7749];
const DEVICE_LOCATION: UserLocation = {longitude: -122.41, latitude: 37.77};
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

// The bounds the map should frame for these waypoints and route
function expectedBounds(waypointCoordinates: Coordinate[], route: Coordinate[]) {
    const {northEast, southWest} = utils.getBounds(waypointCoordinates, route);
    return [northEast, southWest];
}

// Reports a size, a real one by default, to every observer registered so far: the wrapper then mounts the map, and a mounted map refits itself.
// An observer the map registers while mounting is only added once act() flushes, so it is not called by the same report.
function reportContainerSize(entry = CONTAINER_SIZE_ENTRY) {
    act(() => {
        for (const observer of resizeObservers) {
            observer.callback([entry], observer);
        }
    });
}

// Acts as Mapbox finishing the load
function loadMap() {
    act(() => mockMapHandlers.mock.lastCall?.[0].onLoad?.());
}

// Acts as the user dragging the map
function dragMap() {
    act(() => mockMapHandlers.mock.lastCall?.[0].onDrag?.());
}

// Acts as the user switching to another tab, which keeps the map mounted but hidden
function hideMap() {
    mockIsFocused = false;
}

// Acts as the user coming back to the map's tab
function showMap() {
    mockIsFocused = true;
    act(() => {
        for (const effect of mockFocusEffects) {
            effect();
        }
    });
}

// Renders a mounted map and forgets the camera calls made while mounting, so tests count only what happens next
function renderMap(props: MapViewProps, {shouldLoad = true} = {}) {
    const result = render(<MapViewImpl {...props} />, {createNodeMock: () => ({})});
    reportContainerSize();
    if (shouldLoad) {
        loadMap();
    }

    mockFlyTo.mockClear();
    mockFitBounds.mockClear();
    return result;
}

describe('MapViewImpl (web)', () => {
    beforeEach(() => {
        resizeObservers = [];
        mockUserLocation = undefined;
        mockIsFocused = true;
        mockFocusEffects.clear();
        mockMapHandlers.mockClear();
        mockMapCreated.mockClear();
        mockMapRemoved.mockClear();
        mockFlyTo.mockClear();
        mockFitBounds.mockClear();
        mockUseOnyx.mockImplementation((key: string) => [key === ONYXKEYS.USER_LOCATION ? mockUserLocation : undefined]);
        global.ResizeObserver = MockResizeObserver;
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

        // Then the map is not framed again, because the waypoints, route and padding the framing depends on are unchanged
        expect(mockFitBounds).not.toHaveBeenCalled();
        expect(mockFlyTo).not.toHaveBeenCalled();
    });

    it('does not fly to a single waypoint again when the parent re-renders it with new references', () => {
        // Given a single waypoint that the map has already flown to
        const {rerender} = renderMap(buildProps({waypoints: buildWaypoints([START])}));

        // When the parent re-renders with a new waypoints array holding the same coordinate
        rerender(<MapViewImpl {...buildProps({waypoints: buildWaypoints([START])})} />);

        // Then the camera stays where it is, because the waypoint's coordinate did not change
        expect(mockFlyTo).not.toHaveBeenCalled();
    });

    it('pans to the current position without animation when an empty map mounts', () => {
        // Given an empty map whose container has no size yet, so the map has not mounted
        render(<MapViewImpl {...buildProps()} />, {createNodeMock: () => ({})});
        expect(mockFlyTo).not.toHaveBeenCalled();

        // When the container reports a real size and the map mounts
        reportContainerSize();

        // Then the map is placed on the current position without animating, because there was no earlier position to move from
        expect(mockFlyTo).toHaveBeenCalledTimes(1);
        expect(mockFlyTo).toHaveBeenLastCalledWith(expect.objectContaining({center: INITIAL_LOCATION, animate: false}));
    });

    it('frames the route when the map mounts', () => {
        // Given a route with two waypoints whose map has not mounted yet
        render(<MapViewImpl {...buildProps({waypoints: buildWaypoints([START, STOP]), directionCoordinates: [...ROUTE]})} />, {createNodeMock: () => ({})});
        expect(mockFitBounds).not.toHaveBeenCalled();

        // When the container reports a real size and the map mounts
        reportContainerSize();

        // Then the route is framed, because a newly mounted map has not shown the waypoints yet
        expect(mockFitBounds).toHaveBeenCalledTimes(1);
        expect(mockFitBounds).toHaveBeenLastCalledWith(expectedBounds([START, STOP], ROUTE), expect.objectContaining({padding: CONST.MAPBOX.PADDING}));
    });

    it('refits the route when the mounted map is resized', () => {
        // Given a mounted map framing a route
        renderMap(buildProps({waypoints: buildWaypoints([START, STOP]), directionCoordinates: [...ROUTE]}));

        // When the map's container reports a size again, as it does after a resize
        reportContainerSize();

        // Then the route is framed again, because the earlier framing was made for the old size
        expect(mockFitBounds).toHaveBeenCalledTimes(1);
        expect(mockFitBounds).toHaveBeenLastCalledWith(expectedBounds([START, STOP], ROUTE), expect.objectContaining({padding: CONST.MAPBOX.PADDING}));
    });

    it('keeps the map when its container collapses and refits the route when the container is back', () => {
        // Given a mounted map framing a route
        renderMap(buildProps({waypoints: buildWaypoints([START, STOP]), directionCoordinates: [...ROUTE]}));

        // When the container collapses, as it does while the address page covers the form
        reportContainerSize(COLLAPSED_CONTAINER_SIZE_ENTRY);

        // Then the map stays, because a new one would load from scratch, and its camera doesn't move, because Mapbox can't handle a zero size
        expect(mockMapRemoved).not.toHaveBeenCalled();
        expect(mockFitBounds).not.toHaveBeenCalled();

        // When the user comes back from the address page
        reportContainerSize();

        // Then the same map frames the route again
        expect(mockMapCreated).toHaveBeenCalledTimes(1);
        expect(mockFitBounds).toHaveBeenCalledTimes(1);
        expect(mockFitBounds).toHaveBeenLastCalledWith(expectedBounds([START, STOP], ROUTE), expect.objectContaining({padding: CONST.MAPBOX.PADDING}));
    });

    it('replaces a hidden map after a token refresh once the container is back', () => {
        // Given a map hidden behind the address page
        const {rerender} = renderMap(buildProps());
        reportContainerSize(COLLAPSED_CONTAINER_SIZE_ENTRY);

        // When the token is refreshed while the container is still collapsed
        rerender(<MapViewImpl {...buildProps({accessToken: 'refreshedToken'})} />);
        reportContainerSize(COLLAPSED_CONTAINER_SIZE_ENTRY);

        // Then the old map is removed, because its token expires, and no map is created yet, because Mapbox needs a real size for that
        expect(mockMapRemoved).toHaveBeenCalledTimes(1);
        expect(mockMapCreated).toHaveBeenCalledTimes(1);

        // When the user comes back from the address page
        reportContainerSize();

        // Then a new map is created with the refreshed token
        expect(mockMapCreated).toHaveBeenCalledTimes(2);
        expect(mockMapCreated).toHaveBeenLastCalledWith('refreshedToken');
    });

    it('replaces a hidden map that failed to load once the container is back', () => {
        // Given a map that never loaded, e.g. after a network drop
        renderMap(buildProps(), {shouldLoad: false});

        // When the address page covers the form
        reportContainerSize(COLLAPSED_CONTAINER_SIZE_ENTRY);

        // Then the map is removed, because Mapbox doesn't retry on its own
        expect(mockMapRemoved).toHaveBeenCalledTimes(1);

        // When the user comes back from the address page
        reportContainerSize();

        // Then a new map gets another chance to load
        expect(mockMapCreated).toHaveBeenCalledTimes(2);
    });

    it('keeps a visible map after a token refresh', () => {
        // Given a visible map
        const {rerender} = renderMap(buildProps());

        // When the token is refreshed, which makes the wrapper report its size again
        rerender(<MapViewImpl {...buildProps({accessToken: 'refreshedToken'})} />);
        reportContainerSize();

        // Then the map is not replaced, because the user would see it reload
        expect(mockMapRemoved).not.toHaveBeenCalled();
        expect(mockMapCreated).toHaveBeenCalledTimes(1);
    });

    it('waits for a real size again when the token comes back', () => {
        // Given a map that was removed because the token was cleared
        const {rerender} = renderMap(buildProps());
        rerender(<MapViewImpl {...buildProps({accessToken: ''})} />);
        expect(mockMapRemoved).toHaveBeenCalledTimes(1);

        // When a token arrives while the container is collapsed
        rerender(<MapViewImpl {...buildProps()} />);
        reportContainerSize(COLLAPSED_CONTAINER_SIZE_ENTRY);

        // Then no map is created yet, because Mapbox needs a real size for that
        expect(mockMapCreated).toHaveBeenCalledTimes(1);

        // When the container gets a real size
        reportContainerSize();

        // Then the new map is created
        expect(mockMapCreated).toHaveBeenCalledTimes(2);
    });

    it('pans with an animation when the current position arrives after the map mounted', () => {
        // Given an empty map centered on the initial location
        const {rerender} = renderMap(buildProps());

        // When the device location is stored
        mockUserLocation = DEVICE_LOCATION;
        rerender(<MapViewImpl {...buildProps()} />);

        // Then the map pans to it with an animation, because it is a new position
        expect(mockFlyTo).toHaveBeenCalledTimes(1);
        expect(mockFlyTo).toHaveBeenLastCalledWith(expect.objectContaining({center: [DEVICE_LOCATION.longitude, DEVICE_LOCATION.latitude], animate: true}));

        // When the parent re-renders again with new references and the same location
        rerender(<MapViewImpl {...buildProps()} />);

        // Then the map does not pan again, because the location did not change
        expect(mockFlyTo).toHaveBeenCalledTimes(1);
    });

    it('holds the pan when the current position arrives while the map is hidden, and pans once it is shown again', () => {
        // Given an empty map whose tab the user has left before the device location arrived
        const {rerender} = renderMap(buildProps());
        hideMap();

        // When the device location is stored
        mockUserLocation = DEVICE_LOCATION;
        rerender(<MapViewImpl {...buildProps()} />);

        // Then the map does not move, because nobody can see it
        expect(mockFlyTo).not.toHaveBeenCalled();

        // When the user comes back to the map
        showMap();

        // Then the map is placed on the device location without an animation
        expect(mockFlyTo).toHaveBeenCalledTimes(1);
        expect(mockFlyTo).toHaveBeenLastCalledWith(expect.objectContaining({center: [DEVICE_LOCATION.longitude, DEVICE_LOCATION.latitude], animate: false}));

        // When the user leaves and comes back again with the same location
        hideMap();
        showMap();

        // Then the map does not move again, because it is already there
        expect(mockFlyTo).toHaveBeenCalledTimes(1);
    });

    it('does not move the map when it is shown again and no new position arrived', () => {
        // Given an empty map that has already panned to the current position
        const {rerender} = renderMap(buildProps());

        // When the user switches to another tab, which re-renders the map, and comes back
        hideMap();
        rerender(<MapViewImpl {...buildProps()} />);
        showMap();

        // Then the camera stays where it is
        expect(mockFlyTo).not.toHaveBeenCalled();
    });

    it('drops the held pan when waypoints were added before the map is shown again', () => {
        // Given an empty map that is hidden when the device location arrives
        const {rerender} = renderMap(buildProps());
        hideMap();
        mockUserLocation = DEVICE_LOCATION;
        rerender(<MapViewImpl {...buildProps()} />);

        // When a waypoint is added and the map is shown again
        rerender(<MapViewImpl {...buildProps({waypoints: buildWaypoints([START])})} />);
        showMap();

        // Then the camera only goes to the waypoint, because waypoints take priority over the current position
        expect(mockFlyTo).toHaveBeenCalledTimes(1);
        expect(mockFlyTo).toHaveBeenLastCalledWith(expect.objectContaining({center: START}));
    });

    it('does not pan to a held position after the user dragged the map', () => {
        // Given a map that the user dragged away and then hid
        const {rerender} = renderMap(buildProps());
        dragMap();
        hideMap();

        // When the device location arrives and the map is shown again
        mockUserLocation = DEVICE_LOCATION;
        rerender(<MapViewImpl {...buildProps()} />);
        showMap();

        // Then the map stays where the user left it
        expect(mockFlyTo).not.toHaveBeenCalled();
    });

    it('does not pan to a new position after the user dragged the map', () => {
        // Given an empty map that the user has dragged away
        const {rerender} = renderMap(buildProps());
        dragMap();

        // When the device location arrives afterwards
        mockUserLocation = DEVICE_LOCATION;
        rerender(<MapViewImpl {...buildProps()} />);

        // Then the map stays where the user left it, because a drag turns off the automatic pan
        expect(mockFlyTo).not.toHaveBeenCalled();
    });

    it('keeps a dragged map in place when the user picks the alternate route', () => {
        // Given a route with an alternate route, on a map the user has dragged
        const alternateCoordinates: Coordinate[] = [START, [-122.32, 37.76], STOP];
        const {rerender} = renderMap(
            buildProps({
                waypoints: buildWaypoints([START, STOP]),
                directionCoordinates: [...ROUTE],
                alternateDirection: {coordinates: [...alternateCoordinates], isSelected: false, distanceInMeters: 1200},
            }),
        );
        dragMap();

        // When the user picks the alternate route, which re-renders the map with the same routes
        rerender(
            <MapViewImpl
                {...buildProps({
                    waypoints: buildWaypoints([START, STOP]),
                    directionCoordinates: [...ROUTE],
                    alternateDirection: {coordinates: [...alternateCoordinates], isSelected: true, distanceInMeters: 1200},
                })}
            />,
        );

        // Then the map stays where the user left it, because the waypoints and the framed routes did not change
        expect(mockFitBounds).not.toHaveBeenCalled();
        expect(mockFlyTo).not.toHaveBeenCalled();
    });

    it('refits the route when a waypoint moves', () => {
        // Given a route with two waypoints
        const {rerender} = renderMap(buildProps({waypoints: buildWaypoints([START, STOP]), directionCoordinates: [...ROUTE]}));

        // When the stop moves to another place
        const newStop: Coordinate = [-122.2, 37.85];
        rerender(<MapViewImpl {...buildProps({waypoints: buildWaypoints([START, newStop]), directionCoordinates: [START, newStop]})} />);

        // Then the map frames the new waypoints, because the framing must follow the current route
        expect(mockFitBounds).toHaveBeenCalledTimes(1);
        expect(mockFitBounds).toHaveBeenLastCalledWith(expectedBounds([START, newStop], [START, newStop]), expect.objectContaining({padding: CONST.MAPBOX.PADDING}));
    });

    it('refits the route when a waypoint is added', () => {
        // Given a single waypoint
        const {rerender} = renderMap(buildProps({waypoints: buildWaypoints([START])}));

        // When a second waypoint is added
        rerender(<MapViewImpl {...buildProps({waypoints: buildWaypoints([START, STOP])})} />);

        // Then the map frames both waypoints, because a route now needs to be shown
        expect(mockFitBounds).toHaveBeenCalledTimes(1);
        expect(mockFitBounds).toHaveBeenLastCalledWith(expectedBounds([START, STOP], []), expect.objectContaining({padding: CONST.MAPBOX.PADDING}));
    });

    it('flies to the remaining waypoint when the other one is removed', () => {
        // Given a route with two waypoints
        const {rerender} = renderMap(buildProps({waypoints: buildWaypoints([START, STOP]), directionCoordinates: [...ROUTE]}));

        // When the stop is removed and the route goes away
        rerender(<MapViewImpl {...buildProps({waypoints: buildWaypoints([START]), directionCoordinates: []})} />);

        // Then the map flies to the remaining waypoint, because a single waypoint is shown zoomed in on its own
        expect(mockFlyTo).toHaveBeenCalledTimes(1);
        expect(mockFlyTo).toHaveBeenLastCalledWith(expect.objectContaining({center: START, zoom: CONST.MAPBOX.SINGLE_MARKER_ZOOM}));
    });

    it('refits the route when the route geometry arrives', () => {
        // Given two waypoints whose route has not loaded yet
        const {rerender} = renderMap(buildProps({waypoints: buildWaypoints([START, STOP]), directionCoordinates: []}));

        // When the route loads and reaches beyond the waypoints
        const route: Coordinate[] = [START, [-122.1, 37.9], STOP];
        rerender(<MapViewImpl {...buildProps({waypoints: buildWaypoints([START, STOP]), directionCoordinates: route})} />);

        // Then the map frames the whole route, because the route now extends past the waypoints
        expect(mockFitBounds).toHaveBeenCalledTimes(1);
        expect(mockFitBounds).toHaveBeenLastCalledWith(expectedBounds([START, STOP], route), expect.objectContaining({padding: CONST.MAPBOX.PADDING}));
    });

    it('refits the route when GPS trip trimming moves waypoints that keep the same IDs', () => {
        // Given GPS trip edit waypoints, whose IDs stay 'waypoint0' and 'waypoint1' while the trim slider moves
        const ids = ['waypoint0', 'waypoint1'];
        const {rerender} = renderMap(buildProps({waypoints: buildWaypoints([START, STOP], ids), directionCoordinates: [...ROUTE]}));

        // When trimming moves the start of the trip
        const trimmedStart: Coordinate = [-122.35, 37.79];
        rerender(<MapViewImpl {...buildProps({waypoints: buildWaypoints([trimmedStart, STOP], ids), directionCoordinates: [trimmedStart, STOP]})} />);

        // Then the map frames the trimmed trip, because the coordinates changed even though the IDs did not
        expect(mockFitBounds).toHaveBeenCalledTimes(1);
        expect(mockFitBounds).toHaveBeenLastCalledWith(expectedBounds([trimmedStart, STOP], [trimmedStart, STOP]), expect.objectContaining({padding: CONST.MAPBOX.PADDING}));
    });

    it('pans back to the current position when all waypoints are cleared', () => {
        // Given a single waypoint on the map
        const {rerender} = renderMap(buildProps({waypoints: buildWaypoints([START])}));

        // When the waypoint is removed
        rerender(<MapViewImpl {...buildProps({waypoints: []})} />);

        // Then the map pans back to the current position, because with no waypoints it follows the current position again
        expect(mockFlyTo).toHaveBeenCalledTimes(1);
        expect(mockFlyTo).toHaveBeenLastCalledWith(expect.objectContaining({center: INITIAL_LOCATION}));
        expect(mockFitBounds).not.toHaveBeenCalled();
    });

    it('centers on the current position when the Center button is pressed', () => {
        // Given an empty map with a known device location
        mockUserLocation = DEVICE_LOCATION;
        renderMap(buildProps());

        // When the user presses the Center button
        fireEvent.press(screen.getByLabelText('common.center'));

        // Then the map flies to the device location, because it is the only center target
        expect(mockFlyTo).toHaveBeenCalledTimes(1);
        expect(mockFlyTo).toHaveBeenLastCalledWith(expect.objectContaining({center: [DEVICE_LOCATION.longitude, DEVICE_LOCATION.latitude], zoom: CONST.MAPBOX.SINGLE_MARKER_ZOOM}));
    });

    it('frames the route when the Center button is pressed and there is no device location', () => {
        // Given a route with two waypoints and no device location
        renderMap(buildProps({waypoints: buildWaypoints([START, STOP]), directionCoordinates: [...ROUTE]}));

        // When the user presses the Center button
        fireEvent.press(screen.getByLabelText('common.center'));

        // Then the map frames the route, because the route is the only center target
        const {northEast, southWest} = utils.getBounds([START, STOP], ROUTE);
        expect(mockFitBounds).toHaveBeenCalledTimes(1);
        expect(mockFitBounds).toHaveBeenLastCalledWith([southWest, northEast], expect.objectContaining({padding: CONST.MAPBOX.PADDING}));
    });
});
