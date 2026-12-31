import {trackMerchantRuleSuggestion} from '@libs/actions/MerchantRuleSuggestion';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {MerchantRuleSuggestion, Policy, Report, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {getOnyxData} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const CURRENT_USER_EMAIL = 'employee@example.com';
const CURRENT_USER_ACCOUNT_ID = 1;
const OTHER_MEMBER_ACCOUNT_ID = 2;
const POLICY_ID = 'ABC123';
const OTHER_POLICY_ID = 'XYZ789';
const FIRST_TAG_LEVEL = 0;
const SECOND_TAG_LEVEL = 1;
const TRANSACTION_ID = '777';
const THREAD_REPORT_ID = '555';

function buildPolicy(type: ValueOf<typeof CONST.POLICY.TYPE>, role: ValueOf<typeof CONST.POLICY.ROLE>, id = POLICY_ID): Policy {
    return createMock<Policy>({
        id,
        name: 'Workspace',
        type,
        role,
        owner: CURRENT_USER_EMAIL,
        areRulesEnabled: true,
        employeeList: {[CURRENT_USER_EMAIL]: {email: CURRENT_USER_EMAIL, role}},
    });
}

function buildExpenseReport(policyID: string, ownerAccountID = CURRENT_USER_ACCOUNT_ID): Report {
    return createMock<Report>({reportID: '999', type: CONST.REPORT.TYPE.EXPENSE, policyID, ownerAccountID});
}

function buildSelfDM(): Report {
    return createMock<Report>({reportID: '888', type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM});
}

const transaction = createMock<Transaction>({
    transactionID: TRANSACTION_ID,
    reportID: '999',
    merchant: 'Starbucks',
    category: 'Meals',
    amount: -500,
    currency: 'USD',
    created: '2026-12-01',
});

function trackCategoryEdit(policy: Policy, parentReport: Report) {
    trackMerchantRuleSuggestion({
        transactionID: TRANSACTION_ID,
        field: CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY,
        reportID: THREAD_REPORT_ID,
        policy,
        policyCategories: undefined,
        transaction,
        parentReport,
        currentUserLogin: CURRENT_USER_EMAIL,
        currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
    });
}

async function getRecordedSuggestion() {
    let suggestion: OnyxEntry<MerchantRuleSuggestion>;
    await getOnyxData({
        key: ONYXKEYS.RAM_ONLY_MERCHANT_RULE_SUGGESTION,
        callback: (value) => {
            suggestion = value;
        },
    });
    return suggestion;
}

describe('trackMerchantRuleSuggestion', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        await Onyx.set(ONYXKEYS.SESSION, {email: CURRENT_USER_EMAIL, accountID: CURRENT_USER_ACCOUNT_ID});
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('records an admin edit on a Control workspace with Rules on', async () => {
        // Given an admin editing an expense on a workspace that can hold a merchant rule
        trackCategoryEdit(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.ADMIN), buildExpenseReport(POLICY_ID));
        await waitForBatchedUpdates();

        // When the stored offer is read back
        const suggestion = await getRecordedSuggestion();

        // Then the edit is recorded against the workspace, so the server's verdict can turn it into a workspace rule
        // offer there
        expect(suggestion?.editedFields?.[TRANSACTION_ID]?.category).toBe(true);
        expect(suggestion?.editedFieldLocations?.[TRANSACTION_ID]?.category).toBe(POLICY_ID);
    });

    it('skips an admin edit on a Collect workspace, which cannot hold a merchant rule', async () => {
        // Given an admin editing an expense on a Collect workspace
        trackCategoryEdit(buildPolicy(CONST.POLICY.TYPE.TEAM, CONST.POLICY.ROLE.ADMIN), buildExpenseReport(POLICY_ID));
        await waitForBatchedUpdates();

        // When the stored offer is read back
        const suggestion = await getRecordedSuggestion();

        // Then nothing is recorded, because admins are only offered a workspace rule
        expect(suggestion).toBeUndefined();
    });

    it('records an owner edit on their personal workspace, since its owner is offered a personal rule', async () => {
        // Given the owner, who is also the admin, editing an expense on their personal workspace
        trackCategoryEdit(buildPolicy(CONST.POLICY.TYPE.PERSONAL, CONST.POLICY.ROLE.ADMIN), buildExpenseReport(POLICY_ID));
        await waitForBatchedUpdates();

        // When the stored offer is read back
        const suggestion = await getRecordedSuggestion();

        // Then the edit is recorded, so the server can confirm the personal rule the callout offers
        expect(suggestion?.transactionID).toBe(TRANSACTION_ID);
    });

    it("skips an approver's edit on another member's expense, since a personal rule only changes the approver's own expenses", async () => {
        // Given a member who approves a report another member submitted, editing an expense on it
        trackCategoryEdit(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER), buildExpenseReport(POLICY_ID, OTHER_MEMBER_ACCOUNT_ID));
        await waitForBatchedUpdates();

        // When the stored offer is read back
        const suggestion = await getRecordedSuggestion();

        // Then nothing is recorded, because the only rule they could be offered would never apply to this expense
        expect(suggestion).toBeUndefined();
    });

    it('records a member edit on a Collect workspace, since a personal rule works on any plan', async () => {
        // Given a member editing an expense on a Collect workspace
        trackCategoryEdit(buildPolicy(CONST.POLICY.TYPE.TEAM, CONST.POLICY.ROLE.USER), buildExpenseReport(POLICY_ID));
        await waitForBatchedUpdates();

        // When the stored offer is read back
        const suggestion = await getRecordedSuggestion();

        // Then the edit is recorded, so the member can be offered a personal rule
        expect(suggestion?.editedFields?.[TRANSACTION_ID]?.category).toBe(true);
    });

    it('records an edit on a tracked expense even though it borrows another workspace', async () => {
        // Given a tracked expense in the self DM, edited with the fields of a workspace it has not moved to
        trackCategoryEdit(buildPolicy(CONST.POLICY.TYPE.TEAM, CONST.POLICY.ROLE.ADMIN, OTHER_POLICY_ID), buildSelfDM());
        await waitForBatchedUpdates();

        // When the stored offer is read back
        const suggestion = await getRecordedSuggestion();

        // Then the edit is recorded, because a tracked expense can only ever lead to a personal rule, and it is
        // recorded as made in the self DM so moving the expense to a workspace doesn't turn it into a workspace rule
        expect(suggestion?.editedFields?.[TRANSACTION_ID]?.category).toBe(true);
        expect(suggestion?.editedFieldLocations?.[TRANSACTION_ID]?.category).toBe(CONST.REPORT.CHAT_TYPE.SELF_DM);
    });

    it('skips an edit on a workspace expense when the editor offered another workspace', async () => {
        // Given an expense on one workspace edited with the fields of a different workspace
        trackCategoryEdit(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER, OTHER_POLICY_ID), buildExpenseReport(POLICY_ID));
        await waitForBatchedUpdates();

        // When the stored offer is read back
        const suggestion = await getRecordedSuggestion();

        // Then nothing is recorded, so no rule is offered on a workspace the expense is not on
        expect(suggestion).toBeUndefined();
    });

    it('records which workspace a tracked expense took its tag from', async () => {
        // Given a tag edit on a tracked expense, made with the tag list of the active workspace
        trackMerchantRuleSuggestion({
            transactionID: TRANSACTION_ID,
            field: CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAG,
            reportID: THREAD_REPORT_ID,
            policy: buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER, OTHER_POLICY_ID),
            policyCategories: undefined,
            transaction,
            parentReport: buildSelfDM(),
            currentUserLogin: CURRENT_USER_EMAIL,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
        });
        await waitForBatchedUpdates();

        // When the stored offer is read back
        const suggestion = await getRecordedSuggestion();

        // Then that workspace is recorded, so switching the active workspace before the verdict leaves the tag out
        expect(suggestion?.tagPolicyIDs?.[TRANSACTION_ID]).toBe(OTHER_POLICY_ID);
    });

    it('records each tag level against the workspace it was picked from', async () => {
        // Given a tracked expense whose first tag level was picked on one workspace and whose second level was then
        // picked on another
        const editTagLevel = (policyID: string, level: number) =>
            trackMerchantRuleSuggestion({
                transactionID: TRANSACTION_ID,
                field: CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAG,
                reportID: THREAD_REPORT_ID,
                policy: buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER, policyID),
                policyCategories: undefined,
                transaction,
                parentReport: buildSelfDM(),
                editedTagLevels: [level],
                currentUserLogin: CURRENT_USER_EMAIL,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            });
        editTagLevel(POLICY_ID, FIRST_TAG_LEVEL);
        editTagLevel(OTHER_POLICY_ID, SECOND_TAG_LEVEL);
        await waitForBatchedUpdates();

        // When the stored offer is read back
        const suggestion = await getRecordedSuggestion();

        // Then each level keeps its own workspace, so the rule can leave out the level picked from the first one
        expect(suggestion?.editedTagLevels?.[TRANSACTION_ID]).toEqual({[FIRST_TAG_LEVEL]: POLICY_ID, [SECOND_TAG_LEVEL]: OTHER_POLICY_ID});
        expect(suggestion?.tagPolicyIDs?.[TRANSACTION_ID]).toBe(OTHER_POLICY_ID);
    });

    it('records which workspace a tracked expense took its tax from', async () => {
        // Given a tax edit on a tracked expense, made with the rates of the active workspace
        trackMerchantRuleSuggestion({
            transactionID: TRANSACTION_ID,
            field: CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAX,
            reportID: THREAD_REPORT_ID,
            policy: buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER, OTHER_POLICY_ID),
            policyCategories: undefined,
            transaction,
            parentReport: buildSelfDM(),
            currentUserLogin: CURRENT_USER_EMAIL,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
        });
        await waitForBatchedUpdates();

        // When the stored offer is read back
        const suggestion = await getRecordedSuggestion();

        // Then that workspace is recorded, so switching the active workspace before the verdict leaves the tax out
        expect(suggestion?.taxPolicyIDs?.[TRANSACTION_ID]).toBe(OTHER_POLICY_ID);
    });

    it("doesn't record an edit by an admin whose role is only in a Collect workspace's member list", async () => {
        // Given a Collect workspace that doesn't carry the user's role yet, but lists them as an admin
        const policy = createMock<Policy>({...buildPolicy(CONST.POLICY.TYPE.TEAM, CONST.POLICY.ROLE.ADMIN), role: undefined});

        // When they edit a category on an expense there
        trackCategoryEdit(policy, buildExpenseReport(POLICY_ID));
        await waitForBatchedUpdates();

        // Then nothing is recorded, since admins are only offered a workspace rule and Collect can't hold one
        const suggestion = await getRecordedSuggestion();
        expect(suggestion).toBeUndefined();
    });
});
