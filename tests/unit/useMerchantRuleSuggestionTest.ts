import {renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useMerchantRuleSuggestion from '@hooks/useMerchantRuleSuggestion';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Transaction} from '@src/types/onyx';
import type {MerchantRuleSuggestionField} from '@src/types/onyx/MerchantRuleSuggestion';

import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {withPersonalDetails} from '../utils/PersonalDetailsTestUtils';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const CURRENT_USER_EMAIL = 'employee@example.com';
const CURRENT_USER_ACCOUNT_ID = 1;
const POLICY_ID = 'ABC123';
const REPORT_ID = '555';
const TRANSACTION_ID = '777';
const OTHER_POLICY_ID = 'XYZ789';
const FIRST_TAG_LEVEL = 0;
const SECOND_TAG_LEVEL = 1;
const TAX_CODE = 'id_TAX_RATE_1';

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

/** A tracked expense, which sits in no report until it is moved to a workspace. */
const TRACKED_EXPENSE = {reportID: CONST.REPORT.UNREPORTED_REPORT_ID, taxCode: TAX_CODE};

function buildPolicyWithTax(): Policy {
    return {
        ...buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER),
        taxRates: {name: 'Tax', defaultExternalID: TAX_CODE, defaultValue: '5%', foreignTaxDefault: TAX_CODE, taxes: {[TAX_CODE]: {name: 'VAT', value: '5%'}}},
    };
}

