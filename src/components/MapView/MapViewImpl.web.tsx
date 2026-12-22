import Button from '@components/Button';

import 'mapbox-gl/dist/mapbox-gl.css';
import ImageSVG from '@components/ImageSVG';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useOnyx from '@hooks/useOnyx';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type {GeolocationErrorCallback} from '@libs/getCurrentPosition/getCurrentPosition.types';
import {GeolocationErrorCode} from '@libs/getCurrentPosition/getCurrentPosition.types';

import {clearUserLocation, setUserLocation} from '@userActions/UserLocation';

import CONST from '@src/CONST';
import useLocalize from '@src/hooks/useLocalize';
import useNetwork from '@src/hooks/useNetwork';
import getCurrentPosition from '@src/libs/getCurrentPosition';
import ONYXKEYS from '@src/ONYXKEYS';

import type {MapMouseEvent, MapProps, MapRef, ViewState, ViewStateChangeEvent} from 'react-map-gl/mapbox';

// Explanation: Different Mapbox libraries are required for web and native mobile platforms.
// This is why we have separate components for web and native to handle the specific implementations.
// For the web version, we use the Mapbox Web library called react-map-gl, while for the native mobile version,
// we utilize a different Mapbox library @rnmapbox/maps tailored for mobile development.
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import Map, {Marker} from 'react-map-gl/mapbox';
import {View} from 'react-native';

import type {MapViewProps} from './MapViewTypes';

import './mapbox.css';
import {ALTERNATE_DIRECTIONS_LAYER_IDS} from './AlternateDirections.web';
import Directions from './Directions';
import MapMarkerIcon from './MapMarkerIcon';
import PendingMapView from './PendingMapView';
import responder from './responder';
import utils from './utils';

