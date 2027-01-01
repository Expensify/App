/* eslint-disable hosted/naming-convention -- Onyx keys like 'GL Code' and email-keyed employee lists are not camelCase. */
import type {Part} from '@libs/actions/Policy/CopyPolicySettings';
import {buildCopyPolicySettingsCategories, buildCopyPolicySettingsTagLists} from '@libs/buildCopyPolicySettingsSource';
import {getCollectTarget, getControlOnlyCopyReasons} from '@libs/CopyPolicySettingsControlRules';
import type {ControlRuleSource} from '@libs/CopyPolicySettingsControlRules';
import {getCollectTargetsToUpgrade, getControlOnlyLabelKeys} from '@libs/CopyPolicySettingsUtils';

import CONST from '@src/CONST';
import type {Policy, PolicyCategories, PolicyTagLists} from '@src/types/onyx';

import createRandomPolicy from '../utils/collections/policies';

const usdTarget = {policyID: 'usd-target', currency: CONST.CURRENCY.USD, ownerEmail: 'target-owner@test.com'};
const gbpTarget = {policyID: 'gbp-target', currency: CONST.CURRENCY.GBP, ownerEmail: 'target-owner@test.com'};

const ALL_PARTS: Part[] = [
    CONST.POLICY.POLICY_FEATURE.MEMBERS,
    CONST.POLICY.POLICY_FEATURE.WORKFLOWS,
    CONST.POLICY.POLICY_FEATURE.RULES,
    CONST.POLICY.POLICY_FEATURE.CATEGORIES,
    CONST.POLICY.POLICY_FEATURE.TAGS,
    CONST.POLICY.POLICY_FEATURE.TAXES,
    'reports',
    CONST.POLICY.POLICY_FEATURE.ACCOUNTING,
];

function makeSource(policy: Record<string, unknown> = {}, categories?: PolicyCategories, tagLists?: PolicyTagLists): ControlRuleSource {
    return {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- partial test fixture
        policy: {id: '1', name: 'Source', type: CONST.POLICY.TYPE.CORPORATE, ...policy} as unknown as Policy,
        categories,
        tagLists,
        collectTargets: [usdTarget],
    };
}

function getReasons(source: ControlRuleSource, parts: Part[] = ALL_PARTS): string[] {
    return getControlOnlyCopyReasons(source, parts).map(({reason}) => reason);
}

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- partial test fixture
const category = (fields: Record<string, unknown>) => ({Plain: {name: 'Plain', enabled: true, ...fields}}) as unknown as PolicyCategories;

const tagList = (tags: Array<Record<string, unknown>>, name = 'Tag') => ({
    name,
    required: false,
    orderWeight: 0,
    tags: Object.fromEntries(tags.map((tag, index) => [`t${index}`, {name: `t${index}`, enabled: true, ...tag}])),
});

const projectField = {expensify_field_id_PROJECT: {fieldID: 'field_id_PROJECT', target: CONST.REPORT_FIELD_TARGETS.EXPENSE, deletable: true}};

