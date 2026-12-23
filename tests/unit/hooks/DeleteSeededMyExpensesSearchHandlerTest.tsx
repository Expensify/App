import {render} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {deleteSavedSearch, getMyExpensesSeedQuery, getMyExpensesSeedSavedSearchID} from '@libs/actions/Search';
import type * as SearchActions from '@libs/actions/Search';
import DeleteSeededMyExpensesSearchHandler from '@libs/Navigation/AppNavigator/DeleteSeededMyExpensesSearchHandler';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Beta} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/actions/Search', () => ({
    ...jest.requireActual<typeof SearchActions>('@libs/actions/Search'),
    deleteSavedSearch: jest.fn(),
}));

const ACCOUNT_ID = 12345;
const EMAIL = 'approver@test.com';
const SEED_ID = getMyExpensesSeedSavedSearchID(ACCOUNT_ID) ?? '';

/** Stands in for the cache of an earlier session: a dual-role user with the untouched seeded search */
async function arrangeCachedAccount(betas: Beta[]) {
    const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC, approver: EMAIL};
    await Onyx.set(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID, email: EMAIL});
    await Onyx.set(ONYXKEYS.BETAS, betas);
    await Onyx.set(ONYXKEYS.NVP_HAS_SEEDED_MY_EXPENSES_SEARCH, true);
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
    await Onyx.set(ONYXKEYS.SAVED_SEARCHES, {[SEED_ID]: {name: 'My expenses', query: getMyExpensesSeedQuery(ACCOUNT_ID)}});
    await waitForBatchedUpdatesWithAct();
}

/** Stands in for a successful OpenApp or ReconnectApp, whose success data sets the flag */
async function receiveFreshAppData() {
    await Onyx.merge(ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA, true);
    await waitForBatchedUpdatesWithAct();
}

async function renderHandler() {
    render(
        <OnyxListItemProvider>
            <DeleteSeededMyExpensesSearchHandler />
        </OnyxListItemProvider>,
    );
    await waitForBatchedUpdatesWithAct();
}

describe('DeleteSeededMyExpensesSearchHandler', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('does not delete from cached data before the server has sent this session data', async () => {
        // Given a cached untouched seeded search for a user with the beta, which may predate an edit made on another device
        await arrangeCachedAccount([CONST.BETAS.FLAT_NAV]);

        // When the handler renders and no OpenApp or ReconnectApp response has arrived yet
        await renderHandler();

        // Then nothing is deleted, because deleting an edited search would be irreversible
        expect(deleteSavedSearch).not.toHaveBeenCalled();
    });

    it('deletes the seeded search once fresh app data arrives', async () => {
        // Given the same cached state, with the handler already rendered and waiting
        await arrangeCachedAccount([CONST.BETAS.FLAT_NAV]);
        await renderHandler();
        expect(deleteSavedSearch).not.toHaveBeenCalled();

        // When the server's response lands and sets the fresh data flag
        await receiveFreshAppData();

        // Then the seeded search is deleted, because the data it was checked against now comes from this session
        expect(deleteSavedSearch).toHaveBeenCalledTimes(1);
        expect(deleteSavedSearch).toHaveBeenCalledWith(SEED_ID);
    });

    it('does not delete with fresh app data when the user does not have the flat nav beta', async () => {
        // Given an untouched seeded search for a user without the beta, who has no fixed My expenses item
        await arrangeCachedAccount([]);

        // When fresh app data arrives
        await renderHandler();
        await receiveFreshAppData();

        // Then the saved search stays, because it is still their only My expenses
        expect(deleteSavedSearch).not.toHaveBeenCalled();
    });
});