function MapViewImpl({
    style,
    styleURL,
    waypoints,
    mapPadding,
    accessToken,
    directionCoordinates: directionCoordinatesProp,
    alternateDirection,
    setIsAlternateDirectionSelected,
    initialState = {location: CONST.MAPBOX.DEFAULT_COORDINATE, zoom: CONST.MAPBOX.DEFAULT_ZOOM},
    interactive = true,
    distanceInMeters,
    unit,
    shouldDisplayCurrentLocation = true,
}: MapViewProps) {
    // Coordinates of every rendered route (the main one and the alternate one, if any), used to frame the map around all of them.
    const allDirectionCoordinates = utils.getCoordinatesFromAllDirections(directionCoordinatesProp, alternateDirection);
    const hasAlternateDirection = !!alternateDirection?.coordinates?.length;

    const [userLocation] = useOnyx(ONYXKEYS.USER_LOCATION);
    const [countryByIp] = useOnyx(ONYXKEYS.COUNTRY);

    const {isOffline} = useNetwork();
    const {translate, preferredLocale} = useLocalize();

    const navigation = useNavigation();
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Crosshair', 'Expand', 'MapCurrentLocation']);

    const [mapRef, setMapRef] = useState<MapRef | null>(null);
    const initialLocation = {longitude: initialState.location[0], latitude: initialState.location[1]};
    const currentPosition = userLocation ?? initialLocation;
    const currentPositionLongitude = currentPosition?.longitude;
    const currentPositionLatitude = currentPosition?.latitude;
    const prevPannedPositionRef = useRef<{longitude: number; latitude: number} | null>(null);
    const isPanHeldRef = useRef(false);
    const [userInteractedWithMap, setUserInteractedWithMap] = useState(false);
    const [isWaypointsNextCenterTarget, setIsWaypointsNextCenterTarget] = useState(false);
    const [isHoveringDirection, setIsHoveringDirection] = useState(false);
    // Mapbox corrupts its camera state when the map container is resized to zero (e.g. while a page
    // transition collapses it), and every camera update throws afterwards. The map therefore mounts
    // only while the container has a real size and unmounts whenever it collapses.
    const [hasValidContainerSize, setHasValidContainerSize] = useState(false);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const resetBoundariesRef = useRef<() => void>(() => {});
    const setRef = (newRef: MapRef | null) => setMapRef(newRef);
    const shouldInitializeCurrentPosition = useRef(true);
    const [lastViewState, setLastViewState] = useState<ViewState>();

    // Determines if map can be panned to user's detected
    // location without bothering the user. It will be
    // false if user has already started dragging the map or
    // if there are one or more waypoints present.
    const hasWaypoints = !!waypoints?.length;
    const shouldPanMapToCurrentPosition = !userInteractedWithMap && shouldDisplayCurrentLocation && !hasWaypoints;

    const setCurrentPositionToInitialState: GeolocationErrorCallback = (error) => {
        if (error?.code !== GeolocationErrorCode.PERMISSION_DENIED || !initialLocation) {
            return;
        }
        clearUserLocation();
    };

    useFocusEffect(
        useCallback(() => {
            if (isOffline) {
                return;
            }

            if (!shouldInitializeCurrentPosition.current) {
                return;
            }

            shouldInitializeCurrentPosition.current = false;

            if (!shouldPanMapToCurrentPosition) {
                setCurrentPositionToInitialState();
                return;
            }

            getCurrentPosition((params) => {
                const currentCoords = {longitude: params.coords.longitude, latitude: params.coords.latitude};
                setUserLocation(currentCoords);
            }, setCurrentPositionToInitialState);
        }, [isOffline, shouldPanMapToCurrentPosition, setCurrentPositionToInitialState]),
    );

    useEffect(() => {
        if (currentPositionLongitude === undefined || currentPositionLatitude === undefined || !mapRef) {
            return;
        }

        if (!shouldPanMapToCurrentPosition) {
            return;
        }

        // A hidden map (e.g. the user switched to another Distance tab before their location arrived) holds the pan until it is shown again.
        if (!navigation.isFocused()) {
            isPanHeldRef.current = true;
            return;
        }

        // Avoid animating the navigation to the same location. The first pan only places the map, so it has nothing to animate from.
        const prevPosition = prevPannedPositionRef.current;
        const shouldAnimatePan = !!prevPosition && (prevPosition.longitude !== currentPositionLongitude || prevPosition.latitude !== currentPositionLatitude);
        prevPannedPositionRef.current = {longitude: currentPositionLongitude, latitude: currentPositionLatitude};

        mapRef.flyTo({
            center: [currentPositionLongitude, currentPositionLatitude],
            zoom: CONST.MAPBOX.DEFAULT_ZOOM,
            animate: shouldAnimatePan,
            speed: CONST.MAPBOX.FLY_TO_SPEED,
        });
    }, [currentPositionLongitude, currentPositionLatitude, mapRef, navigation, shouldPanMapToCurrentPosition]);

    // Makes the pan held while the map was hidden, without an animation so that it does not slow down showing the map.
    useFocusEffect(
        useCallback(() => {
            if (!isPanHeldRef.current) {
                return;
            }
            isPanHeldRef.current = false;

            if (currentPositionLongitude === undefined || currentPositionLatitude === undefined || !mapRef || !shouldPanMapToCurrentPosition) {
                return;
            }

            prevPannedPositionRef.current = {longitude: currentPositionLongitude, latitude: currentPositionLatitude};
            mapRef.flyTo({
                center: [currentPositionLongitude, currentPositionLatitude],
                zoom: CONST.MAPBOX.DEFAULT_ZOOM,
                animate: false,
                speed: CONST.MAPBOX.FLY_TO_SPEED,
            });
        }, [currentPositionLongitude, currentPositionLatitude, mapRef, shouldPanMapToCurrentPosition]),
    );

    const resetBoundaries = () => {
        if (!waypoints || waypoints.length === 0) {
            return;
        }

        if (!mapRef) {
            return;
        }

        // Mapbox camera math divides by the container size, so moving the camera while the map is
        // zero-sized (e.g. while the page transition is still animating) throws. The ResizeObserver
        // refits the camera once a real size is reported.
        const container = mapRef.getContainer();
        if (!container?.clientWidth || !container?.clientHeight) {
            return;
        }

        // The camera goes back to framing the waypoints below, so the center button starts the cycle again from the current position.
        setIsWaypointsNextCenterTarget(false);

        if (waypoints.length === 1) {
            mapRef.flyTo({
                center: waypoints.at(0)?.coordinate,
                zoom: CONST.MAPBOX.SINGLE_MARKER_ZOOM,
                speed: CONST.MAPBOX.FLY_TO_SPEED,
            });
            return;
        }

        const map = mapRef.getMap();

        const {northEast, southWest} = utils.getBounds(
            waypoints.map((waypoint) => waypoint.coordinate),
            allDirectionCoordinates,
        );
        map.fitBounds([northEast, southWest], {padding: mapPadding, speed: CONST.MAPBOX.FLY_TO_SPEED});
    };

    // Key the camera framing effect on a primitive so unrelated parent re-renders (such as switching Distance tabs)
    // do not re-trigger flyTo/fitBounds when the waypoints and routes have not changed.
    const boundariesKey = utils.getBoundariesKey(waypoints, directionCoordinatesProp, alternateDirection, mapPadding);

    // The ResizeObserver outlives renders, so it reads the latest reset logic through a ref.
    useEffect(() => {
        resetBoundariesRef.current = resetBoundaries;
    }, [resetBoundaries]);

    // Must stay after the effect above: effects run in declaration order, so the ref already holds the reset logic for these waypoints.
    useEffect(() => {
        if (!boundariesKey || !mapRef) {
            return;
        }
        resetBoundariesRef.current();
    }, [boundariesKey, mapRef]);

    useEffect(() => {
        if (!mapRef) {
            return;
        }

        const resizeObserver = new ResizeObserver((entries) => {
            const {width, height} = entries.at(0)?.contentRect ?? {};
            // A zero-size report happens while the page transition collapses the container.
            // Resizing then throws inside Mapbox, so wait for a real size before updating it.
            if (!width || !height) {
                return;
            }
            mapRef.resize();
            resetBoundariesRef.current();
        });
        resizeObserver.observe(mapRef.getContainer());

        return () => {
            resizeObserver?.disconnect();
        };
    }, [mapRef]);

    // Keep the map labels in the user's preferred app locale and its disputed borders drawn from the user's
    // own worldview, reapplying whenever the map, the locale or the country changes.
    useEffect(() => {
        if (!mapRef) {
            return;
        }

        const map = mapRef.getMap();
        const applyLocalization = () => {
            map.setLanguage(utils.getMapboxLanguage(preferredLocale));
            map.setWorldview(utils.getMapboxWorldview(countryByIp));
        };

        if (map.isStyleLoaded()) {
            applyLocalization();
            return;
        }

        // Wait until the style's sources exist so localization can reload their tiles.
        map.once('style.load', applyLocalization);
        return () => {
            map.off('style.load', applyLocalization);
        };
    }, [mapRef, preferredLocale, countryByIp]);

    // Tracks the wrapper size so the map mounts when it appears and unmounts when it collapses.
    // Re-runs when the wrapper can come into existence, i.e. once the map is no longer pending.
    useEffect(() => {
        const node = containerRef.current;
        if (!node) {
            return;
        }

        const observer = new ResizeObserver((entries) => {
            const {width, height} = entries.at(0)?.contentRect ?? {};
            setHasValidContainerSize(!!width && !!height);
        });
        observer.observe(node);

        return () => {
            observer.disconnect();
        };
    }, [accessToken, isOffline]);

    // Only a real, displayed user location is something to alternate with. currentPosition falls back to initialState
    // (e.g. the first waypoint), which would otherwise make the first press zoom into that waypoint instead of framing the route.
    const canCenterOnCurrentPosition = shouldDisplayCurrentLocation && !!userLocation;
    const {singleWaypointCoordinate, hasWaypointsTarget} = utils.getCenterTargets(
        waypoints,
        allDirectionCoordinates,
        canCenterOnCurrentPosition ? [userLocation.longitude, userLocation.latitude] : undefined,
    );

    // The waypoints can disappear after the user centered on their location, so the button only offers them while they are still a target.
    const shouldShowWaypointsCenterIcon = isWaypointsNextCenterTarget && hasWaypointsTarget;

    const centerMap = () => {
        if (!mapRef) {
            return;
        }
        const waypointCoordinates = waypoints?.map((waypoint) => waypoint.coordinate) ?? [];
        const shouldCenterOnWaypoints = hasWaypointsTarget && (isWaypointsNextCenterTarget || !canCenterOnCurrentPosition);
        setIsWaypointsNextCenterTarget(!shouldCenterOnWaypoints && hasWaypointsTarget && canCenterOnCurrentPosition);

        if (shouldCenterOnWaypoints) {
            if (singleWaypointCoordinate) {
                mapRef.flyTo({
                    center: singleWaypointCoordinate,
                    zoom: CONST.MAPBOX.SINGLE_MARKER_ZOOM,
                    bearing: 0,
                    speed: CONST.MAPBOX.FLY_TO_SPEED,
                });
                return;
            }
            const {northEast, southWest} = utils.getBounds(waypointCoordinates, allDirectionCoordinates);
            const map = mapRef?.getMap();
            map?.fitBounds([southWest, northEast], {padding: mapPadding, speed: CONST.MAPBOX.FLY_TO_SPEED});
            return;
        }

        mapRef.flyTo({
            center: [currentPosition?.longitude ?? 0, currentPosition?.latitude ?? 0],
            zoom: CONST.MAPBOX.SINGLE_MARKER_ZOOM,
            bearing: 0,
            speed: CONST.MAPBOX.FLY_TO_SPEED,
        });
    };

    const saveViewState = (event: ViewStateChangeEvent) => {
        setLastViewState(event.viewState);
    };

    let initialViewState: MapProps['initialViewState'];
    if (!interactive) {
        // With no markers and no route geometry, getBounds returns infinite bounds that crash the map on init.
        // Fall back to a plain centered view state until route data arrives.
        if (!waypoints?.length && !allDirectionCoordinates.length) {
            initialViewState = {
                longitude: currentPosition?.longitude,
                latitude: currentPosition?.latitude,
                zoom: initialState.zoom,
            };
        } else {
            const {northEast, southWest} = utils.getBounds(waypoints?.map((waypoint) => waypoint.coordinate) ?? [], allDirectionCoordinates);
            initialViewState = {
                zoom: initialState.zoom,
                bounds: [northEast, southWest],
                fitBoundsOptions: {
                    padding: mapPadding,
                },
            };
        }
    } else if (lastViewState && waypoints?.length) {
        initialViewState = lastViewState;
    } else {
        // Start framed on the waypoints the same way resetBoundaries frames them, so the map does not fly in from the current location
        const firstWaypointCoordinate = waypoints?.length === 1 ? waypoints.at(0)?.coordinate : undefined;
        if (firstWaypointCoordinate) {
            initialViewState = {
                longitude: firstWaypointCoordinate[0],
                latitude: firstWaypointCoordinate[1],
                zoom: CONST.MAPBOX.SINGLE_MARKER_ZOOM,
            };
        } else if (waypoints?.length) {
            const {northEast, southWest} = utils.getBounds(
                waypoints.map((waypoint) => waypoint.coordinate),
                allDirectionCoordinates,
            );
            initialViewState = {
                bounds: [northEast, southWest],
                fitBoundsOptions: {padding: mapPadding},
            };
        } else {
            initialViewState = {
                longitude: currentPosition?.longitude,
                latitude: currentPosition?.latitude,
                zoom: initialState.zoom,
            };
        }
    }

    // The route layers only need to be interactive when there is an alternate route to pick, so that clicking a route selects it.
    const interactiveLayerIds = interactive && hasAlternateDirection ? ALTERNATE_DIRECTIONS_LAYER_IDS : undefined;

    const onDrag = () => {
        setUserInteractedWithMap(true);
        // Dragging must keep the grabbing cursor even when it starts on top of a route.
        setIsHoveringDirection(false);
        setIsWaypointsNextCenterTarget(false);
    };

    const selectClickedDirection = (event: MapMouseEvent) => {
        const isAlternate: unknown = event.features?.at(0)?.properties?.isAlternate;
        if (typeof isAlternate !== 'boolean') {
            return;
        }
        setIsAlternateDirectionSelected?.(isAlternate);
    };

    return !isOffline && !!accessToken && !!initialViewState ? (
        <View
            style={[style, !interactive ? styles.pointerEventsNone : {}]}
            // A click on the map can pick a route, and the canvas it lands on has no label, so the map reports every click
            // under its own label. The map's buttons have labels of their own, which Sentry finds first.
            dataSet={{sentryLabel: CONST.SENTRY_LABEL.MAP_VIEW.MAP, sentryLabelExact: true}}
            {...responder.panHandlers}
        >
            <div
                ref={containerRef}
                style={{position: 'relative', width: '100%', height: '100%', zIndex: -1}}
            >
                {hasValidContainerSize && (
                    <Map
                        onDrag={onDrag}
                        onMoveEnd={saveViewState}
                        ref={setRef}
                        mapboxAccessToken={accessToken}
                        initialViewState={initialViewState}
                        style={StyleUtils.getTextColorStyle(theme.mapAttributionText)}
                        mapStyle={styleURL}
                        interactive={interactive}
                        interactiveLayerIds={interactiveLayerIds}
                        onClick={selectClickedDirection}
                        // Only the interactive route layers report hover, so the pointer cursor shows up exclusively when there is an alternate route to pick.
                        onMouseEnter={() => setIsHoveringDirection(true)}
                        onMouseLeave={() => setIsHoveringDirection(false)}
                        cursor={isHoveringDirection && hasAlternateDirection ? 'pointer' : undefined}
                    >
                        {interactive && shouldDisplayCurrentLocation && (
                            <Marker
                                key="Current-position"
                                longitude={currentPosition?.longitude ?? 0}
                                latitude={currentPosition?.latitude ?? 0}
                            >
                                <ImageSVG
                                    src={expensifyIcons.MapCurrentLocation}
                                    width={CONST.MAP_MARKER_SIZES.CURRENT_LOCATION.width}
                                    height={CONST.MAP_MARKER_SIZES.CURRENT_LOCATION.height}
                                />
                            </Marker>
                        )}
                        {waypoints?.map(({coordinate, markerType, id}) => {
                            if (
                                utils.areSameCoordinate([coordinate[0], coordinate[1]], [currentPosition?.longitude ?? 0, currentPosition?.latitude ?? 0]) &&
                                interactive &&
                                shouldDisplayCurrentLocation
                            ) {
                                return null;
                            }
                            return (
                                <Marker
                                    key={id}
                                    longitude={coordinate[0]}
                                    latitude={coordinate[1]}
                                >
                                    <MapMarkerIcon markerType={markerType} />
                                </Marker>
                            );
                        })}
                        <Directions
                            directionCoordinates={directionCoordinatesProp}
                            alternateDirection={alternateDirection}
                            setIsAlternateDirectionSelected={setIsAlternateDirectionSelected}
                            distanceInMeters={distanceInMeters}
                            unit={unit}
                            waypoints={waypoints}
                        />
                    </Map>
                )}
            </div>
            {interactive && (
                <View style={[styles.pAbsolute, styles.p5, styles.t0, styles.r0, styles.zIndex1]}>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.MAP_VIEW.CENTER_BUTTON}
                        onPress={centerMap}
                        accessibilityLabel={translate('common.center')}
                    >
                        <Button.Icon
                            src={shouldShowWaypointsCenterIcon ? expensifyIcons.Expand : expensifyIcons.Crosshair}
                            fill={theme.icon}
                            hoverFill={theme.icon}
                        />
                    </Button>
                </View>
            )}
        </View>
    ) : (
        <PendingMapView
            title={translate('distance.mapPending.title')}
            subtitle={isOffline ? translate('distance.mapPending.subtitle') : translate('distance.mapPending.onlineSubtitle')}
            style={styles.mapEditView}
        />
    );
}

export default MapViewImpl;
