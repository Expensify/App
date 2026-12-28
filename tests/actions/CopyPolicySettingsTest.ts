import {write} from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getUpdatedTransactionTag} from '@libs/TagsOptionsListUtils';

import CONST from '@src/CONST';
import {buildCopyPolicySettingsData, copyPolicySettings} from '@src/libs/actions/Policy/CopyPolicySettings';
import type {Part} from '@src/libs/actions/Policy/CopyPolicySettings';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyCategories, PolicyTagLists} from '@src/types/onyx';
import type CopyPolicySettings from '@src/types/onyx/CopyPolicySettings';
import type {CustomUnit} from '@src/types/onyx/Policy';
import type {WorkspaceTravelSettings} from '@src/types/onyx/TravelSettings';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';

jest.mock('@libs/API', () => ({
    write: jest.fn(),
}));

const TAX_FIELD_ID = 'field_id_TAX';

const SOURCE_POLICY_ID = 'SOURCE000000000A';
const TARGET_POLICY_ID = 'TARGET000000000B';
const POLICY_KEY = `${ONYXKEYS.COLLECTION.POLICY}${TARGET_POLICY_ID}` as const;
const TARGET_CATEGORIES_KEY = `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${TARGET_POLICY_ID}` as const;
const SOURCE_CATEGORIES_KEY = `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${SOURCE_POLICY_ID}` as const;
const TARGET_TAGS_KEY = `${ONYXKEYS.COLLECTION.POLICY_TAGS}${TARGET_POLICY_ID}` as const;
const SOURCE_TAGS_KEY = `${ONYXKEYS.COLLECTION.POLICY_TAGS}${SOURCE_POLICY_ID}` as const;

function makeSourcePolicy(overrides: Partial<Policy> = {}): Policy {
    const base = createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE);
    return {
        ...base,
        id: SOURCE_POLICY_ID,
        outputCurrency: 'USD',
        address: {
            addressStreet: '123 Source St',
            city: 'San Francisco',
            country: 'US',
            state: 'CA',
            zipCode: '94105',
        },
        description: 'Source workspace description',
        automaticJoiningEnabled: false,
        areCategoriesEnabled: true,
        areTagsEnabled: true,
        areReportFieldsEnabled: true,
        areConnectionsEnabled: true,
        areWorkflowsEnabled: true,
        areRulesEnabled: true,
        areDistanceRatesEnabled: true,
        arePerDiemRatesEnabled: true,
        areInvoicesEnabled: true,
        areInvoiceFieldsEnabled: true,
        isTravelEnabled: true,
        autoReporting: true,
        autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
        autoReportingOffset: 5,
        harvesting: {enabled: true},
        approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        autoApproval: {limit: 10000},
        reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
        isCollectDepositAccountsEnabled: true,
        maxExpenseAmount: 50000,
        maxExpenseAge: 90,
        defaultBillable: true,
        eReceipts: true,
        preventSelfApproval: true,
        preventPayoutNonReimbursableReports: true,
        isReceiptVisibilityPublic: true,
        requireMapOrGPS: true,
        mccGroup: {dining: {category: 'Meals', groupID: 'dining'}},
        exportLayouts: {sourceLayout: {name: 'Source layout', templateName: 'sourceLayout', type: 'csv', policyID: SOURCE_POLICY_ID, description: ''}},
        ...overrides,
    };
}

function makeTargetPolicy(overrides: Partial<Policy> = {}): Policy {
    const base = createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE);
    return {
        ...base,
        id: TARGET_POLICY_ID,
        outputCurrency: 'EUR',
        address: {
            addressStreet: '99 Target Ave',
            city: 'Berlin',
            country: 'DE',
            state: 'BE',
            zipCode: '10115',
        },
        description: 'Target workspace description',
        automaticJoiningEnabled: true,
        areCategoriesEnabled: false,
        areTagsEnabled: false,
        areReportFieldsEnabled: false,
        areConnectionsEnabled: false,
        areWorkflowsEnabled: false,
        areRulesEnabled: false,
        areDistanceRatesEnabled: false,
        arePerDiemRatesEnabled: false,
        areInvoicesEnabled: false,
        areInvoiceFieldsEnabled: false,
        isTravelEnabled: false,
        autoReporting: false,
        autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY,
        autoReportingOffset: 15,
        harvesting: {enabled: false},
        approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
        autoApproval: {limit: 5000},
        reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
        isCollectDepositAccountsEnabled: false,
        maxExpenseAmount: 1000,
        maxExpenseAge: 30,
        defaultBillable: false,
        eReceipts: false,
        preventSelfApproval: false,
        preventPayoutNonReimbursableReports: false,
        customUnits: {},
        ...overrides,
    };
}

type CopyPolicySettingsOnyxData = ReturnType<typeof buildCopyPolicySettingsData>;

