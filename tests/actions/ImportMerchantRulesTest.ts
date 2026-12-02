import {getPolicyRules, importMerchantRules} from '@libs/actions/Policy/Rules';
import * as API from '@libs/API';
import {SIDE_EFFECT_REQUEST_COMMANDS} from '@libs/API/types';
import {setForceOffline} from '@libs/NetworkState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

/** A merchant rule import whose outcome is unknown must not leave the client checking duplicates against rules that may lack the ones it saved */

const RULE_ID = '100000000000000001';
const POLICY_ID = 'policy';
const STATUS_KEY = `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_RULES_FETCH_STATUS}${POLICY_ID}` as const;
const OTHER_STATUS_KEY = `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_RULES_FETCH_STATUS}other-policy` as const;
const IMPORTED_RULES = {
    [RULE_ID]: {filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.MERCHANT, operator: CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS, right: 'UBER'}, category: 'Travel'},
};

describe('importMerchantRules', () => {
    /** Hold the refresh response so assertions can observe the invalidated snapshot. */
    let requestSpy: jest.SpyInstance;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        requestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockImplementation(() => new Promise<never>(() => {}));
        await Onyx.clear();
        await Onyx.set(STATUS_KEY, CONST.RULES.FETCH_STATUS.LOADED);
        await Onyx.set(OTHER_STATUS_KEY, CONST.RULES.FETCH_STATUS.LOADED);
    });

    afterEach(() => {
        jest.restoreAllMocks();
        jest.useRealTimers();
        setForceOffline(false);
    });

    it('reads the rules again when the server answers the import with an error, and stops counting the cached ones as complete until that read lands', async () => {
        // Given rules read earlier in the session, and an import the server answers with an error, which doesn't prove nothing was saved
        jest.useFakeTimers();
        requestSpy.mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.EXP_ERROR});

        // When the rules are imported
        const isSuccessful = await importMerchantRules(POLICY_ID, IMPORTED_RULES);
        const status = await getOnyxValue(STATUS_KEY);
        await waitForBatchedUpdates();

        // Then the cached rules no longer count as complete, since the server may have saved the import, and they're read again. The same write
        // marks that read as in flight, so another screen doesn't see the rules as neither loaded nor loading and send a read of its own.
        expect(isSuccessful).toBe(false);
        expect(status).toBe(CONST.RULES.FETCH_STATUS.LOADING);
        expect(await getOnyxValue(OTHER_STATUS_KEY)).toBe(CONST.RULES.FETCH_STATUS.LOADED);
        expect(requestSpy).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.GET_RULES, {scope: CONST.RULES.SCOPE.POLICY, scopeID: POLICY_ID});
    });

    it('reads the rules again when the import request throws before any response arrives', async () => {
        // Given rules read earlier in the session, and an import whose request throws, as when the connection drops after the server got it
        jest.useFakeTimers();
        requestSpy.mockRejectedValueOnce(new TypeError('Failed to fetch'));

        // When the rules are imported
        const isSuccessful = await importMerchantRules(POLICY_ID, IMPORTED_RULES);
        const status = await getOnyxValue(STATUS_KEY);
        await waitForBatchedUpdates();

        // Then the import reports failure, and the cached rules are read again, since the server may have saved the import
        expect(isSuccessful).toBe(false);
        expect(status).toBe(CONST.RULES.FETCH_STATUS.LOADING);
        expect(requestSpy).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.GET_RULES, {scope: CONST.RULES.SCOPE.POLICY, scopeID: POLICY_ID});
    });

    it("doesn't mark the rules read as in flight when the import fails offline, since that read isn't sent", async () => {
        // Given rules read earlier in the session, and an import whose request fails because the device is offline
        jest.useFakeTimers();
        setForceOffline(true);
        requestSpy.mockRejectedValueOnce(new TypeError('Offline'));

        // When the rules are imported
        const isSuccessful = await importMerchantRules(POLICY_ID, IMPORTED_RULES);

        // Then the cached rules stop counting as complete, but no read is sent or marked in flight, which would hold every rules reader until reconnect
        expect(isSuccessful).toBe(false);
        expect(await getOnyxValue(STATUS_KEY)).toBe(CONST.RULES.FETCH_STATUS.FAILED);
        expect(await getOnyxValue(OTHER_STATUS_KEY)).toBe(CONST.RULES.FETCH_STATUS.LOADED);
        expect(requestSpy).toHaveBeenCalledTimes(1);
    });

    it('keeps the cached rules when the import succeeds', async () => {
        // Given rules read earlier in the session, and an import the server confirms
        requestSpy.mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.SUCCESS});

        // When the rules are imported
        const isSuccessful = await importMerchantRules(POLICY_ID, IMPORTED_RULES);
        await waitForBatchedUpdates();

        // Then nothing is read again, since the response brought the saved rules
        expect(isSuccessful).toBe(true);
        expect(await getOnyxValue(STATUS_KEY)).toBe(CONST.RULES.FETCH_STATUS.LOADED);
        expect(requestSpy).toHaveBeenCalledTimes(1);
    });

    it('supersedes a pre-import fetch instead of accepting its stale snapshot after an ambiguous import', async () => {
        // Given a background refresh that captured the rules before the import
        const staleResponse = Promise.withResolvers<{jsonCode: number; rules: Record<string, never>}>();
        const freshResponse = Promise.withResolvers<{jsonCode: number; rules: Record<string, never>}>();
        requestSpy
            .mockImplementationOnce(() => staleResponse.promise)
            .mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.EXP_ERROR})
            .mockImplementationOnce(() => freshResponse.promise);
        const staleRequest = getPolicyRules(POLICY_ID);
        await waitForBatchedUpdates();

        // When an import may have saved rules and the older snapshot subsequently arrives
        expect(await importMerchantRules(POLICY_ID, IMPORTED_RULES)).toBe(false);
        await waitForBatchedUpdates();
        staleResponse.resolve({jsonCode: CONST.JSON_CODE.SUCCESS, rules: {}});
        await staleRequest;
        await waitForBatchedUpdates();

        // Then only a new, post-import snapshot can restore completeness for this workspace
        expect(requestSpy).toHaveBeenCalledTimes(3);
        expect(await getOnyxValue(STATUS_KEY)).toBe(CONST.RULES.FETCH_STATUS.LOADING);
        freshResponse.resolve({jsonCode: CONST.JSON_CODE.SUCCESS, rules: {}});
        await waitForBatchedUpdates();
        expect(await getOnyxValue(STATUS_KEY)).toBe(CONST.RULES.FETCH_STATUS.LOADED);
        expect(await getOnyxValue(OTHER_STATUS_KEY)).toBe(CONST.RULES.FETCH_STATUS.LOADED);
    });
});
