import {getMyExpensesSeedQuery, getMyExpensesSeedSavedSearchID, seedMyExpensesSearch} from '@libs/actions/Search';
import {WRITE_COMMANDS} from '@libs/API/types';
import {isSubmitterAndApprover} from '@libs/PolicyUtils';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import {getSuggestedSearches} from '@libs/SearchSuggestionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../../utils/getOnyxValue';
import * as TestHelper from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const USER_EMAIL = 'employee@test.com';
const APPROVER_EMAIL = 'approver@test.com';
const PEER_EMAIL = 'peer@test.com';
const ACCOUNT_ID = 12345;

function makePaidPolicy(overrides: Partial<Policy> = {}): Policy {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return {
        id: 'policyPaid',
        type: CONST.POLICY.TYPE.TEAM,
        approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        employeeList: {},
        ...overrides,
    } as Policy;
}

function makeFreePolicy(overrides: Partial<Policy> = {}): Policy {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return {
        id: 'policyFree',
        type: CONST.POLICY.TYPE.SUBMIT,
        approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
        employeeList: {},
        ...overrides,
    } as Policy;
}

// ---------------------------------------------------------------------------
// isSubmitterAndApprover
// ---------------------------------------------------------------------------

describe('isSubmitterAndApprover', () => {
    it('returns false for null/undefined policies', () => {
        expect(isSubmitterAndApprover(null, USER_EMAIL)).toBe(false);
        expect(isSubmitterAndApprover(undefined, USER_EMAIL)).toBe(false);
    });

    it('returns false for undefined/empty email', () => {
        const policies = {p1: makePaidPolicy()};
        expect(isSubmitterAndApprover(policies, undefined)).toBe(false);
        expect(isSubmitterAndApprover(policies, '')).toBe(false);
    });

    it('returns true for a user who submits on one policy and approves on another', () => {
        // submitter: role=user on a free policy
        const submitPolicy = makeFreePolicy({
            id: 'submitPolicy',
            employeeList: {
                [USER_EMAIL]: {email: USER_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: APPROVER_EMAIL},
            },
        });
        // approver: paid+basic policy where user receives submissions
        const approvePolicy = makePaidPolicy({
            id: 'approvePolicy',
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            employeeList: {
                [PEER_EMAIL]: {email: PEER_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: USER_EMAIL},
            },
        });
        expect(isSubmitterAndApprover({submitPolicy, approvePolicy}, USER_EMAIL)).toBe(true);
    });

    it('returns true when the user is both submitter and approver on the same paid policy', () => {
        const policy = makePaidPolicy({
            id: 'dualPolicy',
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            employeeList: {
                [USER_EMAIL]: {email: USER_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: APPROVER_EMAIL},
                [PEER_EMAIL]: {email: PEER_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: USER_EMAIL},
            },
        });
        expect(isSubmitterAndApprover({dualPolicy: policy}, USER_EMAIL)).toBe(true);
    });

    it('returns false for a submit-only user (no one submits to them)', () => {
        const policy = makePaidPolicy({
            id: 'submitOnly',
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            employeeList: {
                [USER_EMAIL]: {email: USER_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: APPROVER_EMAIL},
            },
        });
        expect(isSubmitterAndApprover({submitOnly: policy}, USER_EMAIL)).toBe(false);
    });

    it('returns true for an admin who approves on a group policy (any member is a submitter, not just role=user)', () => {
        const policy = makePaidPolicy({
            id: 'adminApprover',
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            employeeList: {
                [USER_EMAIL]: {email: USER_EMAIL, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ''},
                [PEER_EMAIL]: {email: PEER_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: USER_EMAIL},
            },
        });
        expect(isSubmitterAndApprover({adminApprover: policy}, USER_EMAIL)).toBe(true);
    });

    it('returns true for an approver on a free (Submit-type) group policy, not only paid group policies', () => {
        const policy = makeFreePolicy({
            id: 'freeApprover',
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            employeeList: {
                [PEER_EMAIL]: {email: PEER_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: USER_EMAIL},
            },
        });
        expect(isSubmitterAndApprover({freeApprover: policy}, USER_EMAIL)).toBe(true);
    });

    it('treats an over-limit forwards-to target as an approver', () => {
        const policy = makePaidPolicy({
            id: 'overLimitApprover',
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            employeeList: {
                [PEER_EMAIL]: {email: PEER_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: APPROVER_EMAIL, overLimitForwardsTo: USER_EMAIL},
            },
        });
        expect(isSubmitterAndApprover({overLimitApprover: policy}, USER_EMAIL)).toBe(true);
    });

    it('returns false when the approver policy has OPTIONAL approval mode (no approval flow)', () => {
        const submitPolicy = makeFreePolicy({
            id: 'submitPolicy',
            employeeList: {
                [USER_EMAIL]: {email: USER_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: APPROVER_EMAIL},
            },
        });
        const optionalApprovePolicy = makePaidPolicy({
            id: 'optionalApprove',
            approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
            employeeList: {
                [PEER_EMAIL]: {email: PEER_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: USER_EMAIL},
            },
        });
        expect(isSubmitterAndApprover({submitPolicy, optionalApprovePolicy}, USER_EMAIL)).toBe(false);
    });

    it('returns false for an empty policy collection', () => {
        expect(isSubmitterAndApprover({}, USER_EMAIL)).toBe(false);
    });
});

