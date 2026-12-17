/* eslint-disable @typescript-eslint/naming-convention -- Onyx keys like 'GL Code' and email-keyed employee lists are not camelCase. */
import type {Part} from '@libs/actions/Policy/CopyPolicySettings';
import {getControlOnlyCopyReasons} from '@libs/CopyPolicySettingsControlRules';
import type {ControlRuleSource} from '@libs/CopyPolicySettingsControlRules';
import {getCollectTargetsToUpgrade, getControlOnlyLabelKeys} from '@libs/CopyPolicySettingsUtils';

import CONST from '@src/CONST';
import type {Policy, PolicyCategories, PolicyTagLists} from '@src/types/onyx';

import createRandomPolicy from '../utils/collections/policies';

const ALL_PARTS: Part[] = ['members', 'workflows', 'rules', 'categories', 'tags', 'taxes', 'accounting'];

function makeSource(policy: Record<string, unknown> = {}, categories?: PolicyCategories, tagLists?: PolicyTagLists): ControlRuleSource {
    return {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- partial test fixture
        policy: {id: '1', name: 'Source', type: CONST.POLICY.TYPE.CORPORATE, ...policy} as unknown as Policy,
        categories,
        tagLists,
        collectTargetCurrencies: [CONST.CURRENCY.USD],
        isCurrencyCopied: false,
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

describe('getControlOnlyCopyReasons', () => {
    it('returns nothing for a Control workspace that keeps the upgrade defaults', () => {
        const source = makeSource(
            {
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                autoApproval: {limit: 0, auditRate: 0.05},
                employeeList: {'a@test.com': {role: CONST.POLICY.ROLE.ADMIN}, 'b@test.com': {role: CONST.POLICY.ROLE.USER}},
                taxRates: {taxes: {ID_TAX_RATE_1: {name: 'Rate', value: '5%', code: 'ID_TAX_RATE_1'}}},
            },
            category({'GL Code': '', maxExpenseAmount: CONST.DISABLED_MAX_EXPENSE_VALUE, maxAmountNoReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE, areCommentsRequired: false}),
            {Tag: tagList([{'GL Code': ''}])},
        );

        expect(getReasons(source)).toEqual([]);
    });

    it('returns nothing when the source is missing', () => {
        expect(getControlOnlyCopyReasons(undefined, ALL_PARTS)).toEqual([]);
    });

    it.each([
        ['members.customRoles', makeSource({employeeList: {'a@test.com': {role: CONST.POLICY.ROLE.AUDITOR}}})],
        ['members.customRoles', makeSource({employeeList: {'a@test.com': {role: 'integrationAdmin'}}})],
        ['workflows.advancedApproval', makeSource({approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED})],
        ['workflows.advancedApproval', makeSource({approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL})],
        ['workflows.advancedApproval', makeSource({type: CONST.POLICY.TYPE.TEAM, approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL})],
        ['workflows.autoApproval', makeSource({autoApproval: {limit: 10000}})],
        ['workflows.autoApproval', makeSource({autoApproval: {auditRate: 0.5}, isAutoApprovalEnabled: true})],
        ['workflows.autoPay', makeSource({autoReimbursement: {limit: 10000}, achAccount: {bankAccountID: 1}})],
        ['workflows.autoPay', {...makeSource({outputCurrency: 'GBP', autoReimbursement: {limit: 10000}, achAccount: {bankAccountID: 1}}), collectTargetCurrencies: ['USD', 'GBP']}],
        ['rules.autoApproval', makeSource({autoApproval: {limit: 10000}})],
        ['categories.codes', makeSource({}, category({'GL Code': '6000'}))],
        ['categories.codes', makeSource({}, category({'Payroll Code': 'P1'}))],
        ['categories.limitsAndRequirements', makeSource({}, category({maxExpenseAmount: 5000}))],
        ['categories.limitsAndRequirements', makeSource({}, category({maxAmountNoReceipt: 0}))],
        ['categories.limitsAndRequirements', makeSource({}, category({areCommentsRequired: true}))],
        ['categories.limitsAndRequirements', makeSource({}, category({areAttendeesRequired: true}))],
        ['categories.limitsAndRequirements', makeSource({}, category({commentHint: 'Add a note'}))],
        ['tags.glCodes', makeSource({}, undefined, {Tag: tagList([{'GL Code': '7000'}])})],
        ['tags.multiLevel', makeSource({}, undefined, {Dept: tagList([{}], 'Dept'), Project: tagList([{}], 'Project')})],
        ['tags.multiLevel', makeSource({connections: {exactOnline: {config: {credentialOwnerID: ''}}}}, undefined, {Dept: tagList([{}], 'Dept'), Project: tagList([{}], 'Project')})],
        ['taxes.customCodes', makeSource({taxRates: {taxes: {NEW: {name: 'Rate', value: '5%', code: 'NEW', previousTaxCodes: ['OLD']}}}})],
        ['accounting.controlConnection', makeSource({connections: {netsuite: {accountID: '123'}}})],
    ])('returns %s when the source uses it', (reason, source) => {
        expect(getReasons(source)).toContain(reason);
    });

    it.each([
        ['an audit rate without an auto-approval limit', makeSource({autoApproval: {limit: 0, auditRate: 0.5}})],
        ['an audit rate with the legacy flag off', makeSource({autoApproval: {auditRate: 0.5}, isAutoApprovalEnabled: false})],
        ['auto-pay with a limit but no bank account', makeSource({autoReimbursement: {limit: 10000}})],
        ['advanced approval on a Submit workspace', makeSource({type: CONST.POLICY.TYPE.SUBMIT, approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED})],
        ['a connection with no company ID', makeSource({connections: {netsuite: {}}})],
        [
            'several tag levels synced by Exact Online once a grant is linked',
            makeSource({connections: {exactOnline: {config: {credentialOwnerID: '1'}}}}, undefined, {A: tagList([{}], 'A'), B: tagList([{}], 'B')}),
        ],
        ['a Collect-friendly connection', makeSource({connections: {quickbooksOnline: {config: {realmId: '1'}}}})],
        [
            'several tag levels synced by an accounting connection',
            makeSource({connections: {quickbooksOnline: {config: {realmId: '1'}}}}, undefined, {A: tagList([{}], 'A'), B: tagList([{}], 'B')}),
        ],
        ['an imported tax code that maps to itself', makeSource({taxRates: {taxes: {A: {name: 'Rate', value: '5%', code: 'A', previousTaxCodes: ['A']}}}})],
        ['a tax with no rename history', makeSource({taxRates: {taxes: {A: {name: 'Rate', value: '5%', code: 'A', previousTaxCodes: []}}}})],
    ])('ignores %s', (_description, source) => {
        expect(getReasons(source)).toEqual([]);
    });

    it('ignores deleted categories and tags', () => {
        const source = makeSource({}, category({'GL Code': '6000', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}), {
            Tag: tagList([{'GL Code': '7000', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}]),
        });

        expect(getReasons(source)).toEqual([]);
    });

    it('only reports the selected parts', () => {
        const source = makeSource({approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED}, category({'GL Code': '6000'}));

        expect(getReasons(source, ['categories'])).toEqual(['categories.codes']);
        expect(getReasons(source, ['overview', 'currency'])).toEqual([]);
    });

    it('reports category limits for the rules part, which copies them too', () => {
        expect(getReasons(makeSource({}, category({maxExpenseAmount: 5000})), ['rules'])).toEqual(['categories.limitsAndRequirements']);
    });
});

describe('auto-pay', () => {
    const autoPaySource = {outputCurrency: 'USD', autoReimbursement: {limit: 10000}, achAccount: {bankAccountID: 1}};

    it('is not reported when every Collect target is in another currency, because the copy skips it', () => {
        expect(getReasons({...makeSource(autoPaySource), collectTargetCurrencies: ['GBP']})).toEqual([]);
    });

    it('is reported for a target in another currency when the currency is copied first', () => {
        expect(getReasons({...makeSource(autoPaySource), collectTargetCurrencies: ['GBP'], isCurrencyCopied: true})).toContain('workflows.autoPay');
    });

    it('is reported when a Collect target shares the source currency', () => {
        expect(getReasons({...makeSource(autoPaySource), collectTargetCurrencies: ['GBP', 'USD']})).toContain('workflows.autoPay');
    });
});

describe('Control-only reasons in the upgrade gate', () => {
    const collectTarget = createRandomPolicy(2, CONST.POLICY.TYPE.TEAM);
    const controlTarget = createRandomPolicy(3, CONST.POLICY.TYPE.CORPORATE);

    it('upgrades Collect targets for a part the source uses a Control-only setting in', () => {
        const reasons = getControlOnlyCopyReasons(makeSource({}, category({'GL Code': '6000'})), ['categories']);

        expect(getCollectTargetsToUpgrade([collectTarget, controlTarget], ['categories'], undefined, reasons)).toEqual([collectTarget]);
    });

    it('does not upgrade when the source only has default settings', () => {
        const reasons = getControlOnlyCopyReasons(makeSource({}, category({})), ['categories']);

        expect(getCollectTargetsToUpgrade([collectTarget], ['categories'], undefined, reasons)).toEqual([]);
    });
});

describe('getControlOnlyLabelKeys', () => {
    const collectTarget = createRandomPolicy(2, CONST.POLICY.TYPE.TEAM);

    it('names the setting, not the part, when only a setting inside the part needs Control', () => {
        const reasons = getControlOnlyCopyReasons(makeSource({employeeList: {'a@test.com': {role: CONST.POLICY.ROLE.AUDITOR}}}), ['members']);

        expect(getControlOnlyLabelKeys([collectTarget], ['members'], undefined, reasons)).toEqual(['workspace.copyPolicySettings.upgrade.controlOnlySettings.customRoles']);
    });

    it('lists every setting once, even when two parts report the same one', () => {
        const source = makeSource({autoApproval: {limit: 10000}}, category({'GL Code': '6000'}));
        const reasons = getControlOnlyCopyReasons(source, ['workflows', 'categories']);

        expect(getControlOnlyLabelKeys([collectTarget], ['workflows', 'categories'], undefined, reasons)).toEqual([
            'workspace.copyPolicySettings.upgrade.controlOnlySettings.autoApproval',
            'workspace.copyPolicySettings.upgrade.controlOnlySettings.categoryCodes',
        ]);
    });

    it('names the part when the part needs Control on its own', () => {
        const reasons = getControlOnlyCopyReasons(makeSource({autoApproval: {limit: 10000}}), ['rules']);

        expect(getControlOnlyLabelKeys([collectTarget], ['rules'], undefined, reasons)).toEqual(['workspace.common.rules']);
    });

    it('returns nothing when no target is Collect', () => {
        const reasons = getControlOnlyCopyReasons(makeSource({}, category({'GL Code': '6000'})), ['categories']);

        expect(getControlOnlyLabelKeys([createRandomPolicy(3, CONST.POLICY.TYPE.CORPORATE)], ['categories'], undefined, reasons)).toEqual([]);
    });
});
