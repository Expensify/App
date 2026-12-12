import {renderHook} from '@testing-library/react-native';

import useMerchantRuleSuggestion from '@hooks/useMerchantRuleSuggestion';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Transaction} from '@src/types/onyx';
import type {MerchantRuleSuggestionField} from '@src/types/onyx/MerchantRuleSuggestion';

import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const CURRENT_USER_EMAIL = 'employee@example.com';
const CURRENT_USER_ACCOUNT_ID = 1;
const POLICY_ID = 'ABC123';
const REPORT_ID = '555';
const TRANSACTION_ID = '777';
const OTHER_POLICY_ID = 'XYZ789';

function buildPolicy(type: ValueOf<typeof CONST.POLICY.TYPE>, role: ValueOf<typeof CONST.POLICY.ROLE>): Policy {
    return createMock<Policy>({
        id: POLICY_ID,
        name: 'Workspace',
        type,
        role,
        owner: CURRENT_USER_EMAIL,
        areRulesEnabled: true,
        employeeList: {[CURRENT_USER_EMAIL]: {email: CURRENT_USER_EMAIL, role}},
    });
}

async function setUpConfirmedCategoryEdit(policy: Policy) {
    await setUpConfirmedEdits(policy, {category: true});
}

async function setUpConfirmedEdits(policy: Policy, edits: Partial<Record<MerchantRuleSuggestionField, boolean>>, activePolicyID?: string) {
    await Onyx.multiSet({
        [ONYXKEYS.SESSION]: {email: CURRENT_USER_EMAIL, accountID: CURRENT_USER_ACCOUNT_ID},
        [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: CURRENT_USER_EMAIL}},
        [ONYXKEYS.RAM_ONLY_MERCHANT_RULE_SUGGESTION]: {
            transactionID: TRANSACTION_ID,
            reportIDs: {[TRANSACTION_ID]: REPORT_ID},
            editedFields: {[TRANSACTION_ID]: edits},
        },
    });
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
    await Onyx.set(
        `${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`,
        createMock<Transaction>({
            transactionID: TRANSACTION_ID,
            reportID: '999',
            merchant: 'Starbucks',
            category: 'Meals',
            tag: 'Sales',
            amount: -500,
            currency: 'USD',
            created: '2026-12-01',
        }),
    );
    await Onyx.set(`${ONYXKEYS.COLLECTION.SUGGEST_NEW_RULE_CREATION}${TRANSACTION_ID}`, edits);
    if (activePolicyID) {
        await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, activePolicyID);
    }
    await waitForBatchedUpdatesWithAct();
}

describe('useMerchantRuleSuggestion', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    afterEach(async () => {
        await Onyx.clear();
    });

    it('offers a workspace rule to an admin of a Control workspace with Rules on', async () => {
        // Given an admin whose repeated category edit the server confirmed
        await setUpConfirmedCategoryEdit(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.ADMIN));

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the admin keeps today's workspace rule offer
        expect(result.current.suggestion).toBeDefined();
        expect(result.current.isPersonalRule).toBe(false);
    });

    it('offers a personal rule to a member, who cannot create workspace rules', async () => {
        // Given a member whose repeated category edit the server confirmed
        await setUpConfirmedCategoryEdit(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER));

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the member is offered a personal expense rule instead
        expect(result.current.suggestion).toBeDefined();
        expect(result.current.isPersonalRule).toBe(true);
    });

    it('offers a personal rule to a member of a Collect workspace', async () => {
        // Given a member of a workspace that cannot hold merchant rules at all
        await setUpConfirmedCategoryEdit(buildPolicy(CONST.POLICY.TYPE.TEAM, CONST.POLICY.ROLE.USER));

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID));
        await waitForBatchedUpdatesWithAct();

        // Then a personal rule is still offered, since it does not depend on the workspace plan
        expect(result.current.suggestion).toBeDefined();
        expect(result.current.isPersonalRule).toBe(true);
    });

    it('offers nothing to an admin of a Collect workspace', async () => {
        // Given an admin of a workspace that cannot hold merchant rules
        await setUpConfirmedCategoryEdit(buildPolicy(CONST.POLICY.TYPE.TEAM, CONST.POLICY.ROLE.ADMIN));

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID));
        await waitForBatchedUpdatesWithAct();

        // Then admins are never switched to a personal rule, so no callout shows
        expect(result.current.suggestion).toBeUndefined();
    });

    it('offers a personal rule on the personal workspace, even though its owner is its admin', async () => {
        // Given a tracked expense on the user's own personal workspace
        await setUpConfirmedCategoryEdit(buildPolicy(CONST.POLICY.TYPE.PERSONAL, CONST.POLICY.ROLE.ADMIN));

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID));
        await waitForBatchedUpdatesWithAct();

        // Then a personal rule is offered
        expect(result.current.suggestion).toBeDefined();
        expect(result.current.isPersonalRule).toBe(true);
    });

    it("leaves a member's tag out of a personal rule when the expense is on another workspace than the active one", async () => {
        // Given a member whose confirmed category and tag edits are on a workspace that isn't their active one
        await setUpConfirmedEdits(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER), {category: true, tag: true}, OTHER_POLICY_ID);

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID));
        await waitForBatchedUpdatesWithAct();

        // Then only the category seeds the rule, since the personal rule page lists the active workspace's tags
        expect(result.current.isPersonalRule).toBe(true);
        expect(result.current.fields).toEqual([CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY]);
    });

    it('offers nothing to a member whose only edit is a tag on another workspace than the active one', async () => {
        // Given a member whose only confirmed edit is a tag, on a workspace that isn't their active one
        await setUpConfirmedEdits(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER), {tag: true}, OTHER_POLICY_ID);

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID));
        await waitForBatchedUpdatesWithAct();

        // Then no callout shows, since the rule would have nothing to apply
        expect(result.current.suggestion).toBeUndefined();
    });

    it("keeps a member's tag in a personal rule when the expense is on the active workspace", async () => {
        // Given a member whose confirmed tag edit is on their active workspace
        await setUpConfirmedEdits(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER), {tag: true}, POLICY_ID);

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the tag seeds the rule, since the rule page lists this workspace's tags
        expect(result.current.fields).toEqual([CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAG]);
    });

    it("keeps an admin's tag in a workspace rule whatever the active workspace", async () => {
        // Given an admin whose confirmed tag edit is on a workspace that isn't their active one
        await setUpConfirmedEdits(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.ADMIN), {tag: true}, OTHER_POLICY_ID);

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the tag still seeds the workspace rule, which lists the expense's own workspace tags
        expect(result.current.isPersonalRule).toBe(false);
        expect(result.current.fields).toEqual([CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAG]);
    });
});