describe('getControlOnlyCopyReasons', () => {
    it('returns nothing for a Control workspace that keeps the upgrade defaults', () => {
        // Given a Control source that only holds the values the Control upgrade writes on its own, which a Collect workspace also has
        const source = makeSource(
            {
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                autoApproval: {limit: 0, auditRate: 0.05},
                employeeList: {'a@test.com': {role: CONST.POLICY.ROLE.ADMIN}, 'b@test.com': {role: CONST.POLICY.ROLE.USER}},
                taxRates: {taxes: {ID_TAX_RATE_1: {name: 'Rate', value: '5%', code: 'ID_TAX_RATE_1'}}},
                fieldList: {[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID, deletable: true}},
            },
            category({'GL Code': '', maxExpenseAmount: CONST.DISABLED_MAX_EXPENSE_VALUE, maxAmountNoReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE, areCommentsRequired: false}),
            {Tag: tagList([{'GL Code': ''}])},
        );

        // When the Control-only reasons are collected for every part
        const reasons = getReasons(source);

        // Then none are reported, so copying a workspace nobody customized never asks for an upgrade
        expect(reasons).toEqual([]);
    });

    it('returns nothing when the source is missing', () => {
        // Given no source policy, as while the workspace is still loading
        // When the Control-only reasons are collected
        // Then none are reported, so the gate does not block on data that has not arrived
        expect(getControlOnlyCopyReasons(undefined, ALL_PARTS)).toEqual([]);
    });

    it.each<[string, ControlRuleSource]>([
        ['members.customRoles', makeSource({employeeList: {'a@test.com': {role: CONST.POLICY.ROLE.AUDITOR}}})],
        ['members.customRoles', makeSource({employeeList: {'a@test.com': {role: CONST.POLICY.ROLE.INTEGRATION_ADMIN}}})],
        ['workflows.advancedApproval', makeSource({approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED})],
        ['workflows.advancedApproval', makeSource({approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL})],
        ['workflows.autoApproval', makeSource({autoApproval: {limit: 10000}})],
        ['workflows.autoPay', makeSource({areWorkflowsEnabled: true, autoReimbursement: {limit: 10000}, achAccount: {bankAccountID: 1}})],
        [
            'workflows.autoPay',
            {
                ...makeSource({outputCurrency: CONST.CURRENCY.GBP, areWorkflowsEnabled: true, autoReimbursement: {limit: 10000}, achAccount: {bankAccountID: 1}}),
                collectTargets: [usdTarget, gbpTarget],
            },
        ],
        ['categories.codes', makeSource({}, category({'GL Code': '6000'}))],
        ['categories.codes', makeSource({}, category({'Payroll Code': 'P1'}))],
        ['categories.codes', makeSource({connections: {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {realmId: '1'}}}}, category({'Payroll Code': 'P1'}))],
        ['categories.limitsAndRequirements', makeSource({}, category({maxExpenseAmount: 5000}))],
        ['categories.limitsAndRequirements', makeSource({}, category({maxAmountNoReceipt: 0}))],
        ['categories.limitsAndRequirements', makeSource({}, category({maxAmountNoItemizedReceipt: 0}))],
        ['categories.limitsAndRequirements', makeSource({}, category({areCommentsRequired: true}))],
        ['categories.limitsAndRequirements', makeSource({}, category({areAttendeesRequired: true}))],
        ['categories.limitsAndRequirements', makeSource({}, category({commentHint: 'Add a note'}))],
        ['tags.glCodes', makeSource({}, undefined, {Tag: tagList([{'GL Code': '7000'}])})],
        ['tags.multiLevel', makeSource({}, undefined, {Dept: tagList([{}], 'Dept'), Project: tagList([{}], 'Project')})],
        [
            'tags.multiLevel',
            makeSource({connections: {[CONST.POLICY.CONNECTIONS.NAME.EXACT_ONLINE]: {config: {credentialOwnerID: ''}}}}, undefined, {
                Dept: tagList([{}], 'Dept'),
                Project: tagList([{}], 'Project'),
            }),
        ],
        ['taxes.customCodes', makeSource({tax: {trackingEnabled: true}, taxRates: {taxes: {NEW: {name: 'Rate', value: '5%', code: 'NEW', previousTaxCodes: ['OLD']}}}})],
        ['accounting.controlConnection', makeSource({connections: {[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {accountID: '123'}}})],
        [
            'accounting.controlConnection',
            makeSource({connections: {[CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: {config: {[CONST.BUSINESS_CENTRAL_CONFIG.COMPANY_ID]: 'company-1', credentials: {}}}}}),
        ],
        ['accounting.controlConnection', makeSource({connections: {[CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: {config: {credentials: {companyID: 'org-1'}}}}})],
        ['accounting.controlConnection', makeSource({connections: {[CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {config: {[CONST.CAMPFIRE_CONFIG.SUBSIDIARY_ID]: 'sub-1'}}}})],
        ['accounting.controlConnection', makeSource({connections: {[CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]: {config: {[CONST.DUALENTRY_CONFIG.SUBSIDIARY_ID]: 'sub-1'}}}})],
        ['accounting.controlConnection', makeSource({connections: {[CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {data: {company: {id: 'company-1'}}}}})],
        [
            'accounting.controlConnection',
            makeSource({
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                        config: {realmId: 'realm-1', credentials: {scope: `com.intuit.quickbooks.accounting ${CONST.POLICY.CONNECTIONS.INTUIT_ENTERPRISE_SUITE_SCOPE}`}},
                    },
                },
            }),
        ],
        [
            'accounting.controlConnection',
            makeSource({
                connections: {[CONST.POLICY.CONNECTIONS.NAME.RILLET]: {config: {[CONST.RILLET_CONFIG.SUBSIDIARY_ID]: 'sub-1', isConfigured: true, credentials: {companyID: 'org-1'}}}},
            }),
        ],
        ['reports.customFields', makeSource({areReportFieldsEnabled: true, fieldList: projectField})],
        ['reports.customFields', makeSource({areReportFieldsEnabled: undefined, fieldList: projectField})],
        ['reports.lockedTitle', makeSource({fieldList: {[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID, deletable: false}}})],
        [
            'reports.lockedTitle',
            makeSource({areReportFieldsEnabled: false, fieldList: {[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID, deletable: false}}}),
        ],
    ])('returns %s when the source uses it', (reason, source) => {
        // Given a Control source that holds a value Collect has no way to set
        // When the Control-only reasons are collected for every part
        const reasons = getReasons(source);

        // Then the matching reason is reported, because copying that value to a Collect workspace needs an upgrade
        expect(reasons).toContain(reason);
    });

    it.each<[string, ControlRuleSource]>([
        ['an audit rate without an auto-approval limit', makeSource({autoApproval: {limit: 0, auditRate: 0.5}})],
        ['an older enabled flag without a limit, which the copy does not carry', makeSource({autoApproval: {auditRate: 0.5}, isAutoApprovalEnabled: true})],
        ['a custom role held only by the Collect target owner', makeSource({employeeList: {'Target-Owner@test.com': {role: CONST.POLICY.ROLE.AUDITOR}}})],
        ['auto-pay with a limit but no bank account', makeSource({autoReimbursement: {limit: 10000}})],
        [
            'auto-pay after the bank account was disconnected, which keeps only the reimburser',
            makeSource({areWorkflowsEnabled: true, autoReimbursement: {limit: 10000}, achAccount: {reimburser: 'reimburser@test.com'}}),
        ],
        ['advanced approval on a Submit workspace', makeSource({type: CONST.POLICY.TYPE.SUBMIT, approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED})],
        ['a connection with no company ID', makeSource({connections: {[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {}}})],
        [
            'several tag levels synced by Exact Online once a grant is linked',
            makeSource({connections: {[CONST.POLICY.CONNECTIONS.NAME.EXACT_ONLINE]: {config: {credentialOwnerID: '1'}}}}, undefined, {A: tagList([{}], 'A'), B: tagList([{}], 'B')}),
        ],
        ['a Collect-friendly connection', makeSource({connections: {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {realmId: '1'}}}})],
        [
            'several tag levels synced by an accounting connection',
            makeSource({connections: {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {realmId: '1'}}}}, undefined, {A: tagList([{}], 'A'), B: tagList([{}], 'B')}),
        ],
        ['GL codes an integration imported on categories', makeSource({connections: {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {realmId: '1'}}}}, category({'GL Code': '6000'}))],
        [
            'GL codes an integration imported on tags',
            makeSource({connections: {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {realmId: '1'}}}}, undefined, {Tag: tagList([{'GL Code': '7000'}])}),
        ],
        ['an imported tax code that maps to itself', makeSource({tax: {trackingEnabled: true}, taxRates: {taxes: {A: {name: 'Rate', value: '5%', code: 'A', previousTaxCodes: ['A']}}}})],
        [
            'leftovers of a downgrade on a Collect source',
            makeSource({type: CONST.POLICY.TYPE.TEAM, approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL}, category({areAttendeesRequired: true})),
        ],
        ['auto-approval while approvals are optional', makeSource({approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL, autoApproval: {limit: 10000}})],
        ['auto-pay while workflows are off', makeSource({areWorkflowsEnabled: false, autoReimbursement: {limit: 10000}, achAccount: {bankAccountID: 1}})],
        ['category GL codes while categories are off', makeSource({areCategoriesEnabled: false}, category({'GL Code': '6000'}))],
        ['category limits while rules are off', makeSource({areRulesEnabled: false}, category({maxExpenseAmount: 5000}))],
        ['required attendees while attendee tracking is off', makeSource({isAttendeeTrackingEnabled: false}, category({areAttendeesRequired: true}))],
        ['tag GL codes while tags are off', makeSource({areTagsEnabled: false}, undefined, {Tag: tagList([{'GL Code': '7000'}])})],
        [
            'renamed tax codes while tax tracking is off',
            makeSource({tax: {trackingEnabled: false}, taxRates: {taxes: {NEW: {name: 'Rate', value: '5%', code: 'NEW', previousTaxCodes: ['OLD']}}}}),
        ],
        ['a tax with no rename history', makeSource({taxRates: {taxes: {A: {name: 'Rate', value: '5%', code: 'A', previousTaxCodes: []}}}})],
        ['report fields while they are off', makeSource({areReportFieldsEnabled: false, fieldList: projectField})],
        [
            'a custom role holder removed while offline',
            makeSource({
                employeeList: {
                    'a@test.com': {role: CONST.POLICY.ROLE.USER},
                    'b@test.com': {role: CONST.POLICY.ROLE.AUDITOR, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                },
            }),
        ],
        ['report fields deleted while offline', makeSource({fieldList: {P: {...projectField.expensify_field_id_PROJECT, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}})],
        ['invoice fields, which the reports part leaves out', makeSource({fieldList: {I: {fieldID: 'field_id_I', target: CONST.REPORT_FIELD_TARGETS.INVOICE, deletable: true}}})],
    ])('ignores %s', (_description, source) => {
        // Given a source whose value is a default, is switched off, or never reaches a Collect target
        // When the Control-only reasons are collected for every part
        const reasons = getReasons(source);

        // Then nothing is reported, so the user is not asked to upgrade for a setting that would do nothing on Collect
        expect(reasons).toEqual([]);
    });

    it('ignores deleted categories and tags', () => {
        // Given a category and a tag with a GL code that were deleted while offline
        const source = makeSource({}, category({'GL Code': '6000', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}), {
            Tag: tagList([{'GL Code': '7000', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}]),
        });

        // When the Control-only reasons are collected
        const reasons = getReasons(source);

        // Then nothing is reported, because the copy leaves deleted items out
        expect(reasons).toEqual([]);
    });

    it('only reports the selected parts', () => {
        // Given a source that uses Control-only settings in two different parts
        const source = makeSource({approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED}, category({'GL Code': '6000'}));

        // When only some parts are selected
        const categoriesOnly = getReasons(source, [CONST.POLICY.POLICY_FEATURE.CATEGORIES]);
        const unrelatedParts = getReasons(source, [CONST.POLICY.POLICY_FEATURE.OVERVIEW, 'currency']);

        // Then only the selected parts report, so an unrelated setting cannot block the copy
        expect(categoriesOnly).toEqual(['categories.codes']);
        expect(unrelatedParts).toEqual([]);
    });
});

describe('source data the copy sends', () => {
    it('ignores a category limit that was removed while offline', () => {
        // Given a category whose limit was cleared offline, so the old value stays with a queued field deletion
        const categories = category({maxExpenseAmount: 5000, pendingFields: {maxExpenseAmount: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}});

        // When the reasons are collected from the categories the copy sends
        const reasons = getReasons(makeSource({}, buildCopyPolicySettingsCategories(categories)), [CONST.POLICY.POLICY_FEATURE.CATEGORIES]);

        // Then nothing is reported, because the copy does not send the removed limit and an offline upgrade step would block the queued copy
        expect(reasons).toEqual([]);
    });

    it('ignores a tag GL code that was removed while offline', () => {
        // Given a tag whose GL code was cleared offline, so the old value stays with a queued field deletion
        const tagLists = {Tag: tagList([{'GL Code': '7000', pendingFields: {'GL Code': CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}])};

        // When the reasons are collected from the tag lists the copy sends
        const reasons = getReasons(makeSource({}, undefined, buildCopyPolicySettingsTagLists(tagLists)), [CONST.POLICY.POLICY_FEATURE.TAGS]);

        // Then nothing is reported, for the same reason as for categories
        expect(reasons).toEqual([]);
    });
});

describe('auto-pay', () => {
    const autoPaySource = {outputCurrency: CONST.CURRENCY.USD, areWorkflowsEnabled: true, autoReimbursement: {limit: 10000}, achAccount: {bankAccountID: 1}};

    it('is not reported when every Collect target is in another currency, because the copy skips it', () => {
        // Given a USD source with auto-pay and a GBP Collect target
        // When the reasons are collected
        const reasons = getReasons({...makeSource(autoPaySource), collectTargets: [gbpTarget]});

        // Then auto-pay is not reported, because the copy skips it for a different currency
        expect(reasons).toEqual([]);
    });

    it('is reported for a target in another currency when the currency is copied first', () => {
        // Given a GBP Collect target that receives the source currency in the same copy
        const gbpPolicy = {...createRandomPolicy(2), type: CONST.POLICY.TYPE.TEAM, outputCurrency: CONST.CURRENCY.GBP, owner: 'target-owner@test.com'};
        const target = getCollectTarget(gbpPolicy, CONST.CURRENCY.USD, true);

        // When the reasons are collected
        const reasons = getReasons({...makeSource(autoPaySource), collectTargets: [target]});

        // Then auto-pay is reported, because the target ends up in the source currency before the workflows are copied
        expect(reasons).toContain('workflows.autoPay');
    });

    it('is not reported when a linked withdrawal account keeps the target currency', () => {
        const linkedPolicy = {
            ...createRandomPolicy(3),
            type: CONST.POLICY.TYPE.TEAM,
            outputCurrency: CONST.CURRENCY.GBP,
            achAccount: {bankAccountID: 5, accountNumber: '', routingNumber: '', addressName: '', bankName: '', reimburser: ''},
        };
        // Given a target with a linked withdrawal account, which blocks the currency change
        const target = getCollectTarget(linkedPolicy, CONST.CURRENCY.USD, true);

        // When the reasons are collected
        const reasons = getReasons({...makeSource(autoPaySource), collectTargets: [target]});

        // Then auto-pay is not reported, because the target keeps its own currency
        expect(reasons).toEqual([]);
    });

    it.each([
        ['routing and account numbers', {achAccount: {bankAccountID: 0, accountNumber: '1234', routingNumber: '5678', addressName: '', bankName: '', reimburser: ''}}],
        ['an Australian withdrawal account', {reimbursement: {countries: {[CONST.COUNTRY.AU]: {bankAccountID: 7}}}}],
    ])('keeps the target currency and needs no upgrade when it is linked through %s', (_description, linkedAccount) => {
        // Given a GBP Collect target with a linked withdrawal account, copied with the currency and workflows from a USD auto-pay source
        const linkedPolicy = {...createRandomPolicy(8), type: CONST.POLICY.TYPE.TEAM, outputCurrency: CONST.CURRENCY.GBP, owner: 'target-owner@test.com', ...linkedAccount};
        const target = getCollectTarget(linkedPolicy, CONST.CURRENCY.USD, true);

        // When the reasons are collected and the targets to upgrade are chosen
        const reasons = getControlOnlyCopyReasons({...makeSource(autoPaySource), collectTargets: [target]}, ['currency', CONST.POLICY.POLICY_FEATURE.WORKFLOWS]);
        const targets = getCollectTargetsToUpgrade([linkedPolicy], ['currency', CONST.POLICY.POLICY_FEATURE.WORKFLOWS], undefined, reasons);

        // Then the target keeps its currency, so auto-pay is not copied and nothing is upgraded
        expect(target.currency).toBe(CONST.CURRENCY.GBP);
        expect(reasons).toEqual([]);
        expect(targets).toEqual([]);
    });

    it('is reported when a Collect target shares the source currency', () => {
        // Given Collect targets in the source currency and in another one
        // When the reasons are collected
        const reasons = getReasons({...makeSource(autoPaySource), collectTargets: [gbpTarget, usdTarget]});

        // Then auto-pay is reported, because one target receives it
        expect(reasons).toContain('workflows.autoPay');
    });

    it('upgrades only the Collect target in the source currency', () => {
        // Given a USD auto-pay source copied to a USD and a GBP Collect target, without copying the currency
        const usdPolicy = {...createRandomPolicy(6, CONST.POLICY.TYPE.TEAM), outputCurrency: CONST.CURRENCY.USD, owner: 'target-owner@test.com'};
        const gbpPolicy = {...createRandomPolicy(7, CONST.POLICY.TYPE.TEAM), outputCurrency: CONST.CURRENCY.GBP, owner: 'target-owner@test.com'};
        const source = {...makeSource(autoPaySource), collectTargets: [getCollectTarget(gbpPolicy, CONST.CURRENCY.USD, false), getCollectTarget(usdPolicy, CONST.CURRENCY.USD, false)]};

        // When the reasons are collected and the targets to upgrade are chosen
        const reasons = getControlOnlyCopyReasons(source, [CONST.POLICY.POLICY_FEATURE.WORKFLOWS]);
        const targets = getCollectTargetsToUpgrade([gbpPolicy, usdPolicy], [CONST.POLICY.POLICY_FEATURE.WORKFLOWS], undefined, reasons);

        // Then only the USD target, which receives auto-pay, is upgraded
        expect(reasons.map(({policyIDs}) => policyIDs)).toEqual([[usdPolicy.id]]);
        expect(targets).toEqual([usdPolicy]);
    });
});

describe('Control-only reasons in the upgrade gate', () => {
    const collectTarget = createRandomPolicy(2, CONST.POLICY.TYPE.TEAM);
    const controlTarget = createRandomPolicy(3, CONST.POLICY.TYPE.CORPORATE);

    it('upgrades Collect targets for a part the source uses a Control-only setting in', () => {
        // Given a source with a category GL code and one Collect and one Control target
        const source = {...makeSource({}, category({'GL Code': '6000'})), collectTargets: [getCollectTarget(collectTarget, CONST.CURRENCY.USD, false)]};
        const reasons = getControlOnlyCopyReasons(source, [CONST.POLICY.POLICY_FEATURE.CATEGORIES]);

        // When the targets to upgrade are chosen
        const targets = getCollectTargetsToUpgrade([collectTarget, controlTarget], [CONST.POLICY.POLICY_FEATURE.CATEGORIES], undefined, reasons);

        // Then only the Collect target needs the upgrade
        expect(targets).toEqual([collectTarget]);
    });

    it('upgrades only the Collect targets a custom role reaches', () => {
        // Given a custom role held by the owner of Collect target A, who keeps Admin there, and copied to targets A and B
        const targetA = {...createRandomPolicy(4, CONST.POLICY.TYPE.TEAM), owner: 'a-owner@test.com'};
        const targetB = {...createRandomPolicy(5, CONST.POLICY.TYPE.TEAM), owner: 'b-owner@test.com'};
        const source = {
            ...makeSource({employeeList: {'a-owner@test.com': {role: CONST.POLICY.ROLE.AUDITOR}}}),
            collectTargets: [getCollectTarget(targetA, CONST.CURRENCY.USD, false), getCollectTarget(targetB, CONST.CURRENCY.USD, false)],
        };

        // When the reasons are collected and the targets to upgrade are chosen
        const reasons = getControlOnlyCopyReasons(source, [CONST.POLICY.POLICY_FEATURE.MEMBERS]);
        const targets = getCollectTargetsToUpgrade([targetA, targetB], [CONST.POLICY.POLICY_FEATURE.MEMBERS], undefined, reasons);

        // Then only target B is upgraded, so target A is not moved onto a paid plan it does not need
        expect(reasons.map(({policyIDs}) => policyIDs)).toEqual([[targetB.id]]);
        expect(targets).toEqual([targetB]);
    });

    it('does not upgrade when the source only has default settings', () => {
        // Given a source whose categories hold no Control-only values
        const reasons = getControlOnlyCopyReasons(makeSource({}, category({})), [CONST.POLICY.POLICY_FEATURE.CATEGORIES]);

        // When the targets to upgrade are chosen
        const targets = getCollectTargetsToUpgrade([collectTarget], [CONST.POLICY.POLICY_FEATURE.CATEGORIES], undefined, reasons);

        // Then no target needs the upgrade
        expect(targets).toEqual([]);
    });
});

describe('getControlOnlyLabelKeys', () => {
    const collectTarget = createRandomPolicy(2, CONST.POLICY.TYPE.TEAM);

    it('names the setting, not the part, when only a setting inside the part needs Control', () => {
        // Given a source with an Auditor member, selecting the members part
        const reasons = getControlOnlyCopyReasons(makeSource({employeeList: {'a@test.com': {role: CONST.POLICY.ROLE.AUDITOR}}}), [CONST.POLICY.POLICY_FEATURE.MEMBERS]);

        // When the upgrade labels are built
        const labelKeys = getControlOnlyLabelKeys([collectTarget], [CONST.POLICY.POLICY_FEATURE.MEMBERS], undefined, reasons);

        // Then the label names custom roles, because members themselves copy to Collect
        expect(labelKeys).toEqual(['workspace.copyPolicySettings.upgrade.controlOnlySettings.customRoles']);
    });

    it('lists each setting the selected parts use', () => {
        // Given a source that uses auto-approval and category GL codes
        const source = makeSource({autoApproval: {limit: 10000}}, category({'GL Code': '6000'}));
        const reasons = getControlOnlyCopyReasons(source, [CONST.POLICY.POLICY_FEATURE.WORKFLOWS, CONST.POLICY.POLICY_FEATURE.CATEGORIES]);

        // When the upgrade labels are built for both parts
        const labelKeys = getControlOnlyLabelKeys([collectTarget], [CONST.POLICY.POLICY_FEATURE.WORKFLOWS, CONST.POLICY.POLICY_FEATURE.CATEGORIES], undefined, reasons);

        // Then each setting is named once
        expect(labelKeys).toEqual(['workspace.copyPolicySettings.upgrade.controlOnlySettings.autoApproval', 'workspace.copyPolicySettings.upgrade.controlOnlySettings.categoryCodes']);
    });

    it('names the part when the part needs Control on its own', () => {
        // Given a Control source selecting the rules part, which Collect cannot hold at all
        const reasons = getControlOnlyCopyReasons(makeSource({autoApproval: {limit: 10000}}), [CONST.POLICY.POLICY_FEATURE.RULES]);

        // When the upgrade labels are built
        const labelKeys = getControlOnlyLabelKeys([collectTarget], [CONST.POLICY.POLICY_FEATURE.RULES], undefined, reasons);

        // Then the part name is shown, because no single setting inside it explains the upgrade
        expect(labelKeys).toEqual(['workspace.common.rules']);
    });

    it('returns nothing when no target is Collect', () => {
        // Given a source with a GL code and only a Control target
        const reasons = getControlOnlyCopyReasons(makeSource({}, category({'GL Code': '6000'})), [CONST.POLICY.POLICY_FEATURE.CATEGORIES]);

        // When the upgrade labels are built
        const labelKeys = getControlOnlyLabelKeys([createRandomPolicy(3, CONST.POLICY.TYPE.CORPORATE)], [CONST.POLICY.POLICY_FEATURE.CATEGORIES], undefined, reasons);

        // Then there are no labels, because a Control target can hold every setting
        expect(labelKeys).toEqual([]);
    });
});
