import {renderHook} from '@testing-library/react-native';

import {useAllPersonalDetails, usePersonalDetail, usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';

import * as OnyxUpdates from '@libs/actions/OnyxUpdates';
import {flushQueue} from '@libs/actions/QueuedOnyxUpdates';
import {SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import MovePersonalDetailsListToCollection from '@libs/migrations/MovePersonalDetailsListToCollection';
import {getPersonalDetail, getPersonalDetailByLogin} from '@libs/PersonalDetailsStore';
import Pusher from '@libs/Pusher';
import PusherUtils from '@libs/PusherUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OnyxUpdateEvent} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import {withPersonalDetails, withPersonalDetailsInBothFormats} from '../utils/PersonalDetailsTestUtils';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const ALICE_ID = 1;
const ALICE = {accountID: ALICE_ID, login: 'alice@test.com', displayName: 'Alice'};
const STALE_ALICE = {...ALICE, displayName: 'Stale Alice'};

describe('personal details formats sent by the server', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it.each([
        {format: 'only the collection', stored: withPersonalDetails({[ALICE_ID]: ALICE})},
        {format: 'both formats', stored: withPersonalDetailsInBothFormats({[ALICE_ID]: ALICE}, {[ALICE_ID]: STALE_ALICE})},
    ])('reads people from the collection when the server sends $format', async ({stored}) => {
        // Given people as the server sends them during or after the rollout, with an outdated copy in the legacy list if there is one
        await Onyx.multiSet(stored);
        await waitForBatchedUpdatesWithAct();

        // When they are read by components and by code outside React
        const {result} = renderHook(() => ({
            one: usePersonalDetail(ALICE_ID)[0],
            byIDs: usePersonalDetailsByIDs([ALICE_ID])[0],
            all: useAllPersonalDetails()[0],
        }));
        await waitForBatchedUpdatesWithAct();

        // Then every reader returns the collection's version, because the legacy list goes away once the rollout ends
        expect(result.current).toEqual({one: ALICE, byIDs: {[ALICE_ID]: ALICE}, all: {[ALICE_ID]: ALICE}});
        expect(getPersonalDetail(ALICE_ID)).toEqual(ALICE);
        expect(getPersonalDetailByLogin(ALICE.login)).toEqual(ALICE);
    });

    it.each([
        {response: 'a read response', command: SIDE_EFFECT_REQUEST_COMMANDS.LOAD_PERSONAL_DETAILS, apiRequestType: CONST.API_REQUEST_TYPE.MAKE_REQUEST_WITH_SIDE_EFFECTS},
        {response: 'a queued write response', command: WRITE_COMMANDS.OPEN_APP, apiRequestType: CONST.API_REQUEST_TYPE.WRITE},
    ])('stores people from $response in the collection when the server sends only the legacy list', async ({command, apiRequestType}) => {
        // Given a fresh install, where the migration finds no people and never runs again
        await MovePersonalDetailsListToCollection();

        // When the server's first response has people only in the legacy list
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            lastUpdateID: 0,
            previousUpdateID: 0,
            request: {command, data: {apiRequestType}},
            response: {
                jsonCode: CONST.JSON_CODE.SUCCESS,
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.PERSONAL_DETAILS_LIST, value: {[ALICE_ID]: ALICE}}],
            },
        });
        await flushQueue();
        await waitForBatchedUpdatesWithAct();

        // Then they can be read, and the legacy key stays empty because nothing reads it anymore
        expect(getPersonalDetail(ALICE_ID)).toEqual(ALICE);
        expect(await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST)).toBeUndefined();
    });

    it.each([{type: CONST.ONYX_UPDATE_TYPES.PUSHER}, {type: CONST.ONYX_UPDATE_TYPES.AIRSHIP}])(
        'stores people from $type events in the collection when the server sends only the legacy list',
        async ({type}) => {
            // Given a person who is already in the collection
            PusherUtils.subscribeToMultiEvent(Pusher.TYPE.MULTIPLE_EVENT_TYPE.ONYX_API_UPDATE, (updates) => Onyx.update(updates));
            await Onyx.multiSet(withPersonalDetails({[ALICE_ID]: STALE_ALICE}));

            // When an event changes their name only in the legacy list
            await OnyxUpdates.apply({
                type,
                lastUpdateID: 1,
                previousUpdateID: 0,
                updates: [
                    {
                        eventType: Pusher.TYPE.MULTIPLE_EVENT_TYPE.ONYX_API_UPDATE,
                        data: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.PERSONAL_DETAILS_LIST, value: {[ALICE_ID]: {displayName: ALICE.displayName}}}],
                    },
                ],
            });
            await waitForBatchedUpdatesWithAct();

            // Then the new name is shown without losing their other details, and the legacy key stays empty because nothing reads it anymore
            expect(getPersonalDetail(ALICE_ID)).toEqual(ALICE);
            expect(await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST)).toBeUndefined();
        },
    );

    it('still handles Pusher events that carry no list of updates', async () => {
        // Given a handler for the reconnect event, which has no updates to apply
        const reconnect = jest.fn(() => Promise.resolve());
        PusherUtils.subscribeToMultiEvent(Pusher.TYPE.MULTIPLE_EVENT_TYPE.RECONNECT_APP, reconnect);
        const event = createMock<OnyxUpdateEvent<never>>({eventType: Pusher.TYPE.MULTIPLE_EVENT_TYPE.RECONNECT_APP});

        // When the event is applied
        await OnyxUpdates.apply({type: CONST.ONYX_UPDATE_TYPES.PUSHER, lastUpdateID: 1, previousUpdateID: 0, updates: [event]});

        // Then the app still reconnects, because looking for people in a missing list must not throw
        expect(reconnect).toHaveBeenCalledTimes(1);
    });
});