function getPolicyFromSetUpdate(update: CopyPolicySettingsOnyxData['optimisticData'][number] | undefined, policyKey: string = POLICY_KEY): Policy | undefined {
    if (!update || update.key !== policyKey || update.onyxMethod !== Onyx.METHOD.SET || !('value' in update)) {
        return undefined;
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- SET value is a full Policy snapshot
    return update.value as Policy;
}

function getOptimisticPolicy(updates: CopyPolicySettingsOnyxData['optimisticData'], policyKey: string = POLICY_KEY): Policy | undefined {
    const update = updates.find((entry) => entry.key === policyKey && entry.onyxMethod === Onyx.METHOD.SET);
    return getPolicyFromSetUpdate(update, policyKey);
}

function getFailurePolicy(updates: CopyPolicySettingsOnyxData['failureData'], policyKey: string = POLICY_KEY): Policy | undefined {
    const update = updates.find((entry) => entry.key === policyKey && entry.onyxMethod === Onyx.METHOD.SET);
    return getPolicyFromSetUpdate(update, policyKey);
}

function getMergedPolicyPatch(update: CopyPolicySettingsOnyxData['successData'][number] | CopyPolicySettingsOnyxData['failureData'][number] | undefined): Partial<Policy> | undefined {
    if (!update || update.onyxMethod !== Onyx.METHOD.MERGE || !('value' in update)) {
        return undefined;
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- MERGE value is a partial Policy patch
    return update.value as Partial<Policy>;
}

function getCopyPolicySettingsStep(update: {value?: unknown} | undefined): Pick<CopyPolicySettings, 'currentStep'> | undefined {
    if (!update || !('value' in update)) {
        return undefined;
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- value is the COPY_POLICY_SETTINGS lifecycle step
    return update.value as Pick<CopyPolicySettings, 'currentStep'>;
}

describe('actions/Policy/CopyPolicySettings', () => {
    describe('buildCopyPolicySettingsData', () => {
        it.each<Part>(['reports', 'invoices'])('does not copy failed fields with %s settings', (part) => {
            // Given source fields with a failed add and an offline add, plus an unrelated target field
            const sourceFieldKey = 'expensify_source';
            const failedFieldKey = 'expensify_failed';
            const offlineFieldKey = 'expensify_offline';
            const retainedFieldKey = 'expensify_retained';
            const errorKey = '1';
            const target = part === 'invoices' ? CONST.REPORT_FIELD_TARGETS.INVOICE : CONST.REPORT_FIELD_TARGETS.EXPENSE;
            const field = {
                name: 'Source field',
                type: CONST.REPORT_FIELD_TYPES.TEXT,
                target,
                defaultValue: '',
                values: [],
                disabledOptions: [],
                fieldID: 'source',
                orderWeight: 1,
                deletable: true,
                keys: [],
                externalIDs: [],
                isTax: false,
            };
            const offlineField = {...field, fieldID: 'offline'};
            const retainedField = {
                ...field,
                fieldID: 'retained',
                target: target === CONST.REPORT_FIELD_TARGETS.INVOICE ? CONST.REPORT_FIELD_TARGETS.EXPENSE : CONST.REPORT_FIELD_TARGETS.INVOICE,
            };
            const sourcePolicy = makeSourcePolicy({
                fieldList: {
                    [sourceFieldKey]: field,
                    [failedFieldKey]: {...field, fieldID: 'failed', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, errors: {[errorKey]: 'Creation failed'}},
                    [offlineFieldKey]: {...offlineField, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
                },
            });
            const targetPolicy = makeTargetPolicy({fieldList: {[retainedFieldKey]: retainedField}});

            // When copying only the selected field target
            const {optimisticData, successData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], [part], {}, {}, {});
            const optimisticPolicy = getOptimisticPolicy(optimisticData);

            // Then failed fields never reach the target, while valid/offline and unselected fields survive without source feedback
            expect(optimisticPolicy?.fieldList).toEqual({[sourceFieldKey]: field, [offlineFieldKey]: offlineField, [retainedFieldKey]: retainedField});
            const successPatch = getMergedPolicyPatch(successData.find((update) => update.key === POLICY_KEY));
            expect(successPatch?.fieldList).toBeUndefined();
        });

        describe('per-part field patches and pendingFields', () => {
            it.each([false, true])('keeps the first tag level when editing the second after copying Tags to a new workspace: %s', (isNewPolicy) => {
                // Given two tag levels on the source and a target without multi-level tag metadata.
                const source = makeSourcePolicy({hasMultipleTagLists: true});
                const target = makeTargetPolicy({hasMultipleTagLists: false});
                const tags: PolicyTagLists = {
                    Department: {name: 'Department', required: false, orderWeight: 0, tags: {Engineering: {name: 'Engineering', enabled: true}}},
                    Project: {name: 'Project', required: false, orderWeight: 1, tags: {Alpha: {name: 'Alpha', enabled: true}}},
                };

                // When Tags is copied and the second level is edited before the response arrives.
                const {optimisticData} = buildCopyPolicySettingsData(source, [target], ['tags'], {}, {[SOURCE_TAGS_KEY]: tags}, {}, false, isNewPolicy);
                const copied = getOptimisticPolicy(optimisticData);
                const updatedTag = getUpdatedTransactionTag({
                    transactionTag: 'Engineering',
                    selectedTagName: 'Alpha',
                    currentTag: '',
                    tagListIndex: 1,
                    policyTags: tags,
                    hasDependentTags: false,
                    hasMultipleTagLists: copied?.hasMultipleTagLists ?? false,
                    tagListCount: 2,
                });

                // Then choosing a project cannot erase the department already on the expense.
                expect(updatedTag).toBe('Engineering:Alpha');
            });

            it('copies clean member, tax, connection, report-field and export-layout values', () => {
                // Given source objects with source-only feedback, nested connection feedback and deleted MCC rules.
                const feedback = {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, errors: {old: 'Source failed'}};
                const connection = {config: {companyID: 'sourceCompany', ...feedback}};
                const approvalRule = {approver: '', applyWhen: [], ...feedback};
                const deletedApprovalRule = {...approvalRule, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE};
                const expenseRule = {tax: {[TAX_FIELD_ID]: {externalID: 'VAT'}}, applyWhen: [], ...feedback};
                const source = makeSourcePolicy(
                    createMock<Partial<Policy>>({
                        employeeList: {member: {email: 'member', officeID: 'office', ...feedback}},
                        fieldList: {field: {fieldID: 'field', name: 'Field', ...feedback}},
                        exportLayouts: {layout: {name: 'CSV', templateName: 'layout', ...feedback}},
                        connections: {[CONST.POLICY.CONNECTIONS.NAME.QBO]: connection},
                        taxRates: {name: 'Tax', defaultExternalID: 'VAT', ...feedback, taxes: {VAT: {name: 'VAT', value: '10%', ...feedback}}},
                        mccGroup: {deleted: {category: 'Meals', groupID: 'deleted', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
                        officeLocations: {
                            office: {name: 'Headquarters', isDefault: true, ...feedback},
                            deleted: {name: 'Closed office', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                        },
                        rules: {approvalRules: [approvalRule, deletedApprovalRule], expenseRules: [expenseRule]},
                    }),
                );
                const target = makeTargetPolicy();

                // When these parts are copied over an existing workspace.
                const {optimisticData, failureData} = buildCopyPolicySettingsData(
                    source,
                    [target],
                    ['overview', 'members', 'taxes', 'accounting', 'reports', 'categories', 'codingRules'],
                    {},
                    {},
                    {},
                );
                const copied = getOptimisticPolicy(optimisticData);

                // Then nested feedback and queued deletions cannot follow the settings, and rollback retains target state.
                expect(copied?.employeeList).toEqual({member: {email: 'member', officeID: 'office'}});
                expect(copied?.taxRates).toEqual({name: 'Tax', defaultExternalID: 'VAT', taxes: {VAT: {name: 'VAT', value: '10%'}}});
                expect(copied?.connections).toEqual({[CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {companyID: 'sourceCompany'}}});
                expect(copied?.fieldList?.field).toEqual({fieldID: 'field', name: 'Field'});
                expect(copied?.exportLayouts).toEqual({layout: {name: 'CSV', templateName: 'layout'}});
                expect(copied?.mccGroup).toEqual({});
                expect(copied?.officeLocations).toEqual({office: {name: 'Headquarters', isDefault: true}});
                expect(copied?.rules?.approvalRules).toEqual([{approver: '', applyWhen: []}]);
                expect(copied?.rules?.expenseRules).toEqual([{tax: {[TAX_FIELD_ID]: {externalID: 'VAT'}}, applyWhen: []}]);
                expect(getFailurePolicy(failureData)?.employeeList).toEqual(target.employeeList);
                expect(connection.config.errors).toEqual(feedback.errors);
            });

            it('does not restore tax or tag contents queued for deletion on their parent', () => {
                // Given source containers whose contents have been removed locally while deletion is queued.
                const source = makeSourcePolicy({
                    taxRates: {
                        name: 'Tax',
                        defaultExternalID: '',
                        defaultValue: '',
                        foreignTaxDefault: '',
                        taxes: {VAT: {name: 'VAT', value: '10%'}},
                        pendingFields: {taxes: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                    },
                });
                const sourceTags: PolicyTagLists = {
                    Department: {
                        name: 'Department',
                        required: false,
                        orderWeight: 0,
                        tags: {Old: {name: 'Old', enabled: true}},
                        pendingFields: {tags: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                    },
                };

                // When those settings are copied.
                const {optimisticData} = buildCopyPolicySettingsData(source, [makeTargetPolicy()], ['taxes', 'tags'], {}, {[SOURCE_TAGS_KEY]: sourceTags}, {});

                // Then rebuilding children cannot resurrect the deleted tax or tag contents.
                expect(getOptimisticPolicy(optimisticData)?.taxRates?.taxes).toEqual({});
                expect(optimisticData.find((update) => update.key === TARGET_TAGS_KEY)?.value).toEqual({Department: {name: 'Department', required: false, orderWeight: 0, tags: {}}});
                expect(sourceTags.Department.tags.Old).toBeDefined();
            });

            it('does not restore a target title queued for deletion when the source has no title', () => {
                // Given no source title and a target title that was removed locally.
                const target = makeTargetPolicy(
                    createMock<Partial<Policy>>({fieldList: {title: {fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}}),
                );

                // When report settings are copied.
                const {optimisticData} = buildCopyPolicySettingsData(makeSourcePolicy({fieldList: {}}), [target], ['reports'], {}, {}, {});

                // Then the target deletion remains effective.
                expect(getOptimisticPolicy(optimisticData)?.fieldList).toEqual({});
            });

            it('copies a missing pre-approve join requests value as off', () => {
                // Given a source without the value, which the backend treats as off.
                const source = makeSourcePolicy({automaticJoiningEnabled: undefined});

                // When members are copied into a target that has it on.
                const {optimisticData} = buildCopyPolicySettingsData(source, [makeTargetPolicy()], ['members'], {}, {}, {});

                // Then the target shows it off instead of losing the value.
                expect(getOptimisticPolicy(optimisticData)?.automaticJoiningEnabled).toBe(false);
            });
            it.each<[Part, ReadonlyArray<keyof Policy>]>([
                ['overview', ['address', 'description', 'officeLocations']],
                ['currency', ['outputCurrency']],
                ['members', ['employeeList', 'automaticJoiningEnabled']],
                ['reports', ['fieldList', 'areReportFieldsEnabled', 'exportLayouts']],
                ['accounting', ['connections', 'areConnectionsEnabled']],
                ['categories', ['areCategoriesEnabled', 'mccGroup']],
                ['tags', ['areTagsEnabled']],
                ['taxes', ['tax', 'taxRates']],
                [
                    'workflows',
                    [
                        'areWorkflowsEnabled',
                        'autoReportingFrequency',
                        'autoReporting',
                        'autoReportingOffset',
                        'harvesting',
                        'approvalMode',
                        'autoApproval',
                        'reimbursementChoice',
                        'isCollectDepositAccountsEnabled',
                    ],
                ],
                [
                    'rules',
                    [
                        'areRulesEnabled',
                        'maxExpenseAmount',
                        'maxExpenseAge',
                        'maxExpenseAmountNoReceipt',
                        'maxExpenseAmountNoItemizedReceipt',
                        'defaultBillable',
                        'prohibitedExpenses',
                        'eReceipts',
                        'isAttendeeTrackingEnabled',
                        'preventSelfApproval',
                        'preventPayoutNonReimbursableReports',
                        'shouldShowAutoApprovalOptions',
                        'shouldShowAutoReimbursementLimitOption',
                        'isReceiptVisibilityPublic',
                    ],
                ],
                ['distanceRates', ['areDistanceRatesEnabled', 'requireMapOrGPS']],
                ['perDiem', ['arePerDiemRatesEnabled']],
                ['invoices', ['areInvoicesEnabled', 'areInvoiceFieldsEnabled', 'invoice', 'fieldList']],
                ['travel', ['isTravelEnabled']],
            ])('marks %s fields pending and patches values from source', (part, expectedFields) => {
                // Given a source and a target with different settings.
                const sourcePolicy = makeSourcePolicy();
                const targetPolicy = makeTargetPolicy();

                // When only that part is copied.
                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], [part], {}, {}, {});

                const policy = getOptimisticPolicy(optimisticData);
                expect(policy).toBeDefined();

                // Then each field is patched from the source and marked pending.
                for (const field of expectedFields) {
                    if (field === 'fieldList') {
                        continue;
                    }
                    expect(policy?.[field]).toEqual(sourcePolicy[field]);
                }
                expect(policy?.pendingFields).toEqual(expect.objectContaining(Object.fromEntries(expectedFields.map((field) => [field, CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE]))));
            });

            it('copies MCC categories without source pending markers and preserves rollback state', () => {
                // Given a source MCC edit that is still queued and a target with its own pending edit.
                const source = makeSourcePolicy({mccGroup: {dining: {category: 'Meals', groupID: 'dining', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}});
                const target = makeTargetPolicy({mccGroup: {dining: {category: 'Travel', groupID: 'dining', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}});

                // When Categories is copied to an existing or a new workspace.
                for (const isNewPolicy of [false, true]) {
                    const {optimisticData, failureData} = buildCopyPolicySettingsData(source, [target], ['categories'], {}, {}, {}, false, isNewPolicy);

                    // Then only setting values reach the destination, while the source and rollback keep their own feedback.
                    expect(getOptimisticPolicy(optimisticData)?.mccGroup).toEqual({dining: {category: 'Meals', groupID: 'dining'}});
                    if (!isNewPolicy) {
                        expect(getFailurePolicy(failureData)?.mccGroup).toEqual(target.mccGroup);
                    }
                }
                expect(source.mccGroup?.dining.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            });

            it('replaces only Agent rules when Rules is selected and clears an empty source', () => {
                // Given different Agent rules and an unrelated target approval rule.
                const sourceRule = {
                    ruleID: 'source',
                    prompt: 'Require a receipt',
                    created: '2026-11-01',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    errors: {old: 'Source error'},
                };
                const source = makeSourcePolicy({
                    rules: {agentRules: {source: sourceRule}},
                });
                const target = makeTargetPolicy({
                    rules: {
                        agentRules: {
                            old: {ruleID: 'old', prompt: 'Old rule', created: '2026-10-01'},
                        },
                        approvalRules: [{approver: 'admin@example.com', applyWhen: []}],
                    },
                });

                // When Rules are copied, then copied again from an empty source.
                const copied = getOptimisticPolicy(buildCopyPolicySettingsData(source, [target], ['rules'], {}, {}, {}).optimisticData);
                const cleared = getOptimisticPolicy(buildCopyPolicySettingsData(makeSourcePolicy({rules: undefined}), [target], ['rules'], {}, {}, {}).optimisticData);

                // Then Auth's Agent-rule replacement does not overwrite codingRules-owned approval rules or retain source errors.
                expect(copied?.rules).toEqual({
                    agentRules: {
                        source: {
                            ruleID: 'source',
                            prompt: 'Require a receipt',
                            created: '2026-11-01',
                        },
                    },
                    approvalRules: target.rules?.approvalRules,
                });
                expect(cleared?.rules).toEqual({...target.rules, agentRules: {}});
                expect(source.rules?.agentRules?.source.errors).toEqual({
                    old: 'Source error',
                });
            });

            it('replaces coding rule groups using the target members and enabled taxes', () => {
                // Given saved legacy rules, valid and invalid approvers, and tax defaults.
                const migratedRuleID = '123';
                const memberEmail = 'member@example.com';
                const source = makeSourcePolicy({
                    rules: {
                        codingRules: {
                            legacy: {filters: {left: 'merchant', operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: 'Coffee'}, category: 'Meals'},
                            [migratedRuleID]: {ruleID: migratedRuleID, filters: {left: 'merchant', operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: 'Migrated'}},
                        },
                        approvalRules: [
                            {approver: 'member@example.com', applyWhen: []},
                            {approver: 'outsider@example.com', applyWhen: []},
                        ],
                        expenseRules: [
                            {tax: {[TAX_FIELD_ID]: {externalID: 'VAT'}}, applyWhen: []},
                            {tax: {[TAX_FIELD_ID]: {externalID: 'MISSING'}}, applyWhen: []},
                        ],
                    },
                });
                const target = makeTargetPolicy({
                    employeeList: {[memberEmail]: {email: memberEmail}},
                    taxRates: {name: 'Tax', defaultExternalID: 'VAT', defaultValue: '10%', foreignTaxDefault: 'VAT', taxes: {VAT: {name: 'VAT', value: '10%'}}},
                    rules: {agentRules: {agent: {ruleID: 'agent', prompt: 'Keep this', created: '2026-11-01'}}},
                });

                // When Merchant rules are copied and then cleared by an empty source.
                const copied = getOptimisticPolicy(buildCopyPolicySettingsData(source, [target], ['codingRules'], {}, {}, {}).optimisticData);
                const cleared = getOptimisticPolicy(buildCopyPolicySettingsData(makeSourcePolicy({rules: undefined}), [target], ['codingRules'], {}, {}, {}).optimisticData);

                // Then each group follows Auth's ownership and eligibility, and numeric IDs await its new identities.
                expect(copied?.rules).toEqual({
                    ...target.rules,
                    codingRules: {legacy: source.rules?.codingRules?.legacy},
                    approvalRules: [source.rules?.approvalRules?.[0]],
                    expenseRules: [source.rules?.expenseRules?.[0]],
                });
                expect(cleared?.rules).toEqual({...target.rules, codingRules: {}, approvalRules: [], expenseRules: []});
            });

            it('keeps the creation title when the source has no report title', () => {
                // Given a newly created target title and a source without report fields.
                const title: NonNullable<Policy['fieldList']>[string] = {
                    fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID,
                    name: 'Title',
                    type: 'formula',
                    defaultValue: 'Default title',
                    target: 'expense',
                    orderWeight: 0,
                    deletable: true,
                    values: [],
                    keys: [],
                    externalIDs: [],
                    disabledOptions: [],
                    isTax: false,
                };
                const source = makeSourcePolicy({fieldList: {}});
                const target = makeTargetPolicy({fieldList: {title}});

                // When Reports are copied into the new workspace.
                const copied = getOptimisticPolicy(buildCopyPolicySettingsData(source, [target], ['reports'], {}, {}, {}, false, true).optimisticData);

                // Then the new workspace retains a title and its new fields are marked as additions.
                expect(copied?.fieldList).toEqual({title});
                expect(copied?.pendingFields?.fieldList).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            });

            it('copies only invoice markup and preserves the target invoicing identity', () => {
                // Given workspaces with separate invoicing identities.
                const sourcePolicy = makeSourcePolicy({invoice: {markUp: 25, companyName: 'Source', bankAccount: {stripeConnectAccountID: 'source-stripe'}}});
                const targetPolicy = makeTargetPolicy({invoice: {markUp: 5, companyName: 'Target', bankAccount: {stripeConnectAccountID: 'target-stripe'}}});
                // When invoice settings are copied.
                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['invoices'], {}, {}, {});
                // Then only markup changes, because billing identity belongs to the target.
                expect(getOptimisticPolicy(optimisticData)?.invoice).toEqual({...targetPolicy.invoice, markUp: 25});
            });

            it('removes target invoice markup when the source has none', () => {
                // Given a source without markup and a target with its own invoicing identity.
                const source = makeSourcePolicy({invoice: {companyName: 'Source'}});
                const target = makeTargetPolicy({invoice: {markUp: 10, companyName: 'Target'}});

                // When Invoices is copied.
                const {optimisticData} = buildCopyPolicySettingsData(source, [target], ['invoices'], {}, {}, {});

                // Then markup is removed while the target identity is retained, as Auth does.
                expect(getOptimisticPolicy(optimisticData)?.invoice).toEqual({companyName: 'Target'});
            });

            it('does not create invoice settings when neither workspace has markup or invoice settings', () => {
                // Given no invoice settings on either workspace.
                const source = makeSourcePolicy({invoice: undefined});
                const target = makeTargetPolicy({invoice: undefined});

                // When Invoices is copied.
                const {optimisticData} = buildCopyPolicySettingsData(source, [target], ['invoices'], {}, {}, {});

                // Then no empty invoice object is fabricated.
                expect(getOptimisticPolicy(optimisticData)?.invoice).toBeUndefined();
            });

            it('does not create invoice settings from source identity alone', () => {
                // Given a source identity without markup and an unconfigured target.
                const source = makeSourcePolicy({invoice: {companyName: 'Source'}});
                const target = makeTargetPolicy({invoice: undefined});

                // When Invoices is copied.
                const {optimisticData} = buildCopyPolicySettingsData(source, [target], ['invoices'], {}, {}, {});

                // Then the target remains unconfigured, matching Auth's invoice copy.
                expect(getOptimisticPolicy(optimisticData)?.invoice).toBeUndefined();
            });

            it('leaves government-rate flags to the server eligibility check', () => {
                // Given source government rates that may be invalid for the target currency or unit.
                const source = makeSourcePolicy({shouldAutoUpdateGovernmentDistanceRates: true, autoUpdateGovernmentRateCountry: 'FR'});
                const target = makeTargetPolicy({shouldAutoUpdateGovernmentDistanceRates: false, autoUpdateGovernmentRateCountry: 'DE'});

                // When Distance rates is copied optimistically.
                const {optimisticData} = buildCopyPolicySettingsData(source, [target], ['distanceRates'], {}, {}, {});
                const copied = getOptimisticPolicy(optimisticData);

                // Then source eligibility flags are not copied or marked pending before Auth resolves them.
                expect(copied?.shouldAutoUpdateGovernmentDistanceRates).toBe(false);
                expect(copied?.autoUpdateGovernmentRateCountry).toBe('DE');
                expect(copied?.pendingFields?.shouldAutoUpdateGovernmentDistanceRates).toBeUndefined();
                expect(copied?.pendingFields?.autoUpdateGovernmentRateCountry).toBeUndefined();
            });

            it('keeps bulk-copy progress untouched when copying into a new policy', () => {
                // Given a new destination with no bulk-copy operation to track.
                const source = makeSourcePolicy();
                const target = makeTargetPolicy();

                // When the shared copier builds duplicate settings.
                const {optimisticData, successData, failureData} = buildCopyPolicySettingsData(source, [target], ['timeTracking', 'receiptPartners'], {}, {}, {}, false, true);
                // Then every lifecycle leaves the existing bulk-copy state alone.
                expect(failureData.some((update) => update.key === POLICY_KEY)).toBe(false);
                for (const update of [...optimisticData, ...successData, ...failureData]) {
                    expect(update.key).not.toBe(ONYXKEYS.COPY_POLICY_SETTINGS);
                    expect(update.key).not.toBe(ONYXKEYS.NVP_BULK_POLICY_COPY_SETTINGS);
                    expect(update.key).not.toBe(`${ONYXKEYS.COLLECTION.POLICY}${SOURCE_POLICY_ID}`);
                }
            });

            it('retains target values for unrelated fields', () => {
                const sourcePolicy = makeSourcePolicy();
                const targetPolicy = makeTargetPolicy();

                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['overview'], {}, {}, {});
                const policy = getOptimisticPolicy(optimisticData);

                expect(policy?.areCategoriesEnabled).toEqual(targetPolicy.areCategoriesEnabled);
                expect(policy?.employeeList).toEqual(targetPolicy.employeeList);
            });

            it('copies showTagGLCodes with rules so tag pickers match the source workspace', () => {
                const sourcePolicy = makeSourcePolicy({glCodes: true, showTagGLCodes: true});
                const targetPolicy = makeTargetPolicy({glCodes: false, showTagGLCodes: false});

                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['rules'], {}, {}, {});
                const policy = getOptimisticPolicy(optimisticData);

                expect(policy?.glCodes).toBe(true);
                expect(policy?.showTagGLCodes).toBe(true);
                expect(policy?.pendingFields?.glCodes).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                expect(policy?.pendingFields?.showTagGLCodes).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            });

            it('preserves an explicit disabled Rules toggle when merchant rules are copied', () => {
                // Given a target with Rules off, and a source whose Rules toggle was turned off after it got merchant rules
                const sourcePolicy = makeSourcePolicy({areRulesEnabled: false});
                const targetPolicy = makeTargetPolicy({areRulesEnabled: false});

                // When only merchant rules are copied
                const {optimisticData, successData, failureData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['codingRules'], {}, {}, {});
                const policy = getOptimisticPolicy(optimisticData);

                // Then the explicit source toggle matches Auth while the copied fields are pending.
                expect(policy?.areRulesEnabled).toBe(false);
                expect(policy?.pendingFields?.areRulesEnabled).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

                // Then success clears the pending marker and failure restores the original toggle
                const successPatch = getMergedPolicyPatch(successData.find((entry) => entry.key === POLICY_KEY));
                expect(successPatch?.pendingFields?.areRulesEnabled).toBeNull();
                expect(getFailurePolicy(failureData)?.areRulesEnabled).toBe(false);
            });

            it('keeps Rules off when both rule parts are copied from a disabled source', () => {
                // Given a source whose Rules toggle is off
                const sourcePolicy = makeSourcePolicy({areRulesEnabled: false});
                const targetPolicy = makeTargetPolicy({areRulesEnabled: false});

                // When rules and merchant rules are copied together
                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['rules', 'codingRules'], {}, {}, {});

                // Then neither part overrides the explicit source toggle, matching Auth.
                expect(getOptimisticPolicy(optimisticData)?.areRulesEnabled).toBe(false);
            });

            it('copies only autoAddTripName from travelSettings, never the Spotnana identity fields or terms acceptance', () => {
                const sourcePolicy = makeSourcePolicy({
                    travelSettings: {
                        spotnanaCompanyID: 'SOURCE_COMPANY',
                        associatedTravelDomainAccountID: 'SOURCE_DOMAIN_ACCOUNT',
                        hasAcceptedTerms: true,
                        autoAddTripName: true,
                    },
                });
                const targetPolicy = makeTargetPolicy({
                    travelSettings: {
                        spotnanaCompanyID: 'TARGET_COMPANY',
                        associatedTravelDomainAccountID: 'TARGET_DOMAIN_ACCOUNT',
                        hasAcceptedTerms: false,
                        autoAddTripName: false,
                    },
                });

                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['travel'], {}, {}, {});
                const policy = getOptimisticPolicy(optimisticData);

                // The travel toggle copies.
                expect(policy?.isTravelEnabled).toBe(true);

                // The non-identity preference copies from the source.
                expect(policy?.travelSettings?.autoAddTripName).toBe(true);

                // Identity fields and terms acceptance keep the target's own values - the backend
                // re-provisions each target with its own Spotnana entity.
                expect(policy?.travelSettings?.spotnanaCompanyID).toBe('TARGET_COMPANY');
                expect(policy?.travelSettings?.associatedTravelDomainAccountID).toBe('TARGET_DOMAIN_ACCOUNT');
                expect(policy?.travelSettings?.hasAcceptedTerms).toBe(false);
            });

            it('uses the default autoAddTripName preference when the source has none', () => {
                // Given no source preference and a target that has trip names disabled.
                const sourcePolicy = makeSourcePolicy({
                    travelSettings: {
                        spotnanaCompanyID: 'SOURCE_COMPANY',
                        associatedTravelDomainAccountID: 'SOURCE_DOMAIN_ACCOUNT',
                        hasAcceptedTerms: true,
                    },
                });
                const targetTravelSettings: WorkspaceTravelSettings = {
                    spotnanaCompanyID: 'TARGET_COMPANY',
                    associatedTravelDomainAccountID: 'TARGET_DOMAIN_ACCOUNT',
                    hasAcceptedTerms: false,
                    autoAddTripName: false,
                };
                const targetPolicy = makeTargetPolicy({travelSettings: targetTravelSettings});

                // When Travel settings are copied without an explicit preference.
                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['travel'], {}, {}, {});
                const policy = getOptimisticPolicy(optimisticData);

                // Then Auth's default is applied while the target keeps its own Travel identity.
                expect(policy?.travelSettings).toEqual({...targetTravelSettings, autoAddTripName: true});
            });

            it('copies autoAddTripName to a not-yet-provisioned target without fabricating identity fields', () => {
                const sourcePolicy = makeSourcePolicy({
                    travelSettings: {
                        spotnanaCompanyID: 'SOURCE_COMPANY',
                        associatedTravelDomainAccountID: 'SOURCE_DOMAIN_ACCOUNT',
                        hasAcceptedTerms: true,
                        autoAddTripName: false,
                    },
                });
                // Target has never been provisioned for travel, so it has no travelSettings.
                const targetPolicy = makeTargetPolicy();

                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['travel'], {}, {}, {});
                const policy = getOptimisticPolicy(optimisticData);

                // The source's autoAddTripName=false is reflected so the UI does not show the opposite preference.
                expect(policy?.travelSettings?.autoAddTripName).toBe(false);

                // No Spotnana identity fields are fabricated, so the target is not treated as provisioned.
                expect(policy?.travelSettings?.spotnanaCompanyID).toBeUndefined();
                expect(policy?.travelSettings?.associatedTravelDomainAccountID).toBeUndefined();
                expect(policy?.travelSettings?.hasAcceptedTerms).toBeUndefined();
            });
        });

        describe('reimbursement countries', () => {
            it('copies the source country selection onto the target without the source bankAccountID when workflows is selected', () => {
                // Given a source with two reimbursement countries, one carrying a bank account
                const sourcePolicy = makeSourcePolicy({reimbursement: {enabled: true, countries: {US: {bankAccountID: 111}, GB: {}}}});
                // And a target with no reimbursement countries
                const targetPolicy = makeTargetPolicy();

                // When workflows is copied
                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['workflows'], {}, {}, {});
                const policy = getOptimisticPolicy(optimisticData);

                // Then both countries are selected on the target, but the source's bankAccountID is dropped (the server remaps it)
                expect(Object.keys(policy?.reimbursement?.countries ?? {}).sort()).toEqual(['GB', 'US']);
                expect(policy?.reimbursement?.countries?.US?.bankAccountID).toBeUndefined();
                expect(policy?.reimbursement?.countries?.GB?.bankAccountID).toBeUndefined();
                expect(policy?.pendingFields?.reimbursement).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            });

            it('keeps a target country that already has its own bank account', () => {
                // Given a source selecting US with no account, and a target that already has a US withdrawal account
                const sourcePolicy = makeSourcePolicy({reimbursement: {enabled: true, countries: {US: {}}}});
                const targetPolicy = makeTargetPolicy({reimbursement: {enabled: true, countries: {US: {bankAccountID: 222}}}});

                // When workflows is copied
                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['workflows'], {}, {}, {});
                const policy = getOptimisticPolicy(optimisticData);

                // Then the target keeps its own bank account association for US
                expect(policy?.reimbursement?.countries?.US?.bankAccountID).toBe(222);
            });

            it('drops an unprotected target country that the source does not select', () => {
                // Given a source selecting only GB, and a target that selected US with no bank account (unprotected)
                const sourcePolicy = makeSourcePolicy({reimbursement: {enabled: true, countries: {GB: {}}}});
                const targetPolicy = makeTargetPolicy({reimbursement: {enabled: true, countries: {US: {}}}});

                // When workflows is copied
                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['workflows'], {}, {}, {});
                const policy = getOptimisticPolicy(optimisticData);

                // Then the target matches the source: GB added, unprotected US dropped
                expect(Object.keys(policy?.reimbursement?.countries ?? {})).toEqual(['GB']);
            });

            it('does not copy a source country the user deselected offline (pending deletion)', () => {
                // Given a source that selected GB and deselected US offline, so US still carries a DELETE marker
                const sourcePolicy = makeSourcePolicy({reimbursement: {enabled: true, countries: {GB: {}, US: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}}});
                // And a target with no reimbursement countries
                const targetPolicy = makeTargetPolicy();

                // When workflows is copied
                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['workflows'], {}, {}, {});
                const policy = getOptimisticPolicy(optimisticData);

                // Then only the effectively selected GB is copied; the pending-delete US is not resurrected
                expect(Object.keys(policy?.reimbursement?.countries ?? {})).toEqual(['GB']);
            });

            it('keeps a protected target country even when the source has no countries', () => {
                // Given a source with no countries, and a target with its own US bank account (protected)
                const sourcePolicy = makeSourcePolicy();
                const targetPolicy = makeTargetPolicy({reimbursement: {enabled: true, countries: {US: {bankAccountID: 333}, FR: {}}}});

                // When workflows is copied
                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['workflows'], {}, {}, {});
                const policy = getOptimisticPolicy(optimisticData);

                // Then only the protected US survives; unprotected FR is dropped
                expect(policy?.reimbursement?.countries?.US?.bankAccountID).toBe(333);
                expect(policy?.reimbursement?.countries?.FR).toBeUndefined();
            });

            it('does not touch reimbursement when neither source nor target has countries', () => {
                // Given a source and target with no reimbursement countries
                const sourcePolicy = makeSourcePolicy();
                const targetPolicy = makeTargetPolicy();

                // When workflows is copied
                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['workflows'], {}, {}, {});
                const policy = getOptimisticPolicy(optimisticData);

                // Then no reimbursement patch is produced and no pending marker is added
                expect(policy?.reimbursement?.countries).toBeUndefined();
                expect(policy?.pendingFields?.reimbursement).toBeUndefined();
            });

            it('does not copy countries when workflows is not selected', () => {
                // Given a source with reimbursement countries
                const sourcePolicy = makeSourcePolicy({reimbursement: {enabled: true, countries: {US: {}}}});
                const targetPolicy = makeTargetPolicy();

                // When a non-workflows part is copied
                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['overview'], {}, {}, {});
                const policy = getOptimisticPolicy(optimisticData);

                // Then the target's reimbursement countries are untouched
                expect(policy?.reimbursement?.countries).toBeUndefined();
            });
        });

        describe('collection key overwrites', () => {
            it('SETs target POLICY_CATEGORIES to source categories when categories selected', () => {
                const sourceCategories: PolicyCategories = {Food: {name: 'Food', enabled: true, areCommentsRequired: false}};
                const targetCategories: PolicyCategories = {Travel: {name: 'Travel', enabled: true, areCommentsRequired: false}};

                const allPolicyCategories: OnyxCollection<PolicyCategories> = {
                    [SOURCE_CATEGORIES_KEY]: sourceCategories,
                    [TARGET_CATEGORIES_KEY]: targetCategories,
                };

                const {optimisticData, failureData} = buildCopyPolicySettingsData(makeSourcePolicy(), [makeTargetPolicy()], ['categories'], allPolicyCategories, {}, {});

                const optimisticSet = optimisticData.find((u) => u.key === TARGET_CATEGORIES_KEY && u.onyxMethod === Onyx.METHOD.SET);
                const failureSet = failureData.find((u) => u.key === TARGET_CATEGORIES_KEY && u.onyxMethod === Onyx.METHOD.SET);

                expect(optimisticSet?.value).toEqual(sourceCategories);
                expect(failureSet?.value).toEqual(targetCategories);
            });

            it('SETs target POLICY_TAGS to source tags when tags selected', () => {
                const sourceTags: PolicyTagLists = {Department: {name: 'Department', orderWeight: 0, required: false, tags: {Eng: {name: 'Eng', enabled: true}}}};
                const targetTags: PolicyTagLists = {Region: {name: 'Region', orderWeight: 0, required: false, tags: {EU: {name: 'EU', enabled: true}}}};

                const allPolicyTags: OnyxCollection<PolicyTagLists> = {
                    [SOURCE_TAGS_KEY]: sourceTags,
                    [TARGET_TAGS_KEY]: targetTags,
                };

                const {optimisticData, failureData} = buildCopyPolicySettingsData(makeSourcePolicy(), [makeTargetPolicy()], ['tags'], {}, allPolicyTags, {});

                const optimisticSet = optimisticData.find((u) => u.key === TARGET_TAGS_KEY && u.onyxMethod === Onyx.METHOD.SET);
                const failureSet = failureData.find((u) => u.key === TARGET_TAGS_KEY && u.onyxMethod === Onyx.METHOD.SET);

                expect(optimisticSet?.value).toEqual(sourceTags);
                expect(failureSet?.value).toEqual(targetTags);
            });

            it('does not emit POLICY_CATEGORIES updates when categories not selected', () => {
                const {optimisticData, failureData} = buildCopyPolicySettingsData(makeSourcePolicy(), [makeTargetPolicy()], ['overview'], {}, {}, {});
                expect(optimisticData.some((u) => u.key === TARGET_CATEGORIES_KEY)).toBe(false);
                expect(failureData.some((u) => u.key === TARGET_CATEGORIES_KEY)).toBe(false);
            });

            it('merges category rule fields onto same-named target categories when rules is selected without categories', () => {
                const sourceCategories: PolicyCategories = {
                    Food: {name: 'Food', enabled: true, maxExpenseAmount: 5000, expenseLimitType: CONST.POLICY.EXPENSE_LIMIT_TYPES.EXPENSE, areCommentsRequired: true, commentHint: 'Why?'},
                    // Disabled on the target, so the copy enables it - otherwise the Rules page would hide the rules just copied.
                    Travel: {name: 'Travel', enabled: true, areAttendeesRequired: true},
                    // Has no rule fields, so it must not touch the target category.
                    Office: {name: 'Office', enabled: true},
                    // Only exists on the source, so there is nothing to apply it to.
                    Software: {name: 'Software', enabled: true, maxExpenseAmount: 1000},
                };
                const targetCategories: PolicyCategories = {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    Food: {name: 'Food', enabled: true, maxExpenseAmount: 100, 'GL Code': 'GL-1'},
                    Travel: {name: 'Travel', enabled: false},
                    Office: {name: 'Office', enabled: true},
                };

                const allPolicyCategories: OnyxCollection<PolicyCategories> = {
                    [SOURCE_CATEGORIES_KEY]: sourceCategories,
                    [TARGET_CATEGORIES_KEY]: targetCategories,
                };

                const {optimisticData, failureData} = buildCopyPolicySettingsData(makeSourcePolicy(), [makeTargetPolicy()], ['rules'], allPolicyCategories, {}, {});

                const optimisticMerge = optimisticData.find((u) => u.key === TARGET_CATEGORIES_KEY && u.onyxMethod === Onyx.METHOD.MERGE);
                expect(optimisticMerge?.value).toEqual({
                    // The target's own GL Code survives; only the rule fields come from the source.
                    Food: {
                        name: 'Food',
                        enabled: true,
                        maxExpenseAmount: 5000,
                        expenseLimitType: CONST.POLICY.EXPENSE_LIMIT_TYPES.EXPENSE,
                        areCommentsRequired: true,
                        commentHint: 'Why?',
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        'GL Code': 'GL-1',
                    },
                    Travel: {name: 'Travel', enabled: true, areAttendeesRequired: true},
                });

                const failureSet = failureData.find((u) => u.key === TARGET_CATEGORIES_KEY && u.onyxMethod === Onyx.METHOD.SET);
                expect(failureSet?.value).toEqual(targetCategories);
            });

            it('does not emit a category rules merge when categories is selected too, since the SET already carries them', () => {
                const sourceCategories: PolicyCategories = {Food: {name: 'Food', enabled: true, maxExpenseAmount: 5000}};
                const targetCategories: PolicyCategories = {Food: {name: 'Food', enabled: true}};

                const allPolicyCategories: OnyxCollection<PolicyCategories> = {
                    [SOURCE_CATEGORIES_KEY]: sourceCategories,
                    [TARGET_CATEGORIES_KEY]: targetCategories,
                };

                const {optimisticData} = buildCopyPolicySettingsData(makeSourcePolicy(), [makeTargetPolicy()], ['rules', 'categories'], allPolicyCategories, {}, {});

                expect(optimisticData.some((u) => u.key === TARGET_CATEGORIES_KEY && u.onyxMethod === Onyx.METHOD.MERGE)).toBe(false);
                expect(optimisticData.find((u) => u.key === TARGET_CATEGORIES_KEY && u.onyxMethod === Onyx.METHOD.SET)?.value).toEqual(sourceCategories);
            });

            it('does not emit a category rules merge when no source category defines a rule field', () => {
                const allPolicyCategories: OnyxCollection<PolicyCategories> = {
                    [SOURCE_CATEGORIES_KEY]: {Food: {name: 'Food', enabled: true}},
                    [TARGET_CATEGORIES_KEY]: {Food: {name: 'Food', enabled: true}},
                };

                const {optimisticData, failureData} = buildCopyPolicySettingsData(makeSourcePolicy(), [makeTargetPolicy()], ['rules'], allPolicyCategories, {}, {});

                expect(optimisticData.some((u) => u.key === TARGET_CATEGORIES_KEY)).toBe(false);
                expect(failureData.some((u) => u.key === TARGET_CATEGORIES_KEY)).toBe(false);
            });

            it('does not emit a category rules merge when the source only carries expenseLimitType without a flag amount', () => {
                const allPolicyCategories: OnyxCollection<PolicyCategories> = {
                    [SOURCE_CATEGORIES_KEY]: {Food: {name: 'Food', enabled: true, expenseLimitType: CONST.POLICY.EXPENSE_LIMIT_TYPES.EXPENSE}},
                    // Disabled, so a spurious patch would also wrongly force-enable it.
                    [TARGET_CATEGORIES_KEY]: {Food: {name: 'Food', enabled: false}},
                };

                const {optimisticData, failureData} = buildCopyPolicySettingsData(makeSourcePolicy(), [makeTargetPolicy()], ['rules'], allPolicyCategories, {}, {});

                expect(optimisticData.some((u) => u.key === TARGET_CATEGORIES_KEY)).toBe(false);
                expect(failureData.some((u) => u.key === TARGET_CATEGORIES_KEY)).toBe(false);
            });

            it('does not emit a category rules merge when the source flag amount is the disabled sentinel', () => {
                const allPolicyCategories: OnyxCollection<PolicyCategories> = {
                    [SOURCE_CATEGORIES_KEY]: {
                        Food: {name: 'Food', enabled: true, maxExpenseAmount: CONST.DISABLED_MAX_EXPENSE_VALUE, expenseLimitType: CONST.POLICY.EXPENSE_LIMIT_TYPES.EXPENSE},
                    },
                    [TARGET_CATEGORIES_KEY]: {Food: {name: 'Food', enabled: false}},
                };

                const {optimisticData, failureData} = buildCopyPolicySettingsData(makeSourcePolicy(), [makeTargetPolicy()], ['rules'], allPolicyCategories, {}, {});

                expect(optimisticData.some((u) => u.key === TARGET_CATEGORIES_KEY)).toBe(false);
                expect(failureData.some((u) => u.key === TARGET_CATEGORIES_KEY)).toBe(false);
            });

            it('copies a category whose only rule is a description hint, enabling the target so the hint is reachable', () => {
                const allPolicyCategories: OnyxCollection<PolicyCategories> = {
                    [SOURCE_CATEGORIES_KEY]: {Food: {name: 'Food', enabled: true, commentHint: 'Add the attendee list'}},
                    [TARGET_CATEGORIES_KEY]: {Food: {name: 'Food', enabled: false}},
                };

                const {optimisticData} = buildCopyPolicySettingsData(makeSourcePolicy(), [makeTargetPolicy()], ['rules'], allPolicyCategories, {}, {});

                const optimisticMerge = optimisticData.find((u) => u.key === TARGET_CATEGORIES_KEY && u.onyxMethod === Onyx.METHOD.MERGE);
                expect(optimisticMerge?.value).toEqual({Food: {name: 'Food', enabled: true, commentHint: 'Add the attendee list'}});
            });

            it('skips rule fields the source has pending delete', () => {
                const allPolicyCategories: OnyxCollection<PolicyCategories> = {
                    [SOURCE_CATEGORIES_KEY]: {
                        Food: {
                            name: 'Food',
                            enabled: true,
                            maxExpenseAmount: 5000,
                            areAttendeesRequired: true,
                            pendingFields: {areAttendeesRequired: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                        },
                    },
                    [TARGET_CATEGORIES_KEY]: {Food: {name: 'Food', enabled: true}},
                };

                const {optimisticData} = buildCopyPolicySettingsData(makeSourcePolicy(), [makeTargetPolicy()], ['rules'], allPolicyCategories, {}, {});

                const optimisticMerge = optimisticData.find((u) => u.key === TARGET_CATEGORIES_KEY && u.onyxMethod === Onyx.METHOD.MERGE);
                expect(optimisticMerge?.value).toEqual({Food: {name: 'Food', enabled: true, maxExpenseAmount: 5000}});
            });

            it('falls back to empty object when source has no categories', () => {
                const {optimisticData} = buildCopyPolicySettingsData(makeSourcePolicy(), [makeTargetPolicy()], ['categories'], {}, {}, {});

                const optimisticSet = optimisticData.find((u) => u.key === TARGET_CATEGORIES_KEY && u.onyxMethod === Onyx.METHOD.SET);
                expect(optimisticSet?.value).toEqual({});
            });

            it('falls back to empty object when source has no tags', () => {
                const {optimisticData} = buildCopyPolicySettingsData(makeSourcePolicy(), [makeTargetPolicy()], ['tags'], {}, {}, {});

                const optimisticSet = optimisticData.find((u) => u.key === TARGET_TAGS_KEY && u.onyxMethod === Onyx.METHOD.SET);
                expect(optimisticSet?.value).toEqual({});
            });
        });

        describe('failure data restores pre-copy state', () => {
            it("fully restores the target's pre-copy state via SET and surfaces an error", () => {
                const sourcePolicy = makeSourcePolicy({outputCurrency: 'USD', maxExpenseAmount: 50000});
                const targetPolicy = makeTargetPolicy({outputCurrency: 'EUR', maxExpenseAmount: 1000});

                const {failureData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['overview', 'rules'], {}, {}, {});

                const policy = getFailurePolicy(failureData);

                expect(policy?.outputCurrency).toBe('EUR');
                expect(policy?.maxExpenseAmount).toBe(1000);
                expect(policy?.errors).toBeDefined();
            });

            it('surfaces an RBR error on the source policy and clears it on success', () => {
                const sourcePolicy = makeSourcePolicy();
                const targetPolicy = makeTargetPolicy();
                const sourcePolicyKey = `${ONYXKEYS.COLLECTION.POLICY}${SOURCE_POLICY_ID}` as const;

                const {failureData, successData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['overview'], {}, {}, {});

                const sourceFailure = failureData.find((entry) => entry.key === sourcePolicyKey && entry.onyxMethod === Onyx.METHOD.MERGE);
                expect(sourceFailure).toBeDefined();
                expect(getMergedPolicyPatch(sourceFailure)?.errors).toBeDefined();

                const sourceSuccess = successData.find((entry) => entry.key === sourcePolicyKey && entry.onyxMethod === Onyx.METHOD.MERGE);
                expect(sourceSuccess).toBeDefined();
                expect(getMergedPolicyPatch(sourceSuccess)?.errors).toBeNull();
            });
        });

        describe('customUnits preservation', () => {
            it('ignores null and deleted rates and strips source feedback when reusing a target rate', () => {
                // Given source and target rate tombstones alongside a matching rate with a failed source edit.
                const rate = {customUnitRateID: 'sourceRate', name: 'Default', rate: 67, currency: 'USD', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, errors: {old: 'Failed'}};
                const sourceUnit = {
                    customUnitID: 'sourceUnit',
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    rates: {kept: rate, deleted: {...rate, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
                    errors: {old: 'Failed'},
                };
                const targetUnit = {customUnitID: 'targetUnit', name: CONST.CUSTOM_UNITS.NAME_DISTANCE, rates: {targetRate: {...rate, customUnitRateID: 'targetRate'}}};
                Object.defineProperty(sourceUnit.rates, 'missing', {value: null, enumerable: true});
                Object.defineProperty(targetUnit.rates, 'missing', {value: null, enumerable: true});
                const source = makeSourcePolicy({customUnits: {sourceUnit}});
                const target = makeTargetPolicy({customUnits: {targetUnit}});

                // When distance rates are copied over an existing matching rate.
                const {optimisticData, failureData} = buildCopyPolicySettingsData(source, [target], ['distanceRates'], {}, {}, {});

                // Then the destination gets only live values under its own IDs and rollback preserves its original state.
                expect(getOptimisticPolicy(optimisticData)?.customUnits?.targetUnit).toEqual({
                    customUnitID: 'targetUnit',
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    rates: {targetRate: {customUnitRateID: 'targetRate', name: 'Default', rate: 67, currency: 'USD'}},
                });
                expect(getFailurePolicy(failureData)?.customUnits).toEqual(target.customUnits);
                expect(rate.errors).toEqual({old: 'Failed'});
            });
            const sourceDistanceUnit: CustomUnit = {
                customUnitID: '1000000000001',
                name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                rates: {SRC_RATE: {customUnitRateID: 'SRC_RATE', name: 'Default Rate', rate: 67, enabled: true, currency: 'USD'}},
            };
            const sourcePerDiemUnit: CustomUnit = {
                customUnitID: '1000000000002',
                name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                rates: {SRC_PD_RATE: {customUnitRateID: 'SRC_PD_RATE', name: 'NYC', rate: 100, enabled: true, currency: 'USD'}},
            };

            it("writes source rates under the target's existing unit and rate IDs when the names match", () => {
                const sourcePolicy = makeSourcePolicy({customUnits: {[sourceDistanceUnit.customUnitID]: sourceDistanceUnit}});
                const targetExistingDistanceID = '2000000000001';
                const targetPolicy = makeTargetPolicy({
                    customUnits: {
                        [targetExistingDistanceID]: {
                            customUnitID: targetExistingDistanceID,
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS},
                            rates: {
                                TGT_RATE: {customUnitRateID: 'TGT_RATE', name: 'Default Rate', rate: 0.55, enabled: true, currency: 'EUR'},
                                OLD: {customUnitRateID: 'OLD', name: 'Team offsite', rate: 0.3, enabled: true, currency: 'EUR'},
                            },
                        },
                    },
                });

                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['distanceRates'], {}, {}, {});

                const policy = getOptimisticPolicy(optimisticData);
                expect(policy?.customUnits).toBeDefined();
                expect(Object.keys(policy?.customUnits ?? {})).toEqual([targetExistingDistanceID]);
                expect(policy?.customUnits?.[targetExistingDistanceID]?.customUnitID).toBe(targetExistingDistanceID);
                // The source's 'Default Rate' lands on the target's rate ID, and the target's unmatched rate is dropped
                expect(policy?.customUnits?.[targetExistingDistanceID]?.rates).toEqual({
                    TGT_RATE: {...sourceDistanceUnit.rates.SRC_RATE, customUnitRateID: 'TGT_RATE'},
                });
                expect(policy?.pendingFields?.customUnits).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            });

            it("omits source rates the target has no rate of the same name for, so the server's IDs don't duplicate them", () => {
                const expiredGovernmentRate = {customUnitRateID: 'SRC_EXPIRED', name: '2026 US', rate: 72.5, enabled: true, currency: 'USD'};
                const activeGovernmentRate = {customUnitRateID: 'SRC_ACTIVE', name: 'Jul 1, 2026 US', rate: 76, enabled: true, currency: 'USD'};
                const sourcePolicy = makeSourcePolicy({
                    customUnits: {
                        [sourceDistanceUnit.customUnitID]: {
                            ...sourceDistanceUnit,
                            rates: {
                                SRC_DEFAULT: {customUnitRateID: 'SRC_DEFAULT', name: 'Default Rate', rate: 67, enabled: true, currency: 'USD'},
                                SRC_EXPIRED: expiredGovernmentRate,
                                SRC_ACTIVE: activeGovernmentRate,
                            },
                        },
                    },
                });
                const targetExistingDistanceID = '2000000000001';
                const targetPolicy = makeTargetPolicy({
                    customUnits: {
                        [targetExistingDistanceID]: {
                            customUnitID: targetExistingDistanceID,
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS},
                            rates: {TGT_DEFAULT: {customUnitRateID: 'TGT_DEFAULT', name: 'Default Rate', rate: 0.55, enabled: true, currency: 'EUR'}},
                        },
                    },
                });

                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['distanceRates'], {}, {}, {});

                const policy = getOptimisticPolicy(optimisticData);
                expect(Object.keys(policy?.customUnits?.[targetExistingDistanceID]?.rates ?? {})).toEqual(['TGT_DEFAULT']);
            });

            it('omits the distance unit entirely when the target has none, since Auth mints its ID', () => {
                const sourcePolicy = makeSourcePolicy({customUnits: {[sourceDistanceUnit.customUnitID]: sourceDistanceUnit}});
                const targetPolicy = makeTargetPolicy({customUnits: {}});

                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['distanceRates'], {}, {}, {});

                const policy = getOptimisticPolicy(optimisticData);
                expect(policy?.customUnits).toEqual({});
            });

            it("preserves target's existing per-diem unit ID independently of distance", () => {
                const sourcePolicy = makeSourcePolicy({
                    customUnits: {[sourceDistanceUnit.customUnitID]: sourceDistanceUnit, [sourcePerDiemUnit.customUnitID]: sourcePerDiemUnit},
                });
                const targetExistingDistanceID = '2000000000001';
                const targetExistingPerDiemID = '2000000000002';
                const targetPolicy = makeTargetPolicy({
                    customUnits: {
                        [targetExistingDistanceID]: {
                            customUnitID: targetExistingDistanceID,
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS},
                            rates: {TGT_RATE: {customUnitRateID: 'TGT_RATE', name: 'Default Rate', rate: 0.55, enabled: true, currency: 'EUR'}},
                        },
                        [targetExistingPerDiemID]: {
                            customUnitID: targetExistingPerDiemID,
                            name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                            attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                            rates: {TGT_PD_RATE: {customUnitRateID: 'TGT_PD_RATE', name: 'NYC', rate: 85, enabled: true, currency: 'EUR'}},
                        },
                    },
                });

                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['distanceRates', 'perDiem'], {}, {}, {});

                const policy = getOptimisticPolicy(optimisticData);
                expect(Object.keys(policy?.customUnits ?? {}).sort()).toEqual([targetExistingDistanceID, targetExistingPerDiemID].sort());
                expect(policy?.customUnits?.[targetExistingDistanceID]?.rates).toEqual({TGT_RATE: {...sourceDistanceUnit.rates.SRC_RATE, customUnitRateID: 'TGT_RATE'}});
                expect(policy?.customUnits?.[targetExistingPerDiemID]?.rates).toEqual({TGT_PD_RATE: {...sourcePerDiemUnit.rates.SRC_PD_RATE, customUnitRateID: 'TGT_PD_RATE'}});
            });
        });

        describe('multiple target policies', () => {
            it('produces optimistic and failure updates for each target', () => {
                const targetA = makeTargetPolicy({id: 'TARGET_A'});
                const targetB = makeTargetPolicy({id: 'TARGET_B'});
                const policyKeyA = `${ONYXKEYS.COLLECTION.POLICY}TARGET_A` as const;
                const policyKeyB = `${ONYXKEYS.COLLECTION.POLICY}TARGET_B` as const;

                const {optimisticData, failureData, successData} = buildCopyPolicySettingsData(makeSourcePolicy(), [targetA, targetB], ['overview'], {}, {}, {});

                const optimisticSets = optimisticData.filter((u) => u.onyxMethod === Onyx.METHOD.SET && (u.key === policyKeyA || u.key === policyKeyB));
                expect(optimisticSets).toHaveLength(2);

                const failureSets = failureData.filter((u) => u.onyxMethod === Onyx.METHOD.SET && (u.key === policyKeyA || u.key === policyKeyB));
                expect(failureSets).toHaveLength(2);

                const successMerges = successData.filter((u) => u.onyxMethod === Onyx.METHOD.MERGE && (u.key === policyKeyA || u.key === policyKeyB));
                expect(successMerges).toHaveLength(2);
            });

            it('produces category SET updates for each target when categories selected', () => {
                const targetA = makeTargetPolicy({id: 'TARGET_A'});
                const targetB = makeTargetPolicy({id: 'TARGET_B'});
                const catKeyA = `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}TARGET_A` as const;
                const catKeyB = `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}TARGET_B` as const;
                const sourceCategories: PolicyCategories = {Food: {name: 'Food', enabled: true, areCommentsRequired: false}};

                const {optimisticData} = buildCopyPolicySettingsData(makeSourcePolicy(), [targetA, targetB], ['categories'], {[SOURCE_CATEGORIES_KEY]: sourceCategories}, {}, {});

                expect(optimisticData.find((u) => u.key === catKeyA && u.onyxMethod === Onyx.METHOD.SET)?.value).toEqual(sourceCategories);
                expect(optimisticData.find((u) => u.key === catKeyB && u.onyxMethod === Onyx.METHOD.SET)?.value).toEqual(sourceCategories);
            });
        });

        describe('COPY_POLICY_SETTINGS lifecycle key', () => {
            it("sets currentStep='loading' optimistically and nulls it on failure", () => {
                const {optimisticData, failureData, successData} = buildCopyPolicySettingsData(makeSourcePolicy(), [makeTargetPolicy()], ['overview'], {}, {}, {});

                const optLifecycle = optimisticData.find((u) => u.key === ONYXKEYS.COPY_POLICY_SETTINGS);
                const failLifecycle = failureData.find((u) => u.key === ONYXKEYS.COPY_POLICY_SETTINGS);
                const successLifecycle = successData.find((u) => u.key === ONYXKEYS.COPY_POLICY_SETTINGS);

                expect(getCopyPolicySettingsStep(optLifecycle)?.currentStep).toBe(CONST.POLICY.COPY_SETTINGS_MODAL_STEP.LOADING);
                expect(getCopyPolicySettingsStep(failLifecycle)?.currentStep).toBeNull();
                // Success leaves currentStep alone — the backend transitions it to 'complete' via NVP.
                expect(successLifecycle).toBeUndefined();
            });

            it("sets currentStep='complete' optimistically when offline and still patches the target", () => {
                // Given the admin starts the copy while offline, so the copy request isn't processed until they reconnect
                const sourcePolicy = makeSourcePolicy();
                const targetPolicy = makeTargetPolicy();

                // When the copy data is built for the offline case
                const {optimisticData, failureData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['overview'], {}, {}, {}, true);
                const policy = getOptimisticPolicy(optimisticData);

                // Then the modal skips the endless spinner and opens on the Concierge notification step
                expect(getCopyPolicySettingsStep(optimisticData.find((u) => u.key === ONYXKEYS.COPY_POLICY_SETTINGS))?.currentStep).toBe(CONST.POLICY.COPY_SETTINGS_MODAL_STEP.COMPLETE);
                // Then the target is still updated optimistically and failure still resets the step
                expect(policy?.description).toBe(sourcePolicy.description);
                expect(policy?.pendingFields?.description).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                expect(getCopyPolicySettingsStep(failureData.find((u) => u.key === ONYXKEYS.COPY_POLICY_SETTINGS))?.currentStep).toBeNull();
            });

            it("keeps currentStep='loading' when online", () => {
                // Given the admin starts the copy while online
                // When the copy data is built for the online case
                const {optimisticData} = buildCopyPolicySettingsData(makeSourcePolicy(), [makeTargetPolicy()], ['overview'], {}, {}, {}, false);

                // Then the modal shows the progress spinner and waits for the server to report the result
                expect(getCopyPolicySettingsStep(optimisticData.find((u) => u.key === ONYXKEYS.COPY_POLICY_SETTINGS))?.currentStep).toBe(CONST.POLICY.COPY_SETTINGS_MODAL_STEP.LOADING);
            });
        });

        describe('simulated Onyx state transitions', () => {
            it('optimistic SET replaces nested address completely (no deep-merge artifacts)', () => {
                const sourcePolicy = makeSourcePolicy({address: {addressStreet: '1 Src St', city: 'NYC', country: 'US', state: 'NY', zipCode: '10001'}});
                const targetPolicy = makeTargetPolicy({address: {addressStreet: '2 Tgt Ave', city: 'Berlin', country: 'DE', state: 'BE', zipCode: '10115'}});

                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['overview'], {}, {}, {});
                const policy = getOptimisticPolicy(optimisticData);

                expect(policy?.address).toEqual(sourcePolicy.address);
                expect(policy?.address).not.toHaveProperty('extraField');
            });

            it('target with extra custom unit rates — optimistic overwrites cleanly via SET', () => {
                const sourceDistanceUnit: CustomUnit = {
                    customUnitID: '1000000000001',
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                    rates: {NEW_RATE: {customUnitRateID: 'NEW_RATE', name: 'Default Rate', rate: 67, enabled: true, currency: 'USD'}},
                };
                const targetDistanceUnit: CustomUnit = {
                    customUnitID: '2000000000001',
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS},
                    rates: {
                        OLD_RATE_A: {customUnitRateID: 'OLD_RATE_A', name: 'Default Rate', rate: 0.55, enabled: true, currency: 'EUR'},
                        OLD_RATE_B: {customUnitRateID: 'OLD_RATE_B', name: 'Team offsite', rate: 0.3, enabled: false, currency: 'EUR'},
                    },
                };

                const sourcePolicy = makeSourcePolicy({customUnits: {[sourceDistanceUnit.customUnitID]: sourceDistanceUnit}});
                const targetPolicy = makeTargetPolicy({customUnits: {[targetDistanceUnit.customUnitID]: targetDistanceUnit}});

                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['distanceRates'], {}, {}, {});
                const policy = getOptimisticPolicy(optimisticData);

                // The optimistic unit is keyed by target's existing ID and carries only the name-matched rate,
                // under the target's rate ID, with the source's values
                const optimisticUnit = policy?.customUnits?.[targetDistanceUnit.customUnitID];
                expect(optimisticUnit?.rates).toEqual({OLD_RATE_A: {...sourceDistanceUnit.rates.NEW_RATE, customUnitRateID: 'OLD_RATE_A'}});
                expect(optimisticUnit?.rates).not.toHaveProperty('NEW_RATE');
                expect(optimisticUnit?.rates).not.toHaveProperty('OLD_RATE_B');
            });

            it('failure SET fully restores target — newly-added custom unit IDs are removed', () => {
                const sourceDistanceUnit: CustomUnit = {
                    customUnitID: '1000000000001',
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                    rates: {R1: {customUnitRateID: 'R1', name: 'IRS', rate: 67, enabled: true, currency: 'USD'}},
                };
                const sourcePolicy = makeSourcePolicy({customUnits: {[sourceDistanceUnit.customUnitID]: sourceDistanceUnit}});
                const targetPolicy = makeTargetPolicy({customUnits: {}});

                const {failureData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['distanceRates'], {}, {}, {});
                const policy = getFailurePolicy(failureData);

                // Failure restores the full original target — which had no customUnits
                expect(policy?.customUnits).toEqual({});
            });

            it('copies units.time and pending fields for timeTracking', () => {
                const sourcePolicy = makeSourcePolicy({
                    units: {time: {enabled: true, rate: 75}},
                });
                const targetPolicy = makeTargetPolicy({
                    units: {time: {enabled: false, rate: 10}},
                });

                const {optimisticData, successData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['timeTracking'], {}, {}, {});

                const policy = getOptimisticPolicy(optimisticData);
                expect(policy?.units?.time).toEqual({enabled: true, rate: 75});
                expect(policy?.pendingFields?.isTimeTrackingEnabled).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                expect(policy?.pendingFields?.timeTrackingDefaultRate).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

                const successPatch = getMergedPolicyPatch(successData.find((update) => update.key === POLICY_KEY && update.onyxMethod === Onyx.METHOD.MERGE));
                expect(successPatch?.pendingFields?.isTimeTrackingEnabled).toBeNull();
                expect(successPatch?.pendingFields?.timeTrackingDefaultRate).toBeNull();
            });

            it('target with nested keys not in source — after optimistic, selected fields match source', () => {
                const sourcePolicy = makeSourcePolicy({
                    tax: {trackingEnabled: true},
                });
                const targetPolicy = makeTargetPolicy({
                    tax: {trackingEnabled: false},
                });

                const {optimisticData} = buildCopyPolicySettingsData(sourcePolicy, [targetPolicy], ['taxes'], {}, {}, {});
                const policy = getOptimisticPolicy(optimisticData);

                expect(policy?.tax).toEqual(sourcePolicy.tax);
            });

            it('successData clears errors on target policies after retry-success', () => {
                const targetPolicy = makeTargetPolicy();
                const {successData} = buildCopyPolicySettingsData(makeSourcePolicy(), [targetPolicy], ['overview', 'currency'], {}, {}, {});

                const targetSuccess = successData.find((entry) => entry.key === POLICY_KEY && entry.onyxMethod === Onyx.METHOD.MERGE);
                const successPatch = getMergedPolicyPatch(targetSuccess);

                expect(successPatch?.errors).toBeNull();
                expect(successPatch?.pendingFields?.outputCurrency).toBeNull();
                expect(successPatch?.pendingFields?.address).toBeNull();
            });
        });
    });

    describe('copyPolicySettings', () => {
        beforeEach(() => {
            jest.clearAllMocks();
        });

        it('queues the Concierge notification after the copy request when offline', () => {
            // Given the admin starts the copy while offline
            // When the copy is requested
            copyPolicySettings(makeSourcePolicy(), [makeTargetPolicy()], ['overview'], {}, {}, {}, true);

            // Then the notification is queued after the copy, the same as choosing "Let me know when it's done", so Concierge reports the result after reconnecting
            const commands = jest.mocked(write).mock.calls.map(([command]) => command);
            expect(commands).toEqual([WRITE_COMMANDS.COPY_POLICY_SETTINGS, WRITE_COMMANDS.COPY_POLICY_SETTINGS_NOTIFY]);
            expect(jest.mocked(write).mock.calls.at(1)?.at(1)).toEqual({shouldOnlyNotifyOnFailure: false});
        });

        it('does not queue the Concierge notification when online', () => {
            // Given the admin starts the copy while online
            // When the copy is requested
            copyPolicySettings(makeSourcePolicy(), [makeTargetPolicy()], ['overview'], {}, {}, {}, false);

            // Then only the copy request is sent, because the admin can still choose to wait or ask Concierge from the progress modal
            const commands = jest.mocked(write).mock.calls.map(([command]) => command);
            expect(commands).toEqual([WRITE_COMMANDS.COPY_POLICY_SETTINGS]);
        });
    });
});
