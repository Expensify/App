import {
    canSeedPersonalRuleTax,
    getChangedTagLevels,
    getExpenseRuleDraftFromTransaction,
    getMerchantRuleDraftFromTransaction,
    getOfferableMerchantRuleSuggestionFields,
    getRuleSuggestionTarget,
    isMerchantRuleSuggestionLive,
} from '@libs/MerchantRuleSuggestionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {MerchantRuleSuggestion, MerchantRuleSuggestionConfirmation, Policy, PolicyTagLists, Transaction} from '@src/types/onyx';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';

const TRANSACTION_ID = '1234567890';
const OTHER_TRANSACTION_ID = '9999';
const CURRENT_USER_LOGIN = 'member@test.com';

/**
 * A minimal expense the draft builder can read. Tests override only the fields they exercise, so the seeding table is
 * validated against a realistic transaction rather than a hand-picked subset.
 */
const buildTransaction = (overrides: Partial<Transaction> = {}) =>
    ({
        transactionID: TRANSACTION_ID,
        merchant: 'Starbucks',
        amount: -500,
        currency: 'USD',
        created: '2026-09-01',
        reportID: '999',
        comment: {},
        ...overrides,
    }) as Transaction;

/** The recorded tag levels, built rather than written inline so the level numbers stay out of an object literal. */
const buildEditedTagLevels = (levels: number[]): Record<string, boolean> => Object.fromEntries(levels.map((level) => [level, true]));

/** A workspace holding one tax rate, to exercise seeding a rate that is still there against one that is not. */
const buildPolicyWithTax = (taxCode: string, value = '0%', policyIndex = 0): Policy => {
    const policy = createRandomPolicy(policyIndex);
    policy.taxRates = {
        name: 'Tax',
        defaultExternalID: taxCode,
        defaultValue: '0%',
        foreignTaxDefault: taxCode,
        taxes: Object.fromEntries([[taxCode, {name: 'Tax exempt', value}]]),
    };
    return policy;
};

/**
 * Dependent tags: `Ops` exists under both departments, `General` applies under any department, and `East` only under
 * `Sales:Ops`.
 */
const DEPENDENT_TAG_LISTS: PolicyTagLists = {
    Department: {
        name: 'Department',
        required: false,
        orderWeight: 0,
        tags: {
            Sales: {name: 'Sales', enabled: true},
            Marketing: {name: 'Marketing', enabled: true},
        },
    },
    Team: {
        name: 'Team',
        required: false,
        orderWeight: 1,
        tags: {
            Ops: {name: 'Ops', enabled: true, rules: {parentTagsFilter: '^Sales$'}},
            OpsMarketing: {name: 'Ops', enabled: true, rules: {parentTagsFilter: '^Marketing$'}},
            General: {name: 'General', enabled: true},
        },
    },
    Region: {
        name: 'Region',
        required: false,
        orderWeight: 2,
        tags: {
            East: {name: 'East', enabled: true, rules: {parentTagsFilter: '^Sales:Ops$'}},
        },
    },
};

const buildSuggestion = (overrides: Partial<MerchantRuleSuggestion> = {}) =>
    ({
        transactionID: TRANSACTION_ID,
        reportIDs: {[TRANSACTION_ID]: '999'},
        editedFields: {[TRANSACTION_ID]: {category: true}},
        ...overrides,
    }) as MerchantRuleSuggestion;

const buildConfirmation = (overrides: Partial<MerchantRuleSuggestionConfirmation> = {}): MerchantRuleSuggestionConfirmation => ({
    category: true,
    ...overrides,
});

