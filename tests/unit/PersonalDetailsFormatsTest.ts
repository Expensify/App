import {renderHook} from '@testing-library/react-native';

import {useAllPersonalDetails, usePersonalDetail, usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';

import {getPersonalDetail, getPersonalDetailByLogin} from '@libs/PersonalDetailsStore';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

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
});
