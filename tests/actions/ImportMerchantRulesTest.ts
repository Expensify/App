import {importMerchantRules} from '@libs/actions/Policy/Rules';
import * as API from '@libs/API';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS} from '@libs/API/types';
import {setForceOffline} from '@libs/NetworkState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

/** A merchant rule import whose outcome is unknown must not leave the client checking duplicates against rules that may lack the ones it saved */

const RULE_ID = '100000000000000001';
const IMPORTED_RULES = {
    [RULE_ID]: {filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.MERCHANT, operator: CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS, right: 'UBER'}, category: 'Travel'},
};

describe('importMerchantRules', () => {
    const mockFetch = TestHelper.getGlobalFetchMock();

    /** The rules read never settles, as a read that throws doesn't, so a test sees what the import changed before it */
    let readSpy: jest.SpyInstance;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        global.fetch = mockFetch;
        readSpy = jest.spyOn(API, 'read').mockImplementation(() => {});
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.RAM_ONLY_HAS_RULES_DATA_BEEN_FETCHED, true);
    });

    afterEach(() => {
        jest.restoreAllMocks();
        jest.useRealTimers();
        setForceOffline(false);
    });

    it('reads the rules again when the server answers the import with an error, and stops counting the cached ones as complete until that read lands', async () => {
        // Given rules read earlier in the session, and an import the server answers with an error, which doesn't prove nothing was saved
        jest.useFakeTimers();
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.IMPORT_MERCHANT_RULES_SPREADSHEET, () => ({jsonCode: CONST.JSON_CODE.EXP_ERROR}));

        // When the rules are imported
        const isSuccessful = await importMerchantRules('policy', IMPORTED_RULES);
        const isMarkedInFlight = await getOnyxValue(ONYXKEYS.RAM_ONLY_IS_LOADING_RULES);
        await waitForBatchedUpdates();

        // Then the cached rules no longer count as complete, since the server may have saved the import, and they're read again. The same write
        // marks that read as in flight, so another screen doesn't see the rules as neither loaded nor loading and send a read of its own.
        expect(isSuccessful).toBe(false);
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_HAS_RULES_DATA_BEEN_FETCHED)).toBe(false);
        expect(isMarkedInFlight).toBe(true);
        expect(readSpy).toHaveBeenCalledWith(READ_COMMANDS.GET_RULES, {}, expect.anything());
    });

    it('reads the rules again when the import request throws before any response arrives', async () => {
        // Given rules read earlier in the session, and an import whose request throws, as when the connection drops after the server got it
        jest.useFakeTimers();
        mockFetch.mockImplementationOnce(() => Promise.reject(new TypeError('Failed to fetch')));

        // When the rules are imported
        const isSuccessful = await importMerchantRules('policy', IMPORTED_RULES);
        await waitForBatchedUpdates();

        // Then the import reports failure, and the cached rules are read again, since the server may have saved the import
        expect(isSuccessful).toBe(false);
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_HAS_RULES_DATA_BEEN_FETCHED)).toBe(false);
        expect(readSpy).toHaveBeenCalledWith(READ_COMMANDS.GET_RULES, {}, expect.anything());
    });

    it("doesn't mark the rules read as in flight when the import fails offline, since that read isn't sent", async () => {
        // Given rules read earlier in the session, and an import whose request fails because the device is offline
        jest.useFakeTimers();
        setForceOffline(true);

        // When the rules are imported
        const isSuccessful = await importMerchantRules('policy', IMPORTED_RULES);

        // Then the cached rules stop counting as complete, but no read is sent or marked in flight, which would hold every rules reader until reconnect
        expect(isSuccessful).toBe(false);
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_HAS_RULES_DATA_BEEN_FETCHED)).toBe(false);
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_IS_LOADING_RULES)).toBe(false);
        expect(readSpy).not.toHaveBeenCalled();
    });

    it('keeps the cached rules when the import succeeds', async () => {
        // Given rules read earlier in the session, and an import the server confirms
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.IMPORT_MERCHANT_RULES_SPREADSHEET, () => ({jsonCode: CONST.JSON_CODE.SUCCESS}));

        // When the rules are imported
        const isSuccessful = await importMerchantRules('policy', IMPORTED_RULES);
        await waitForBatchedUpdates();

        // Then nothing is read again, since the response brought the saved rules
        expect(isSuccessful).toBe(true);
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_HAS_RULES_DATA_BEEN_FETCHED)).toBe(true);
        expect(readSpy).not.toHaveBeenCalled();
    });
});