describe('isMerchantRuleSuggestionLive', () => {
    it('is not live without a stored offer', () => {
        // Given neither edits nor a verdict, which is how both records read before the first tracked edit
        // When the offer is checked
        // Then it does not stand
        expect(isMerchantRuleSuggestionLive(undefined, undefined)).toBe(false);
    });

    it('is not live until an edit names the expense offering', () => {
        // Given a record holding no expense, which is how it reads before the first tracked edit
        // When the offer is checked
        // Then it does not stand, since there is no expense for the callout to offer on
        expect(isMerchantRuleSuggestionLive(buildSuggestion({transactionID: undefined}), buildConfirmation())).toBe(false);
    });

    it('is live once the server has confirmed an edited field', () => {
        // Given an edit the server judged worth a rule
        // When the offer is checked
        // Then it stands
        expect(isMerchantRuleSuggestionLive(buildSuggestion(), buildConfirmation())).toBe(true);
    });

    it('is not live while the edit is still waiting on the server', () => {
        // Given an edit recorded before its queued write has been answered
        // When the offer is checked
        // Then it does not stand, since only the server can say the edit repeats
        expect(isMerchantRuleSuggestionLive(buildSuggestion(), undefined)).toBe(false);
    });

    it('is not live when the server turned the edit down', () => {
        // Given a verdict saying this edit is a one-off, which is what the server returns for a first edit
        // When the offer is checked
        // Then it does not stand
        expect(isMerchantRuleSuggestionLive(buildSuggestion(), buildConfirmation({category: false}))).toBe(false);
    });

    it('is not live when the only confirmed field was never edited', () => {
        // Given a verdict for a field the user did not edit on this expense, which is what a response for an expense
        // the call site declined to record leaves behind, and what a verdict outliving its session reads like
        const suggestion = buildSuggestion({editedFields: {[TRANSACTION_ID]: {[CONST.MERCHANT_RULE_SUGGESTION_FIELDS.DESCRIPTION]: true}}});

        // When the offer is checked
        // Then it does not stand, since there is no field the rule could be built from
        expect(isMerchantRuleSuggestionLive(suggestion, buildConfirmation())).toBe(false);
    });

    it('is not live once this expense is retired', () => {
        // Given an offer the user saw and left behind
        const suggestion = buildSuggestion({retiredTransactionIDs: {[TRANSACTION_ID]: true}});

        // When the offer is checked
        // Then it does not stand
        expect(isMerchantRuleSuggestionLive(suggestion, buildConfirmation())).toBe(false);
    });

    it('stays live when a different expense was retired', () => {
        // Given an offer left behind on an expense that is no longer the one offering
        const suggestion = buildSuggestion({retiredTransactionIDs: {[OTHER_TRANSACTION_ID]: true}});

        // When the offer is checked
        // Then it stands, since retiring one expense must not silence the next one
        expect(isMerchantRuleSuggestionLive(suggestion, buildConfirmation())).toBe(true);
    });

    it('stays live after being seen, since seeing it is not taking it', () => {
        // Given a callout that has rendered and recorded the report it rendered in
        // When the offer is checked
        // Then it stands, because the offer ends on leaving that report rather than on reaching it
        expect(isMerchantRuleSuggestionLive(buildSuggestion({seenInReportID: '999'}), buildConfirmation())).toBe(true);
    });

    it('is not live once this expense is dismissed', () => {
        // Given an offer the user dismissed with the X
        // When the offer is checked
        // Then it does not stand
        expect(isMerchantRuleSuggestionLive(buildSuggestion({dismissedTransactionIDs: [TRANSACTION_ID]}), buildConfirmation())).toBe(false);
    });

    it('stays live when a different expense was dismissed', () => {
        // Given a dismissal recorded against another expense
        // When the offer is checked
        // Then it stands, since a dismissal silences one expense rather than the feature
        expect(isMerchantRuleSuggestionLive(buildSuggestion({dismissedTransactionIDs: [OTHER_TRANSACTION_ID]}), buildConfirmation())).toBe(true);
    });
});

describe('getOfferableMerchantRuleSuggestionFields', () => {
    it('offers only the fields the server confirmed', () => {
        // Given an expense whose category repeats often enough to earn a rule, edited alongside a one-off description
        const suggestion = buildSuggestion({editedFields: {[TRANSACTION_ID]: {category: true, [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.DESCRIPTION]: true}}});

        // When the fields the rule may carry are worked out
        // Then the one-off description is left out, so the rule does not impose it on every future expense
        expect(getOfferableMerchantRuleSuggestionFields(suggestion, buildConfirmation())).toEqual([CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY]);
    });

    it('offers nothing for an expense other than the one offering', () => {
        // Given edits recorded against an expense that is not the one the verdict named
        const suggestion = buildSuggestion({editedFields: {[OTHER_TRANSACTION_ID]: {category: true}}});

        // When the fields the rule may carry are worked out
        // Then nothing is offered, since another expense's edits must not seed this one's rule
        expect(getOfferableMerchantRuleSuggestionFields(suggestion, buildConfirmation())).toEqual([]);
    });

    it('offers nothing for a verdict with no edits left to answer', () => {
        // Given a stored verdict and no edits, which is how a session that outlived its RAM-only edits reads
        // When the fields the rule may carry are worked out
        // Then nothing is offered, so a verdict on its own can never raise a callout
        expect(getOfferableMerchantRuleSuggestionFields(undefined, buildConfirmation())).toEqual([]);
    });
});

