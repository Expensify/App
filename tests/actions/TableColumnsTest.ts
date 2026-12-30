import setTableColumns from '@libs/actions/TableColumns';
import {WRITE_COMMANDS} from '@libs/API/types';
import * as NetworkStore from '@libs/Network/NetworkStore';

import CONST from '@src/CONST';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import type {MockFetch} from '../utils/TestHelper';

import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

OnyxUpdateManager();

const TABLE_ID = CONST.TABLES.WORKSPACE_CUSTOM_COLUMNS_TABLE_IDS.MEMBERS;

/** Reads a parameter of the SetTableColumns request */
function getRequestParameter(parameter: string) {
    const body = TestHelper.getFetchMockCalls(WRITE_COMMANDS.SET_TABLE_COLUMNS).at(0)?.[1]?.body;
    return body instanceof FormData ? body.get(parameter) : undefined;
}

async function getSavedColumns() {
    return (await getOnyxValue(ONYXKEYS.NVP_TABLE_COLUMNS))?.[TABLE_ID];
}

describe('setTableColumns', () => {
    let mockFetch: MockFetch;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        mockFetch = TestHelper.createGlobalFetchMock();
        global.fetch = mockFetch;
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('saves the columns and restores the previous ones if the request fails', async () => {
        // Given saved columns
        await Onyx.set(ONYXKEYS.NVP_TABLE_COLUMNS, {[TABLE_ID]: ['member', 'role']});
        mockFetch.pause();

        // When the user saves new columns
        setTableColumns(TABLE_ID, ['member', 'approver', 'role'], ['member', 'role']);
        await waitForBatchedUpdates();

        // Then the new columns are shown and sent
        expect(await getSavedColumns()).toEqual(['member', 'approver', 'role']);
        expect([getRequestParameter('table'), getRequestParameter('columns')]).toEqual([TABLE_ID, JSON.stringify(['member', 'approver', 'role'])]);

        // When the request fails
        mockFetch.fail();
        await mockFetch.resume();
        await waitForBatchedUpdates();

        // Then the previous columns are back
        expect(await getSavedColumns()).toEqual(['member', 'role']);
    });

    it('clears the saved columns on reset and restores them if the request fails', async () => {
        // Given saved columns
        await Onyx.set(ONYXKEYS.NVP_TABLE_COLUMNS, {[TABLE_ID]: ['member', 'customField1']});
        mockFetch.pause();

        // When the user resets the columns
        setTableColumns(TABLE_ID, [], ['member', 'customField1']);
        await waitForBatchedUpdates();

        // Then the saved columns are removed and an empty list is sent
        expect(await getSavedColumns()).toBeUndefined();
        expect(getRequestParameter('columns')).toBe('[]');

        // When the request fails
        mockFetch.fail();
        await mockFetch.resume();
        await waitForBatchedUpdates();

        // Then the saved columns are back
        expect(await getSavedColumns()).toEqual(['member', 'customField1']);
    });

    it('leaves no saved columns if the request fails and nothing was saved before', async () => {
        // Given no saved columns
        mockFetch.pause();

        // When the user saves columns and the request fails
        setTableColumns(TABLE_ID, ['member', 'role'], undefined);
        await waitForBatchedUpdates();
        mockFetch.fail();
        await mockFetch.resume();
        await waitForBatchedUpdates();

        // Then no columns are saved
        expect(await getSavedColumns()).toBeUndefined();
    });

    it('only updates the columns locally in a Supportal session', async () => {
        // Given a support agent signed in to a customer's account
        jest.spyOn(NetworkStore, 'isSupportAuthToken').mockReturnValue(true);

        // When the agent changes the columns
        setTableColumns(TABLE_ID, ['member', 'approver'], undefined);
        await waitForBatchedUpdates();

        // Then nothing is sent and the columns update locally
        expect(TestHelper.getFetchMockCalls(WRITE_COMMANDS.SET_TABLE_COLUMNS)).toHaveLength(0);
        expect(await getSavedColumns()).toEqual(['member', 'approver']);
    });
});
