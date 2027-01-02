import {act, render} from '@testing-library/react-native';

import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation from '@libs/Navigation/Navigation';

import DynamicIOURequestStepWaypoint from '@pages/iou/request/step/DynamicIOURequestStepWaypoint';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';
import type {Waypoint} from '@src/types/onyx/Transaction';

import type {ComponentProps} from 'react';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type ScreenProps = ComponentProps<typeof DynamicIOURequestStepWaypoint>;
type AddressSelection = (waypoint: Waypoint) => Promise<void>;

let mockSelectAddress: AddressSelection;

jest.mock('@components/AddressSearch', () => ({
    __esModule: true,
    default: ({onPress}: {onPress: AddressSelection}) => {
        mockSelectAddress = onPress;
        return null;
    },
}));

const transactionID = CONST.IOU.OPTIMISTIC_TRANSACTION_ID;
const draftKey = `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}` as const;
const stop = {name: 'Oxford', address: 'Oxford, UK', lat: 51.75, lng: -1.26};
const routes = {
    route0: {
        distance: 90000,
        geometry: {
            coordinates: [
                [-0.12, 51.5],
                [-1.26, 51.75],
            ],
            type: 'LineString',
        },
    },
    route1: {
        distance: 100000,
        geometry: {
            coordinates: [
                [-0.12, 51.5],
                [-0.8, 51.6],
                [-1.26, 51.75],
            ],
            type: 'LineString',
        },
    },
} satisfies NonNullable<Transaction['routes']>;

async function openStop(errorFields?: Transaction['errorFields']) {
    await Onyx.set(
        draftKey,
        createMock<Transaction>({
            transactionID,
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                waypoints: {
                    waypoint0: {name: 'London', address: 'London, UK', lat: 51.5, lng: -0.12},
                    waypoint1: {...stop, keyForList: 'original-stop'},
                },
                selectedRouteKey: 'route1',
                customUnit: {routeDistanceMeters: 100000, quantity: 100, distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS},
            },
            routes,
            errorFields,
        }),
    );

    render(
        <OnyxListItemProvider>
            <CurrentUserPersonalDetailsProvider>
                <LocaleContextProvider>
                    <NavigationContainer>
                        <DynamicIOURequestStepWaypoint
                            route={createMock<ScreenProps['route']>({
                                params: {transactionID, pageIndex: '1', action: CONST.IOU.ACTION.CREATE, iouType: CONST.IOU.TYPE.SUBMIT, reportID: '1'},
                            })}
                            navigation={createMock<ScreenProps['navigation']>({})}
                        />
                    </NavigationContainer>
                </LocaleContextProvider>
            </CurrentUserPersonalDetailsProvider>
        </OnyxListItemProvider>,
    );
    await waitForBatchedUpdatesWithAct();
}

async function selectStop(waypoint: Waypoint) {
    await act(async () => {
        await mockSelectAddress(waypoint);
    });
    await waitForBatchedUpdatesWithAct();
    return Onyx.get(draftKey);
}

describe('Selecting the same stop again in a new map expense', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
    });

    afterEach(async () => {
        jest.restoreAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('returns to the map without clearing the selected alternate route', async () => {
        // Given the user picked the alternate route before reopening the stop
        await openStop();

        // When the same address is selected from recent destinations
        const draft = await selectStop(stop);

        // Then the map can show the existing route without fetching it again
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
        expect(draft?.routes).toEqual(routes);
        expect(draft?.comment?.selectedRouteKey).toBe('route1');
        expect(draft?.comment?.customUnit?.routeDistanceMeters).toBe(100000);
    });

    it('invalidates the route when coordinates change under the same address', async () => {
        // Given a calculated route to Oxford
        await openStop();

        // When the address provider returns a different point for the same label
        const draft = await selectStop({...stop, lat: 51.76});

        // Then the new point replaces the old one and the map must calculate a new route
        expect(draft?.comment?.waypoints?.waypoint1?.lat).toBe(51.76);
        expect(draft?.routes).toBeUndefined();
        expect(draft?.comment?.selectedRouteKey).toBeUndefined();
    });

    it('allows retrying an unchanged stop after a route error', async () => {
        // Given a route error alongside previously calculated routes
        await openStop({route: {error: 'Route unavailable'}});

        // When the user selects the same stop again
        const draft = await selectStop(stop);

        // Then neither the error nor the stale route blocks a retry
        expect(draft?.errorFields?.route).toBeUndefined();
        expect(draft?.routes).toBeUndefined();
    });
});