describe('getRuleSuggestionTarget', () => {
    const buildPolicy = (type: Policy['type'], role: Policy['role']): Policy => ({...createRandomPolicy(0), type, role, areRulesEnabled: true});

    it.each([
        ['an admin of a Control workspace with Rules on', CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.ADMIN, true, CONST.MERCHANT_RULE_SUGGESTION_TARGET.WORKSPACE],
        ['an editor who can write Rules on a Control workspace', CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER, true, CONST.MERCHANT_RULE_SUGGESTION_TARGET.WORKSPACE],
        ['a member of a Control workspace', CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.USER, false, CONST.MERCHANT_RULE_SUGGESTION_TARGET.PERSONAL],
        ['a member who can write Rules on a Collect workspace', CONST.POLICY.TYPE.TEAM, CONST.POLICY.ROLE.USER, true, CONST.MERCHANT_RULE_SUGGESTION_TARGET.PERSONAL],
        ['the owner of their personal workspace', CONST.POLICY.TYPE.PERSONAL, CONST.POLICY.ROLE.ADMIN, true, CONST.MERCHANT_RULE_SUGGESTION_TARGET.PERSONAL],
        ['an admin of a Collect workspace', CONST.POLICY.TYPE.TEAM, CONST.POLICY.ROLE.ADMIN, true, undefined],
        ['an editor of a Submit workspace', CONST.POLICY.TYPE.SUBMIT, CONST.POLICY.ROLE.EDITOR, true, undefined],
    ] as const)('offers %s: %s', (_, type, role, canWriteRules, expected) => {
        // Given a workspace of this plan and a user with this role and Rules access
        const policy = buildPolicy(type, role);

        // When the kind of rule their edit could become is resolved
        const target = getRuleSuggestionTarget({policy, policyCategories: undefined, canWriteRules, currentUserLogin: CURRENT_USER_LOGIN});

        // Then only those who can open the workspace rule page get one, admins and editors elsewhere get nothing, and
        // everyone else gets a personal rule
        expect(target).toBe(expected);
    });

    it('offers nothing to an admin of a Control workspace with Rules off', () => {
        // Given a Control workspace whose Rules feature is off
        const policy = {...buildPolicy(CONST.POLICY.TYPE.CORPORATE, CONST.POLICY.ROLE.ADMIN), areRulesEnabled: false};

        // When the kind of rule an admin's edit could become is resolved
        const target = getRuleSuggestionTarget({policy, policyCategories: undefined, canWriteRules: true, currentUserLogin: CURRENT_USER_LOGIN});

        // Then nothing is offered, since the workspace rule page is unreachable and admins never get a personal rule
        expect(target).toBeUndefined();
    });

    it.each([
        ['an admin', CONST.POLICY.ROLE.ADMIN],
        ['an editor', CONST.POLICY.ROLE.EDITOR],
    ] as const)('offers nothing to %s of a Collect workspace whose role is only in its member list', (_, role) => {
        // Given a Collect workspace that doesn't carry the user's role yet, but lists it for their login
        const policy = createMock<Policy>({
            ...buildPolicy(CONST.POLICY.TYPE.TEAM, CONST.POLICY.ROLE.USER),
            role: undefined,
            employeeList: {[CURRENT_USER_LOGIN]: {email: CURRENT_USER_LOGIN, role}},
        });

        // When the kind of rule their edit could become is resolved
        const target = getRuleSuggestionTarget({policy, policyCategories: undefined, canWriteRules: false, currentUserLogin: CURRENT_USER_LOGIN});

        // Then the role is read from the member list, so they get nothing rather than a member's personal rule
        expect(target).toBeUndefined();
    });
});

