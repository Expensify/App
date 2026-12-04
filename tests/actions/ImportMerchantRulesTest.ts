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

    it('keeps the rules read earlier when the server answers the import with an error, since an answered error saved nothing', async () => {
        // Given rules read earlier in the session, and an import the server answers with an error
        requestSpy.mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.EXP_ERROR});

        // When the rules are imported
        const isSuccessful = await importMerchantRules(POLICY_ID, IMPORTED_RULES);
        await waitForBatchedUpdates();

        // Then the import reports failure without reading the rules again, since a new read would replace the rules on the device for nothing
        expect(isSuccessful).toBe(false);
        expect(await getOnyxValue(STATUS_KEY)).toBe(CONST.RULES.FETCH_STATUS.LOADED);
        expect(requestSpy).toHaveBeenCalledTimes(1);
    });

    it.each([
        {description: 'throws before any response arrives', mockImportResponse: () => requestSpy.mockRejectedValueOnce(new TypeError('Failed to fetch'))},
        {description: 'resolves without a jsonCode, as it does when the connection drops', mockImportResponse: () => requestSpy.mockResolvedValueOnce({})},
    ])('reads the rules again when the import request $description, and stops counting the cached ones as complete until that read lands', async ({mockImportResponse}) => {
        // Given rules read earlier in the session, and an import that gets no answer, as when the connection drops after the server got it
        jest.useFakeTimers();
        mockImportResponse();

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

    it('marks the rules read as failed when the connection drops right after it is marked as on its way, rather than leaving it in flight with nothing sent', async () => {
        // Given an import that gets no answer, and a connection that drops just after the rules read is marked as on its way
        requestSpy.mockRejectedValueOnce(new TypeError('Failed to fetch'));
        const set = Onyx.set;
        jest.spyOn(Onyx, 'set').mockImplementation((key, value) => {
            const update = set(key, value);
            if (key === STATUS_KEY && value === CONST.RULES.FETCH_STATUS.LOADING) {
                queueMicrotask(() => setForceOffline(true));
            }
            return update;
        });

        // When the rules are imported
        expect(await importMerchantRules(POLICY_ID, IMPORTED_RULES)).toBe(false);
        await waitForBatchedUpdates();

        // Then the read counts as failed, so rules readers that mount after the reconnect send it again instead of waiting for a read that was never sent
        expect(await getOnyxValue(STATUS_KEY)).toBe(CONST.RULES.FETCH_STATUS.FAILED);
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
            .mockRejectedValueOnce(new TypeError('Failed to fetch'))
            .mockImplementationOnce(() => freshResponse.promise);
        const staleRequest = getPolicyRules(POLICY_ID);
        await waitForBatchedUpdates();

        // When an import that got no answer may have saved rules, and the older snapshot arrives after it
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
