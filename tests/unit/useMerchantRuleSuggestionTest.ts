import {renderHook} from '@testing-library/react-native';

import useMerchantRuleSuggestion from '@hooks/useMerchantRuleSuggestion';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Transaction} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const CURRENT_USER_EMAIL = 'employee@example.com';
const CURRENT_USER_ACCOUNT_ID = 1;
const POLICY_ID = 'ABC123';
const REPORT_ID = '555';
const TRANSACTION_ID = '777';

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
    await Onyx.multiSet({
        [ONYXKEYS.SESSION]: {email: CURRENT_USER_EMAIL, accountID: CURRENT_USER_ACCOUNT_ID},
        [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: CURRENT_USER_EMAIL}},
        [ONYXKEYS.RAM_ONLY_MERCHANT_RULE_SUGGESTION]: {
            transactionID: TRANSACTION_ID,
            reportIDs: {[TRANSACTION_ID]: REPORT_ID},
            editedFields: {[TRANSACTION_ID]: {category: true}},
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
            amount: -500,
            currency: 'USD',
            created: '2026-12-01',
        }),
    );
    await Onyx.set(`${ONYXKEYS.COLLECTION.SUGGEST_NEW_RULE_CREATION}${TRANSACTION_ID}`, {category: true});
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
});