describe('canSeedPersonalRuleTax', () => {
    const taxCode = 'id_TAX_EXEMPT';
    const transaction = buildTransaction({taxCode});

    it('seeds a rate that every workspace holding its code holds at the same value', () => {
        // Given the expense's workspace and the personal rule form agree on the rate for its code
        const policy = buildPolicyWithTax(taxCode);

        // When checking whether a personal rule may carry the expense's tax
        const canSeed = canSeedPersonalRuleTax(transaction, policy, {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy});

        // Then it may, since the rule would save the rate the expense has
        expect(canSeed).toBe(true);
    });

    it('leaves out a rate whose code another workspace holds at a different value', () => {
        // Given another workspace, listed first, holds the expense's code at 20%
        const policy = buildPolicyWithTax(taxCode);
        const otherPolicy = buildPolicyWithTax(taxCode, '20%', 1);
        const policies = {[`${ONYXKEYS.COLLECTION.POLICY}${otherPolicy.id}`]: otherPolicy, [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy};

        // When checking whether a personal rule may carry the expense's tax
        const canSeed = canSeedPersonalRuleTax(transaction, policy, policies);

        // Then it may not, since the rule would apply a rate the expense never had
        expect(canSeed).toBe(false);
    });

    it("leaves out a rate whose code another workspace holds at a different value, even when the expense's workspace comes first", () => {
        // Given the expense's workspace holds the code at 0% and comes first, and another workspace holds it at 20%
        const policy = buildPolicyWithTax(taxCode);
        const otherPolicy = buildPolicyWithTax(taxCode, '20%', 1);
        const policies = {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy, [`${ONYXKEYS.COLLECTION.POLICY}${otherPolicy.id}`]: otherPolicy};

        // When checking whether a personal rule may carry the expense's tax
        const canSeed = canSeedPersonalRuleTax(transaction, policy, policies);

        // Then it may not, since the rule holds only the code and would apply 20% on the other workspace's expenses
        expect(canSeed).toBe(false);
    });

    it('seeds a rate when the other workspaces do not hold its code', () => {
        // Given another workspace that has no rate with the expense's code
        const policy = buildPolicyWithTax(taxCode);
        const otherPolicy = buildPolicyWithTax('id_OTHER', '20%', 1);
        const policies = {[`${ONYXKEYS.COLLECTION.POLICY}${otherPolicy.id}`]: otherPolicy, [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy};

        // When checking whether a personal rule may carry the expense's tax
        const canSeed = canSeedPersonalRuleTax(transaction, policy, policies);

        // Then it may, since no workspace reads the code as another rate
        expect(canSeed).toBe(true);
    });

    it('leaves out a rate the workspace no longer holds', () => {
        // Given the expense's tax code is gone from its workspace
        const policy = buildPolicyWithTax('id_OTHER');

        // When checking whether a personal rule may carry the expense's tax
        const canSeed = canSeedPersonalRuleTax(transaction, policy, {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy});

        // Then it may not, since there is no rate to carry
        expect(canSeed).toBe(false);
    });
});

describe('getMerchantRuleDraftFromTransaction with dependent tags', () => {
    const buildTagDraft = (tag: string, editedLevels: number[]) =>
        getMerchantRuleDraftFromTransaction(buildTransaction({tag}), [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAG], undefined, buildEditedTagLevels(editedLevels), DEPENDENT_TAG_LISTS);

    it('keeps the parent a selected tag needs', () => {
        // Given `Ops` was picked under `Sales`, and this `Ops` only applies under `Sales`
        // When the rule draft is built
        // Then `Sales` comes along, so the rule's tag picker can select `Ops`
        expect(buildTagDraft('Sales:Ops', [1])?.tag).toBe('Sales:Ops');
    });

    it('keeps the parent of the same-named tag the expense used', () => {
        // Given `Ops` was picked under `Marketing`, where a different `Ops` than the one under `Sales` lives
        // When the rule draft is built
        // Then `Marketing` comes along, not `Sales`
        expect(buildTagDraft('Marketing:Ops', [1])?.tag).toBe('Marketing:Ops');
    });

    it('leaves out the parent of a tag that applies under any parent', () => {
        // Given `General` was picked under `Sales`, and `General` applies under every department
        // When the rule draft is built
        // Then the department stays out, so the rule doesn't overwrite it on future expenses
        expect(buildTagDraft('Sales:General', [1])?.tag).toBe(':General');
    });

    it('sets no tag when the edited level was cleared', () => {
        // Given `Ops` was added and then cleared, leaving only the unedited `Sales`
        // When the rule draft is built
        // Then no tag is set, since the user never changed the department
        expect(buildTagDraft('Sales', [1])).not.toHaveProperty('tag');
    });

    it('keeps every parent of a deeper tag', () => {
        // Given `East` was picked under `Sales:Ops`, and `East` only applies there
        // When the rule draft is built
        // Then both parents come along
        expect(buildTagDraft('Sales:Ops:East', [2])?.tag).toBe('Sales:Ops:East');
    });

    it('keeps the parent of a tag whose own parent was edited too', () => {
        // Given the department and team were both edited, to `Sales` and `Ops`
        // When the rule draft is built
        // Then the tag is carried whole
        expect(buildTagDraft('Sales:Ops', [0, 1])?.tag).toBe('Sales:Ops');
    });
});

describe('getChangedTagLevels', () => {
    it('reports no change when the tag is untouched', () => {
        expect(getChangedTagLevels('Sales:South America', 'Sales:South America')).toEqual([]);
    });

    it('reports only the level that changed', () => {
        expect(getChangedTagLevels('Sales:South America:Project 6', 'Marketing:South America:Project 6')).toEqual([0]);
        expect(getChangedTagLevels('Sales:South America:Project 6', 'Sales:Europe:Project 6')).toEqual([1]);
    });

    it('reports every level that changed', () => {
        expect(getChangedTagLevels('Sales:South America', 'Marketing:Europe')).toEqual([0, 1]);
    });

    it('reports a level added to a shorter tag', () => {
        expect(getChangedTagLevels('Sales', 'Sales:South America')).toEqual([1]);
    });

    it('reports a level removed from a longer tag', () => {
        expect(getChangedTagLevels('Sales:South America', 'Sales')).toEqual([1]);
    });

    it('reports the whole tag when it is cleared', () => {
        expect(getChangedTagLevels('Sales:South America', '')).toEqual([0, 1]);
    });

    it('reports a single-level tag being set', () => {
        expect(getChangedTagLevels('', 'Sales')).toEqual([0]);
    });
});

describe('getMerchantRuleDraftFromTransaction', () => {
    it('returns nothing when there is no expense', () => {
        expect(getMerchantRuleDraftFromTransaction(undefined, [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY], undefined)).toBeUndefined();
    });

    it('returns nothing when the expense has no merchant to match on', () => {
        const transaction = buildTransaction({merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT});
        expect(getMerchantRuleDraftFromTransaction(transaction, [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY], undefined)).toBeUndefined();
    });

    it('seeds the merchant the rule matches on', () => {
        const draft = getMerchantRuleDraftFromTransaction(buildTransaction(), [], undefined);
        expect(draft?.merchantToMatch).toBe('Starbucks');
    });

    it('seeds the category that was edited', () => {
        const transaction = buildTransaction({category: 'Benefits'});
        const draft = getMerchantRuleDraftFromTransaction(transaction, [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY], undefined);
        expect(draft?.category).toBe('Benefits');
    });

    it('leaves out a field that was cleared, so the rule would change nothing', () => {
        const transaction = buildTransaction({category: ''});
        const draft = getMerchantRuleDraftFromTransaction(transaction, [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY], undefined);
        expect(draft).not.toHaveProperty('category');
    });

    it('carries the whole tag when no levels were recorded', () => {
        const transaction = buildTransaction({tag: 'Sales:South America'});
        const draft = getMerchantRuleDraftFromTransaction(transaction, [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAG], undefined);
        expect(draft?.tag).toBe('Sales:South America');
    });

    it('blanks the levels that were not edited', () => {
        const transaction = buildTransaction({tag: 'Sales:South America:Project 6'});
        const draft = getMerchantRuleDraftFromTransaction(transaction, [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAG], undefined, buildEditedTagLevels([1]));
        expect(draft?.tag).toBe(':South America');
    });

    it('keeps the first level alone when only it was edited', () => {
        const transaction = buildTransaction({tag: 'Sales:South America'});
        const draft = getMerchantRuleDraftFromTransaction(transaction, [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAG], undefined, buildEditedTagLevels([0]));
        expect(draft?.tag).toBe('Sales');
    });

    it('leaves out the tag when every edited level is empty', () => {
        const transaction = buildTransaction({tag: ''});
        const draft = getMerchantRuleDraftFromTransaction(transaction, [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAG], undefined, buildEditedTagLevels([0]));
        expect(draft).not.toHaveProperty('tag');
    });

    it('seeds a tax rate the workspace still holds', () => {
        const transaction = buildTransaction({taxCode: 'id_TAX_EXEMPT'});
        const draft = getMerchantRuleDraftFromTransaction(transaction, [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAX], buildPolicyWithTax('id_TAX_EXEMPT'));
        expect(draft?.tax).toBe('id_TAX_EXEMPT');
    });

    it('leaves out a tax rate the workspace no longer holds', () => {
        const transaction = buildTransaction({taxCode: 'id_GONE'});
        const draft = getMerchantRuleDraftFromTransaction(transaction, [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAX], buildPolicyWithTax('id_TAX_EXEMPT'));
        expect(draft).not.toHaveProperty('tax');
    });

    it('seeds an unset reimbursable as reimbursable, matching what the expense shows', () => {
        const draft = getMerchantRuleDraftFromTransaction(buildTransaction(), [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.REIMBURSABLE], undefined);
        expect(draft?.reimbursable).toBe(true);
    });

    it('seeds reimbursable turned off', () => {
        const transaction = buildTransaction({reimbursable: false});
        const draft = getMerchantRuleDraftFromTransaction(transaction, [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.REIMBURSABLE], undefined);
        expect(draft?.reimbursable).toBe(false);
    });

    it('carries every edited field together, so one rule holds them all', () => {
        const transaction = buildTransaction({category: 'Benefits', tag: 'Sales', billable: true});
        const draft = getMerchantRuleDraftFromTransaction(
            transaction,
            [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY, CONST.MERCHANT_RULE_SUGGESTION_FIELDS.TAG, CONST.MERCHANT_RULE_SUGGESTION_FIELDS.BILLABLE],
            undefined,
        );
        expect(draft?.category).toBe('Benefits');
        expect(draft?.tag).toBe('Sales');
        expect(draft?.billable).toBe(true);
    });
});

describe('getExpenseRuleDraftFromTransaction', () => {
    it('returns nothing when the expense has no merchant to match on', () => {
        // Given an expense whose merchant is missing
        const transaction = buildTransaction({merchant: '', modifiedMerchant: ''});

        // When the personal rule draft is built from it
        const draft = getExpenseRuleDraftFromTransaction(transaction, [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY], undefined);

        // Then there is no draft, because a personal rule also needs a merchant to match on
        expect(draft).toBeUndefined();
    });

    it('seeds the merchant and the edited category', () => {
        // Given an expense from Starbucks whose category was edited to Meals
        const transaction = buildTransaction({category: 'Meals'});

        // When the personal rule draft is built from the category edit
        const draft = getExpenseRuleDraftFromTransaction(transaction, [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY], undefined);

        // Then the rule matches Starbucks and sets the category to Meals, and nothing else
        expect(draft).toEqual({merchantToMatch: 'Starbucks', category: 'Meals'});
    });

    it('stores billable and reimbursable as the strings the personal rule form expects', () => {
        // Given an expense marked billable and non-reimbursable
        const transaction = buildTransaction({billable: true, reimbursable: false});

        // When the personal rule draft is built from both edits
        const draft = getExpenseRuleDraftFromTransaction(transaction, [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.BILLABLE, CONST.MERCHANT_RULE_SUGGESTION_FIELDS.REIMBURSABLE], undefined);

        // Then both are strings, since the personal form reads 'true' and 'false' rather than booleans
        expect(draft?.billable).toBe('true');
        expect(draft?.reimbursable).toBe('false');
    });

    it('leaves billable and reimbursable unset when they were not edited', () => {
        // Given an expense whose only edit was the category
        const transaction = buildTransaction({category: 'Meals', billable: true});

        // When the personal rule draft is built from that edit
        const draft = getExpenseRuleDraftFromTransaction(transaction, [CONST.MERCHANT_RULE_SUGGESTION_FIELDS.CATEGORY], undefined);

        // Then the unedited toggles keep the form's "Don't change" default
        expect(draft).not.toHaveProperty('billable');
        expect(draft).not.toHaveProperty('reimbursable');
    });
});