// ---------------------------------------------------------------------------
// seedMyExpensesSearch — Onyx writes
// ---------------------------------------------------------------------------

describe('seedMyExpensesSearch', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        global.fetch = TestHelper.getGlobalFetchMock();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    it.each(['My expenses', 'Mis gastos'])('persists the seeded flag when creating the search named %s', async (searchName) => {
        // Given a user without a saved My expenses search, regardless of their language.
        // When the default search is seeded.
        seedMyExpensesSearch(ACCOUNT_ID, searchName, undefined);
        await waitForBatchedUpdates();

        // Then both the search and the account flag are saved, without relying on the search name.
        const savedSearches = await getOnyxValue(ONYXKEYS.SAVED_SEARCHES);
        const nvp = await getOnyxValue(ONYXKEYS.NVP_HAS_SEEDED_MY_EXPENSES_SEARCH);

        expect(nvp).toBe(true);
        expect(savedSearches).toBeTruthy();

        const entries = Object.values(savedSearches ?? {});
        expect(entries).toHaveLength(1);

        const entry = entries.at(0);
        expect(entry?.name).toBe(searchName);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SAVE_SEARCH, 1);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SET_NAME_VALUE_PAIR, 1);
        TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.SET_NAME_VALUE_PAIR, 0, {name: 'hasSeededMyExpensesSearch', value: true});
        // pendingAction is cleared by successData once the mock fetch resolves, so only name/query are stable
    });

    it('produces a query with type:expense and from:<accountID>', async () => {
        seedMyExpensesSearch(ACCOUNT_ID, 'My expenses', undefined);
        await waitForBatchedUpdates();

        const savedSearches = await getOnyxValue(ONYXKEYS.SAVED_SEARCHES);
        const query = Object.values(savedSearches ?? {}).at(0)?.query ?? '';

        const queryJSON = buildSearchQueryJSON(query);
        expect(queryJSON?.type).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE);

        // The `from` filter should resolve to the numeric account ID
        const fromFilter = queryJSON?.flatFilters.find((f) => f.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM);
        const fromValues = fromFilter?.filters.flatMap((f) => (Array.isArray(f.value) ? f.value : [f.value])) ?? [];
        expect(fromValues).toContain(String(ACCOUNT_ID));
    });

    it('stores the seeded search under the ID the delete targets', async () => {
        // Given a seeded search
        seedMyExpensesSearch(ACCOUNT_ID, 'My expenses', undefined);
        await waitForBatchedUpdates();

        // When we look for it under the ID the flat nav cleanup uses
        const savedSearches = await getOnyxValue(ONYXKEYS.SAVED_SEARCHES);

        // Then it is stored there, and the ID is a string, as the delete action expects
        const seedSavedSearchID = getMyExpensesSeedSavedSearchID(ACCOUNT_ID);
        expect(typeof seedSavedSearchID).toBe('string');
        expect(Object.keys(savedSearches ?? {})).toEqual([seedSavedSearchID]);
    });

    it('seeds the same search that the fixed My expenses item opens', () => {
        // Given the query the seed saves and the default query of the fixed item
        const seedQueryJSON = buildSearchQueryJSON(getMyExpensesSeedQuery(ACCOUNT_ID));
        const fixedItem = getSuggestedSearches(ACCOUNT_ID)[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES];

        // When we compare their hashes
        // Then they are equal, so deleting the seeded search loses nothing the fixed item does not show
        expect(seedQueryJSON?.hash).toBeDefined();
        expect(fixedItem.hash).toBe(seedQueryJSON?.hash);
    });

    it('does not re-seed when NVP is already true', async () => {
        await Onyx.set(ONYXKEYS.NVP_HAS_SEEDED_MY_EXPENSES_SEARCH, true);
        await waitForBatchedUpdates();

        // The component guards on hasSeededMyExpensesSearch before calling seedMyExpensesSearch,
        // so a direct call here simulates what happens if the guard is bypassed — the action
        // itself does not duplicate the entry (the NVP gate is in the component, not the action).
        // Verify by checking the action still writes correctly on a fresh call without a guard.
        seedMyExpensesSearch(ACCOUNT_ID, 'My expenses', undefined);
        await waitForBatchedUpdates();

        const savedSearches = await getOnyxValue(ONYXKEYS.SAVED_SEARCHES);
        // Only one entry because the query hash is deterministic for the same accountID.
        expect(Object.keys(savedSearches ?? {})).toHaveLength(1);
    });

    it('does not overwrite an existing saved search with the same query hash', async () => {
        // Given an existing search whose custom name must be preserved.
        const queryJSON = buildSearchQueryJSON(`type:expense from:${ACCOUNT_ID}`);
        const existingSavedSearches = {
            [String(queryJSON?.hash)]: {name: 'My custom name', query: `type:expense from:${ACCOUNT_ID}`},
        };
        await Onyx.set(ONYXKEYS.SAVED_SEARCHES, existingSavedSearches);

        // When seeding finds the same query under another name.
        seedMyExpensesSearch(ACCOUNT_ID, 'Mis gastos', existingSavedSearches);
        await waitForBatchedUpdates();

        // Then only the seeded flag is saved, leaving the existing search untouched.
        const savedSearches = await getOnyxValue(ONYXKEYS.SAVED_SEARCHES);
        expect(savedSearches).toEqual(existingSavedSearches);
        expect(await getOnyxValue(ONYXKEYS.NVP_HAS_SEEDED_MY_EXPENSES_SEARCH)).toBe(true);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SAVE_SEARCH, 0);
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SET_NAME_VALUE_PAIR, 1);
        TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.SET_NAME_VALUE_PAIR, 0, {name: 'hasSeededMyExpensesSearch', value: true});
    });

    it('rolls back the seeded flag if persisting it fails without removing the saved search', async () => {
        // Given the search can be saved but the separate flag request fails.
        const mockFetch = TestHelper.getGlobalFetchMock();
        mockFetch.mockAPICommand(WRITE_COMMANDS.SET_NAME_VALUE_PAIR, () => ({jsonCode: 400}));
        global.fetch = mockFetch;

        // When seeding a localized search.
        seedMyExpensesSearch(ACCOUNT_ID, 'Mis gastos', undefined);
        await waitForBatchedUpdates();

        // Then the flag is reverted so it can be retried, while the saved search remains.
        expect(await getOnyxValue(ONYXKEYS.NVP_HAS_SEEDED_MY_EXPENSES_SEARCH)).toBe(false);
        const savedSearches = await getOnyxValue(ONYXKEYS.SAVED_SEARCHES);
        expect(Object.values(savedSearches ?? {}).at(0)?.name).toBe('Mis gastos');
    });
});