async function setUpConfirmedEdits(
    policy: Policy,
    edits: Partial<Record<MerchantRuleSuggestionField, boolean>>,
    activePolicyID?: string,
    transactionOverrides: Partial<Transaction> = {},
    editPolicyID = POLICY_ID,
    editLocation: string = transactionOverrides.reportID === CONST.REPORT.UNREPORTED_REPORT_ID ? CONST.REPORT.CHAT_TYPE.SELF_DM : POLICY_ID,
) {
    await Onyx.multiSet({
        [ONYXKEYS.SESSION]: {email: CURRENT_USER_EMAIL, accountID: CURRENT_USER_ACCOUNT_ID},
        ...withPersonalDetails({[CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: CURRENT_USER_EMAIL}}),
        [ONYXKEYS.RAM_ONLY_MERCHANT_RULE_SUGGESTION]: {
            transactionID: TRANSACTION_ID,
            reportIDs: {[TRANSACTION_ID]: REPORT_ID},
            editedFields: {[TRANSACTION_ID]: edits},
            editedFieldLocations: {[TRANSACTION_ID]: Object.fromEntries(Object.keys(edits).map((field) => [field, editLocation]))},
            ...(edits.tag ? {tagPolicyIDs: {[TRANSACTION_ID]: editPolicyID}} : {}),
            ...(edits.tax ? {taxPolicyIDs: {[TRANSACTION_ID]: editPolicyID}} : {}),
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
            ...transactionOverrides,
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
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then the admin keeps today's workspace rule offer
        expect(result.current.suggestion).toBeDefined();
        expect(result.current.isPersonalRule).toBe(false);
    });

    it('offers a personal rule to a member, who cannot create workspace rules', async () => {
        // Given a member whose repeated category edit the server confirmed
        await setUpConfirmedCategoryEdit(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER));

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then the member is offered a personal expense rule instead
        expect(result.current.suggestion).toBeDefined();
        expect(result.current.isPersonalRule).toBe(true);
    });

    it('offers a personal rule to a member of a Collect workspace', async () => {
        // Given a member of a workspace that cannot hold merchant rules at all
        await setUpConfirmedCategoryEdit(buildPolicy(CONST.POLICY.TYPE.TEAM, CONST.POLICY.ROLE.USER));

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then a personal rule is still offered, since it does not depend on the workspace plan
        expect(result.current.suggestion).toBeDefined();
        expect(result.current.isPersonalRule).toBe(true);
    });

    it('offers nothing to an admin of a Collect workspace', async () => {
        // Given an admin of a workspace that cannot hold merchant rules
        await setUpConfirmedCategoryEdit(buildPolicy(CONST.POLICY.TYPE.TEAM, CONST.POLICY.ROLE.ADMIN));

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then admins are never switched to a personal rule, so no callout shows
        expect(result.current.suggestion).toBeUndefined();
    });

    it('offers a personal rule on the personal workspace, even though its owner is its admin', async () => {
        // Given a tracked expense on the user's own personal workspace
        await setUpConfirmedCategoryEdit(buildPolicy(CONST.POLICY.TYPE.PERSONAL, CONST.POLICY.ROLE.ADMIN));

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then a personal rule is offered
        expect(result.current.suggestion).toBeDefined();
        expect(result.current.isPersonalRule).toBe(true);
    });

    it("leaves a member's tag out of a personal rule when the expense is on another workspace than the active one", async () => {
        // Given a member whose confirmed category and tag edits are on a workspace that isn't their active one
        await setUpConfirmedEdits(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER), {category: true, tag: true}, OTHER_POLICY_ID);

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then only the category seeds the rule, since the personal rule page lists the active workspace's tags
        expect(result.current.isPersonalRule).toBe(true);
        expect(result.current.fields).toEqual([CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY]);
    });

    it('offers nothing to a member whose only edit is a tag on another workspace than the active one', async () => {
        // Given a member whose only confirmed edit is a tag, on a workspace that isn't their active one
        await setUpConfirmedEdits(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER), {tag: true}, OTHER_POLICY_ID);

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then no callout shows, since the rule would have nothing to apply
        expect(result.current.suggestion).toBeUndefined();
    });

    it("keeps a member's tag in a personal rule when the expense is on the active workspace", async () => {
        // Given a member whose confirmed tag edit is on their active workspace
        await setUpConfirmedEdits(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER), {tag: true}, POLICY_ID);

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then the tag seeds the rule, since the rule page lists this workspace's tags
        expect(result.current.fields).toEqual([CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAG]);
    });

    it("keeps an admin's tag in a workspace rule whatever the active workspace", async () => {
        // Given an admin whose confirmed tag edit is on a workspace that isn't their active one
        await setUpConfirmedEdits(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.ADMIN), {tag: true}, OTHER_POLICY_ID);

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then the tag still seeds the workspace rule, which lists the expense's own workspace tags
        expect(result.current.isPersonalRule).toBe(false);
        expect(result.current.fields).toEqual([CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAG]);
    });

    it("seeds a tracked expense's tax from the active workspace, whose rates the edit offered", async () => {
        // Given a confirmed tax edit on a tracked expense, made with the rates of the active workspace
        await setUpConfirmedEdits(buildPolicyWithTax(), {tax: true}, POLICY_ID, TRACKED_EXPENSE);

        // When the callout is resolved on the tracked expense's thread, which has no workspace
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, undefined), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then a personal rule is offered with the tax, read from the workspace whose rates the edit used
        expect(result.current.isPersonalRule).toBe(true);
        expect(result.current.fields).toEqual([CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAX]);
        expect(result.current.policy?.id).toBe(POLICY_ID);
    });

    it("keeps a tracked expense's tag when the active workspace offered it", async () => {
        // Given a confirmed tag edit on a tracked expense, made with the tags of the active workspace
        await setUpConfirmedEdits(buildPolicyWithTax(), {tag: true}, POLICY_ID, TRACKED_EXPENSE);

        // When the callout is resolved on the tracked expense's thread, which has no workspace
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, undefined), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then the tag seeds the personal rule, since the rule page lists that same workspace's tags
        expect(result.current.isPersonalRule).toBe(true);
        expect(result.current.fields).toEqual([CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAG]);
    });

    it("seeds only the tag levels picked from the last tag edit's workspace", async () => {
        // Given a tracked expense whose first tag level was picked on another workspace, and whose second level was
        // then picked on the active one, which has the same tag lists
        await setUpConfirmedEdits(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER), {tag: true}, POLICY_ID, {...TRACKED_EXPENSE, tag: 'Sales:General'});
        await Onyx.merge(ONYXKEYS.RAM_ONLY_MERCHANT_RULE_SUGGESTION, {editedTagLevels: {[TRANSACTION_ID]: {[FIRST_TAG_LEVEL]: OTHER_POLICY_ID, [SECOND_TAG_LEVEL]: POLICY_ID}}});
        await waitForBatchedUpdatesWithAct();

        // When the callout is resolved on the tracked expense's thread
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, undefined), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then only the second level seeds the rule, since the first was picked from a tag list the rule won't use
        expect(result.current.editedTagLevels).toEqual({[FIRST_TAG_LEVEL]: false, [SECOND_TAG_LEVEL]: true});
    });

    it("leaves a tracked expense's tag out once the active workspace changed after the edit", async () => {
        // Given category and tag edits on a tracked expense, the tag picked from a workspace that is no longer active
        await setUpConfirmedEdits(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER), {category: true, tag: true}, OTHER_POLICY_ID, TRACKED_EXPENSE, POLICY_ID);

        // When the callout is resolved on the tracked expense's thread
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, undefined), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then only the category seeds the rule, since the rule page would list the tag under another workspace's list
        expect(result.current.isPersonalRule).toBe(true);
        expect(result.current.fields).toEqual([CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY]);
    });

    it("leaves a tracked expense's tax out once the active workspace changed after the edit", async () => {
        // Given category and tax edits on a tracked expense, the tax picked from a workspace that is no longer active,
        // and the now active workspace holding the same code at another rate
        const basePolicy = buildPolicyWithTax();
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${OTHER_POLICY_ID}`, {
            ...basePolicy,
            id: OTHER_POLICY_ID,
            taxRates: {...basePolicy.taxRates, taxes: {[TAX_CODE]: {name: 'VAT', value: '20%'}}},
        });
        await setUpConfirmedEdits(basePolicy, {category: true, tax: true}, OTHER_POLICY_ID, TRACKED_EXPENSE, POLICY_ID);

        // When the callout is resolved on the tracked expense's thread
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, undefined), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then only the category seeds the rule, since the tax would be saved at the new workspace's rate
        expect(result.current.isPersonalRule).toBe(true);
        expect(result.current.fields).toEqual([CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY]);
    });

    it('offers nothing on a workspace for an edit made while the expense was tracked', async () => {
        // Given a confirmed category edit made in the self DM, and the expense since moved to a Control workspace the
        // user admins
        await setUpConfirmedEdits(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.ADMIN), {category: true}, undefined, {}, POLICY_ID, CONST.REPORT.CHAT_TYPE.SELF_DM);

        // When the callout is resolved on the expense, now on that workspace
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then no callout shows, since an edit judged for a personal rule must not become a rule for the whole workspace
        expect(result.current.suggestion).toBeUndefined();
    });

    it('offers nothing for an edit made on another workspace than the one the expense is on now', async () => {
        // Given a confirmed category edit made while the expense was on another workspace
        await setUpConfirmedEdits(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.ADMIN), {category: true}, undefined, {}, POLICY_ID, OTHER_POLICY_ID);

        // When the callout is resolved on the expense, now on this workspace
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then no callout shows, since the edit was judged for the other workspace
        expect(result.current.suggestion).toBeUndefined();
    });

    it('offers only the edits made where the expense is now', async () => {
        // Given a tag edit made while the expense was tracked, then a category edit after it moved to the workspace
        await setUpConfirmedEdits(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.ADMIN), {category: true, tag: true});
        await Onyx.merge(ONYXKEYS.RAM_ONLY_MERCHANT_RULE_SUGGESTION, {editedFieldLocations: {[TRANSACTION_ID]: {tag: CONST.REPORT.CHAT_TYPE.SELF_DM}}});
        await waitForBatchedUpdatesWithAct();

        // When the callout is resolved on the expense, now on that workspace
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then the workspace rule carries only the category, the edit made on this workspace
        expect(result.current.isPersonalRule).toBe(false);
        expect(result.current.fields).toEqual([CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY]);
    });

    it('offers nothing to a member when the merchant is `.`, which a personal rule reads as any merchant', async () => {
        // Given a member's confirmed category edit on an expense whose merchant is `.`
        await setUpConfirmedEdits(buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER), {category: true}, undefined, {merchant: '.'});

        // When the callout is resolved on that expense
        const {result} = renderHook(() => useMerchantRuleSuggestion(REPORT_ID, POLICY_ID), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then no callout shows, since the rule it would make applies to every expense
        expect(result.current.suggestion).toBeUndefined();
    });
});
