import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import type PolicyData from '@hooks/usePolicyData/types';

import {getImportFailedFinalModal} from '@libs/actions/ImportSpreadsheet';
import * as API from '@libs/API';
import type {
    CreateWorkspaceCategoriesParams,
    DeleteWorkspaceCategoriesParams,
    EnablePolicyCategoriesParams,
    GetPolicyCategoriesParams,
    OpenPolicyCategoriesPageParams,
    RemovePolicyCategoryItemizedReceiptsRequiredParams,
    RemovePolicyCategoryReceiptsRequiredParams,
    RenameWorkspaceCategoriesParams,
    SetPolicyAutoCategorizeNewExpensesParams,
    SetPolicyCategoryApproverParams,
    SetPolicyCategoryAttendeesRequiredParams,
    SetPolicyCategoryDescriptionRequiredParams,
    SetPolicyCategoryItemizedReceiptsRequiredParams,
    SetPolicyCategoryMaxAmountParams,
    SetPolicyCategoryReceiptsAndItemizedReceiptRequiredParams,
    SetPolicyCategoryReceiptsRequiredParams,
    SetPolicyCategoryMemberVisibilityParams,
    SetPolicyMemberCategoryVisibilityParams,
    SetPolicyShowCategoryGLCodesParams,
    SetWorkspaceCategoriesEnabledParams,
    SetWorkspaceCategoryDescriptionHintParams,
    UpdatePolicyCategoryGLCodeParams,
    UpdatePolicyCategoryPayrollCodeParams,
    SetWorkspaceRequiresCategoryParams,
} from '@libs/API/parameters';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import * as ApiUtils from '@libs/ApiUtils';
import * as CategoryUtils from '@libs/CategoryUtils';
import * as CurrencyUtils from '@libs/CurrencyUtils';
import * as ErrorUtils from '@libs/ErrorUtils';
import fileDownload from '@libs/fileDownload';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import Log from '@libs/Log';
import enhanceParameters from '@libs/Network/enhanceParameters';
import {isOptionEnabled} from '@libs/OptionsListUtils';
// eslint-disable-next-line no-restricted-imports - required categories only apply to Collect and Control, which are the paid group plans
import {goBackWhenEnableFeature, isPaidGroupPolicy, removePendingFieldsFromCustomUnit} from '@libs/PolicyUtils';
import {pushTransactionAutoSelectionsOnyxData, pushTransactionViolationsOnyxData} from '@libs/ReportUtils';
import {buildRequireFieldRuleOnyxData} from '@libs/RequireFieldRuleUtils';
import type {RequireFieldRuleChange} from '@libs/RequireFieldRuleUtils';

import type {OnboardingTaskCompletionOnyxData} from '@userActions/Task';
import {getFinishOnboardingTaskOnyxData, withReviewWorkspaceSettingsTaskData} from '@userActions/Task';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyCategories, PolicyCategory, PolicyEmployee, PolicyEmployeeList, Report, ReportAction, Rule} from '@src/types/onyx';
import type {ImportFinalModal} from '@src/types/onyx/ImportedSpreadsheet';
import type {ApprovalRule, CustomUnit, MccGroup} from '@src/types/onyx/Policy';
import type {PolicyCategoryExpenseLimitType} from '@src/types/onyx/PolicyCategory';
import type {OnyxData} from '@src/types/onyx/Request';
import type {RequireFieldActionField} from '@src/types/onyx/RequireFieldRules';

import type {NullishDeep, OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';
import type {PartialDeep} from 'type-fest';

import lodashCloneDeep from 'lodash/cloneDeep';
import Onyx from 'react-native-onyx';

import {buildOptimisticPolicyCategories} from './OptimisticPolicyCategoriesAndMccGroups';
import {buildPolicyDataLoadingStateOnyxData} from './PolicyDataLoadingState';

type CreatePolicyCategoryParams = {
    policyID: string;
    categoryName: string;
    isSetupCategoriesTaskParentReportArchived: boolean;
    setupCategoryTaskReport: OnyxEntry<Report>;
    setupCategoryTaskParentReport: OnyxEntry<Report>;
    currentUserAccountID: number;
    hasOutstandingChildTask: boolean;
    parentReportAction: OnyxEntry<ReportAction>;
    setupCategoriesAndTagsTaskReport?: OnyxEntry<Report>;
    setupCategoriesAndTagsTaskParentReport?: OnyxEntry<Report>;
    isSetupCategoriesAndTagsTaskParentReportArchived?: boolean;
    setupCategoriesAndTagsHasOutstandingChildTask?: boolean;
    setupCategoriesAndTagsParentReportAction?: OnyxEntry<ReportAction>;
    policyHasTags?: boolean;
    reviewWorkspaceSettingsTaskData?: OnboardingTaskCompletionOnyxData;
};

type SetWorkspaceCategoryEnabledParams = {
    policyData: PolicyData;
    categoriesToUpdate: Record<string, {name: string; enabled: boolean}>;
    isSetupCategoriesTaskParentReportArchived: boolean;
    setupCategoryTaskReport: OnyxEntry<Report>;
    setupCategoryTaskParentReport: OnyxEntry<Report>;
    currentUserAccountID: number;
    hasOutstandingChildTask: boolean;
    parentReportAction: OnyxEntry<ReportAction> | undefined;
    setupCategoriesAndTagsTaskReport?: OnyxEntry<Report>;
    setupCategoriesAndTagsTaskParentReport?: OnyxEntry<Report>;
    isSetupCategoriesAndTagsTaskParentReportArchived?: boolean;
    setupCategoriesAndTagsHasOutstandingChildTask?: boolean;
    setupCategoriesAndTagsParentReportAction?: OnyxEntry<ReportAction>;
    policyHasTags?: boolean;
    isVendorMatchingBetaEnabled: boolean | undefined;
    reviewWorkspaceSettingsTaskData?: OnboardingTaskCompletionOnyxData;
};

function appendSetupCategoriesOnboardingData(
    onyxData: OnyxData<
        | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES
        | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES_DRAFT
        | typeof ONYXKEYS.COLLECTION.REPORT
        | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
        | typeof ONYXKEYS.COLLECTION.TRANSACTION
        | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
    >,
    setupCategoryTaskReport: OnyxEntry<Report>,
    setupCategoryTaskParentReport: OnyxEntry<Report>,
    isSetupCategoriesTaskParentReportArchived: boolean,
    currentUserAccountID: number,
    hasOutstandingChildTask: boolean,
    parentReportAction: OnyxEntry<ReportAction> | undefined,
) {
    const finishOnboardingTaskData = getFinishOnboardingTaskOnyxData(
        setupCategoryTaskReport,
        setupCategoryTaskParentReport,
        isSetupCategoriesTaskParentReportArchived,
        currentUserAccountID,
        hasOutstandingChildTask,
        parentReportAction,
        // delegateEmail: will be threaded in PR 16; buildOptimisticTaskReportAction falls back to module-level Onyx.connect value (https://github.com/Expensify/App/issues/66425)
        undefined,
    );
    onyxData.optimisticData?.push(...(finishOnboardingTaskData.optimisticData ?? []));
    onyxData.successData?.push(...(finishOnboardingTaskData.successData ?? []));
    onyxData.failureData?.push(...(finishOnboardingTaskData.failureData ?? []));
    return onyxData;
}

/**
 * Picks the right translation key for an import result. The four cases (neither, added only, updated
 * only, both) live here rather than in the translation files so each key carries a single `count` and
 * can be pluralized per locale -- a translation function receiving two independent counts cannot be.
 */
function getImportCategoriesFinalModal({added, updated}: {added: number; updated: number}): ImportFinalModal {
    const titleKey = 'spreadsheet.importSuccessfulTitle' as const;

    if (!added && !updated) {
        return {titleKey, promptKey: 'spreadsheet.importCategoriesNoneAddedOrUpdated'};
    }

    if (added && updated) {
        return {titleKey, promptKey: 'spreadsheet.importCategoriesAddedAndUpdated', promptKeyParams: {added, updated}};
    }

    if (added) {
        return {titleKey, promptKey: 'spreadsheet.importCategoriesAdded', promptKeyParams: {count: added}};
    }

    return {titleKey, promptKey: 'spreadsheet.importCategoriesUpdated', promptKeyParams: {count: updated}};
}

function openPolicyCategoriesPage(policyID: string) {
    if (!policyID) {
        Log.warn('openPolicyCategoriesPage invalid params', {policyID});
        return;
    }

    const params: OpenPolicyCategoriesPageParams = {
        policyID,
    };

    API.read(READ_COMMANDS.OPEN_POLICY_CATEGORIES_PAGE, params);
}

function getPolicyCategories(policyID: string) {
    if (!policyID || policyID === '-1' || policyID === CONST.POLICY.ID_FAKE) {
        Log.warn('GetPolicyCategories invalid params', {policyID});
        return;
    }

    const params: GetPolicyCategoriesParams = {
        policyID,
    };

    API.read(READ_COMMANDS.GET_POLICY_CATEGORIES, params, buildPolicyDataLoadingStateOnyxData(ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE, policyID));
}

function setWorkspaceCategoryEnabled({
    policyData,
    categoriesToUpdate,
    isSetupCategoriesTaskParentReportArchived,
    setupCategoryTaskReport,
    setupCategoryTaskParentReport,
    currentUserAccountID,
    hasOutstandingChildTask,
    parentReportAction,
    setupCategoriesAndTagsTaskReport,
    setupCategoriesAndTagsTaskParentReport,
    isSetupCategoriesAndTagsTaskParentReportArchived,
    setupCategoriesAndTagsHasOutstandingChildTask,
    setupCategoriesAndTagsParentReportAction,
    policyHasTags,
    isVendorMatchingBetaEnabled,
    reviewWorkspaceSettingsTaskData = {},
}: SetWorkspaceCategoryEnabledParams) {
    const policyID = policyData.policy?.id;
    const policyCategoriesOptimisticData: PolicyCategories = {};
    const policyCategoriesSuccessData: PartialDeep<PolicyCategories> = {};
    const policyCategoriesFailureData: PartialDeep<PolicyCategories> = {};
    for (const [categoryName, categoryUpdate] of Object.entries(categoriesToUpdate)) {
        policyCategoriesOptimisticData[categoryName] = {
            ...categoryUpdate,
            errors: null,
            pendingFields: {enabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
        };
        policyCategoriesSuccessData[categoryName] = {
            errors: null,
            pendingFields: {enabled: null},
            pendingAction: null,
        };
        policyCategoriesFailureData[categoryName] = {
            enabled: policyData.categories[categoryName]?.enabled,
            errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.categories.updateFailureMessage'),
            pendingFields: {enabled: null},
            pendingAction: null,
        };
    }

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: policyCategoriesOptimisticData,
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: policyCategoriesSuccessData,
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: policyCategoriesFailureData,
            },
        ],
    };

    const autoSelections = pushTransactionAutoSelectionsOnyxData(onyxData, policyData, {}, policyCategoriesOptimisticData);

    pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, {}, policyCategoriesOptimisticData, {}, autoSelections);
    appendSetupCategoriesOnboardingData(
        onyxData,
        setupCategoryTaskReport,
        setupCategoryTaskParentReport,
        isSetupCategoriesTaskParentReportArchived,
        currentUserAccountID,
        hasOutstandingChildTask,
        parentReportAction,
    );

    if (setupCategoriesAndTagsTaskReport && policyHasTags) {
        appendSetupCategoriesOnboardingData(
            onyxData,
            setupCategoriesAndTagsTaskReport,
            setupCategoriesAndTagsTaskParentReport,
            isSetupCategoriesAndTagsTaskParentReportArchived ?? false,
            currentUserAccountID,
            setupCategoriesAndTagsHasOutstandingChildTask ?? false,
            setupCategoriesAndTagsParentReportAction,
        );
    }

    const parameters: SetWorkspaceCategoriesEnabledParams = {
        policyID,
        categories: JSON.stringify(Object.values(categoriesToUpdate)),
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.SET_WORKSPACE_CATEGORIES_ENABLED, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

/**
 * The rule change a receipt amount stands for. The placeholder amount the legacy commands use for "never require" is the
 * waive, and any other amount is the threshold the requirement starts from.
 */
function buildReceiptRequireFieldRuleChange(field: RequireFieldActionField, maxAmount: number): RequireFieldRuleChange {
    if (maxAmount === CONST.DISABLED_MAX_EXPENSE_VALUE) {
        return {field, value: false};
    }

    return {field, value: true, amountThreshold: maxAmount};
}

/**
 * Adds the rule writes that keep the rules collection in step with a per-category command.
 *
 * The field requirement rows are built from the rules, so a command that only wrote `policyCategories_` would
 * leave them at their old values until the server answered.
 */
function withRequireFieldRuleOnyxData(
    onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES>,
    ruleOnyxData: OnyxData<typeof ONYXKEYS.COLLECTION.RULE>,
): OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES | typeof ONYXKEYS.COLLECTION.RULE> {
    return {
        ...onyxData,
        optimisticData: [...(onyxData.optimisticData ?? []), ...(ruleOnyxData.optimisticData ?? [])],
        successData: [...(onyxData.successData ?? []), ...(ruleOnyxData.successData ?? [])],
        failureData: [...(onyxData.failureData ?? []), ...(ruleOnyxData.failureData ?? [])],
    };
}

function setPolicyCategoryDescriptionRequired(
    policyID: string,
    categoryName: string,
    areCommentsRequired: boolean,
    policyCategories: PolicyCategories = {},
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
    rules?: OnyxCollection<Rule>,
) {
    const policyCategoryToUpdate = policyCategories?.[categoryName];
    const originalAreCommentsRequired = policyCategoryToUpdate?.areCommentsRequired;
    const isRemoving = !areCommentsRequired;
    const optimisticCategoryData = isRemoving
        ? {
              pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
              pendingFields: {
                  areCommentsRequired: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
              },
              areCommentsRequired: originalAreCommentsRequired,
          }
        : {
              pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
              pendingFields: {
                  areCommentsRequired: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
              },
              areCommentsRequired,
          };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: optimisticCategoryData,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        pendingAction: null,
                        pendingFields: {
                            areCommentsRequired: null,
                        },
                        areCommentsRequired,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                        pendingAction: null,
                        pendingFields: {
                            areCommentsRequired: null,
                        },
                        areCommentsRequired: originalAreCommentsRequired,
                    },
                },
            },
        ],
    };

    const parameters: SetPolicyCategoryDescriptionRequiredParams = {
        policyID,
        categoryName,
        areCommentsRequired,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    const requireFieldRuleOnyxData = buildRequireFieldRuleOnyxData({
        rulesCollection: rules,
        policyID,
        categoryName,
        policyCategories,
        changes: [{field: CONST.RULES.REQUIRE_FIELD.FIELD.COMMENT, value: areCommentsRequired ? true : undefined}],
    });

    API.write(
        WRITE_COMMANDS.SET_POLICY_CATEGORY_DESCRIPTION_REQUIRED,
        parameters,
        withReviewWorkspaceSettingsTaskData(withRequireFieldRuleOnyxData(onyxData, requireFieldRuleOnyxData), reviewWorkspaceSettingsTaskData),
    );
}

function setPolicyCategoryReceiptsRequired(
    policyData: PolicyData,
    categoryName: string,
    maxAmountNoReceipt: number,
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
    rules?: OnyxCollection<Rule>,
) {
    const policyID = policyData.policy?.id;
    const originalMaxAmountNoReceipt = policyData.categories[categoryName]?.maxAmountNoReceipt;
    const policyCategoriesOptimisticData = {
        [categoryName]: {
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            pendingFields: {
                maxAmountNoReceipt: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
            maxAmountNoReceipt,
        },
    };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: policyCategoriesOptimisticData,
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        pendingAction: null,
                        pendingFields: {
                            maxAmountNoReceipt: null,
                        },
                        maxAmountNoReceipt,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                        pendingAction: null,
                        pendingFields: {
                            maxAmountNoReceipt: null,
                        },
                        maxAmountNoReceipt: originalMaxAmountNoReceipt,
                    },
                },
            },
        ],
    };

    pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, {}, policyCategoriesOptimisticData);

    const parameters: SetPolicyCategoryReceiptsRequiredParams = {
        policyID,
        categoryName,
        maxExpenseAmountNoReceipt: maxAmountNoReceipt,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    const requireFieldRuleOnyxData = buildRequireFieldRuleOnyxData({
        rulesCollection: rules,
        policyID,
        categoryName,
        policyCategories: policyData.categories,
        policyCurrency: policyData.policy?.outputCurrency ?? CONST.CURRENCY.USD,
        changes: [buildReceiptRequireFieldRuleChange(CONST.RULES.REQUIRE_FIELD.FIELD.RECEIPT, maxAmountNoReceipt)],
    });

    API.write(
        WRITE_COMMANDS.SET_POLICY_CATEGORY_RECEIPTS_REQUIRED,
        parameters,
        withReviewWorkspaceSettingsTaskData(withRequireFieldRuleOnyxData(onyxData, requireFieldRuleOnyxData), reviewWorkspaceSettingsTaskData),
    );
}

function removePolicyCategoryReceiptsRequired(
    policyData: PolicyData,
    categoryName: string,
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
    rules?: OnyxCollection<Rule>,
) {
    const policyID = policyData.policy?.id;
    const originalMaxAmountNoReceipt = policyData.categories[categoryName]?.maxAmountNoReceipt;
    const policyCategoriesOptimisticData = {
        [categoryName]: {
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            pendingFields: {
                maxAmountNoReceipt: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            },
            maxAmountNoReceipt: originalMaxAmountNoReceipt,
        },
    };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: policyCategoriesOptimisticData,
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        pendingAction: null,
                        pendingFields: {
                            maxAmountNoReceipt: null,
                        },
                        maxAmountNoReceipt: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                        pendingAction: null,
                        pendingFields: {
                            maxAmountNoReceipt: null,
                        },
                        maxAmountNoReceipt: originalMaxAmountNoReceipt,
                    },
                },
            },
        ],
    };

    pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, {}, policyCategoriesOptimisticData);

    const parameters: RemovePolicyCategoryReceiptsRequiredParams = {
        policyID,
        categoryName,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    const requireFieldRuleOnyxData = buildRequireFieldRuleOnyxData({
        rulesCollection: rules,
        policyID,
        categoryName,
        policyCategories: policyData.categories,
        policyCurrency: policyData.policy?.outputCurrency ?? CONST.CURRENCY.USD,
        changes: [{field: CONST.RULES.REQUIRE_FIELD.FIELD.RECEIPT}],
    });

    API.write(
        WRITE_COMMANDS.REMOVE_POLICY_CATEGORY_RECEIPTS_REQUIRED,
        parameters,
        withReviewWorkspaceSettingsTaskData(withRequireFieldRuleOnyxData(onyxData, requireFieldRuleOnyxData), reviewWorkspaceSettingsTaskData),
    );
}

function setPolicyCategoryItemizedReceiptsRequired(
    policyData: PolicyData,
    categoryName: string,
    maxAmountNoItemizedReceipt: number,
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
    rules?: OnyxCollection<Rule>,
) {
    const policyID = policyData.policy?.id;
    const originalMaxAmountNoItemizedReceipt = policyData.categories[categoryName]?.maxAmountNoItemizedReceipt;
    const policyCategoriesOptimisticData = {
        [categoryName]: {
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            pendingFields: {
                maxAmountNoItemizedReceipt: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
            maxAmountNoItemizedReceipt,
        },
    };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: policyCategoriesOptimisticData,
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        pendingAction: null,
                        pendingFields: {
                            maxAmountNoItemizedReceipt: null,
                        },
                        maxAmountNoItemizedReceipt,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                        pendingAction: null,
                        pendingFields: {
                            maxAmountNoItemizedReceipt: null,
                        },
                        maxAmountNoItemizedReceipt: originalMaxAmountNoItemizedReceipt,
                    },
                },
            },
        ],
    };

    pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, {}, policyCategoriesOptimisticData);

    const parameters: SetPolicyCategoryItemizedReceiptsRequiredParams = {
        policyID,
        categoryName,
        maxExpenseAmountNoItemizedReceipt: maxAmountNoItemizedReceipt,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    const requireFieldRuleOnyxData = buildRequireFieldRuleOnyxData({
        rulesCollection: rules,
        policyID,
        categoryName,
        policyCategories: policyData.categories,
        policyCurrency: policyData.policy?.outputCurrency ?? CONST.CURRENCY.USD,
        changes: [buildReceiptRequireFieldRuleChange(CONST.RULES.REQUIRE_FIELD.FIELD.ITEMIZED_RECEIPT, maxAmountNoItemizedReceipt)],
    });

    API.write(
        WRITE_COMMANDS.SET_POLICY_CATEGORY_ITEMIZED_RECEIPTS_REQUIRED,
        parameters,
        withReviewWorkspaceSettingsTaskData(withRequireFieldRuleOnyxData(onyxData, requireFieldRuleOnyxData), reviewWorkspaceSettingsTaskData),
    );
}

function removePolicyCategoryItemizedReceiptsRequired(
    policyData: PolicyData,
    categoryName: string,
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
    rules?: OnyxCollection<Rule>,
) {
    const policyID = policyData.policy?.id;
    const originalMaxAmountNoItemizedReceipt = policyData.categories[categoryName]?.maxAmountNoItemizedReceipt;
    const policyCategoriesOptimisticData = {
        [categoryName]: {
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            pendingFields: {
                maxAmountNoItemizedReceipt: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            },
            maxAmountNoItemizedReceipt: originalMaxAmountNoItemizedReceipt,
        },
    };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: policyCategoriesOptimisticData,
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        pendingAction: null,
                        pendingFields: {
                            maxAmountNoItemizedReceipt: null,
                        },
                        maxAmountNoItemizedReceipt: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                        pendingAction: null,
                        pendingFields: {
                            maxAmountNoItemizedReceipt: null,
                        },
                        maxAmountNoItemizedReceipt: originalMaxAmountNoItemizedReceipt,
                    },
                },
            },
        ],
    };

    pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, {}, policyCategoriesOptimisticData);

    const parameters: RemovePolicyCategoryItemizedReceiptsRequiredParams = {
        policyID,
        categoryName,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    const requireFieldRuleOnyxData = buildRequireFieldRuleOnyxData({
        rulesCollection: rules,
        policyID,
        categoryName,
        policyCategories: policyData.categories,
        policyCurrency: policyData.policy?.outputCurrency ?? CONST.CURRENCY.USD,
        changes: [{field: CONST.RULES.REQUIRE_FIELD.FIELD.ITEMIZED_RECEIPT}],
    });

    API.write(
        WRITE_COMMANDS.REMOVE_POLICY_CATEGORY_ITEMIZED_RECEIPTS_REQUIRED,
        parameters,
        withReviewWorkspaceSettingsTaskData(withRequireFieldRuleOnyxData(onyxData, requireFieldRuleOnyxData), reviewWorkspaceSettingsTaskData),
    );
}

function setPolicyCategoryReceiptsAndItemizedReceiptRequired(
    policyData: PolicyData,
    categoryName: string,
    maxAmountNoReceipt: number,
    maxAmountNoItemizedReceipt: number,
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
    rules?: OnyxCollection<Rule>,
) {
    const policyID = policyData.policy?.id;
    const originalMaxAmountNoReceipt = policyData.categories[categoryName]?.maxAmountNoReceipt;
    const originalMaxAmountNoItemizedReceipt = policyData.categories[categoryName]?.maxAmountNoItemizedReceipt;
    const policyCategoriesOptimisticData = {
        [categoryName]: {
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            pendingFields: {
                maxAmountNoReceipt: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                maxAmountNoItemizedReceipt: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
            maxAmountNoReceipt,
            maxAmountNoItemizedReceipt,
        },
    };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: policyCategoriesOptimisticData,
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        pendingAction: null,
                        pendingFields: {
                            maxAmountNoReceipt: null,
                            maxAmountNoItemizedReceipt: null,
                        },
                        maxAmountNoReceipt,
                        maxAmountNoItemizedReceipt,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                        pendingAction: null,
                        pendingFields: {
                            maxAmountNoReceipt: null,
                            maxAmountNoItemizedReceipt: null,
                        },
                        maxAmountNoReceipt: originalMaxAmountNoReceipt,
                        maxAmountNoItemizedReceipt: originalMaxAmountNoItemizedReceipt,
                    },
                },
            },
        ],
    };

    pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, {}, policyCategoriesOptimisticData);

    const parameters: SetPolicyCategoryReceiptsAndItemizedReceiptRequiredParams = {
        policyID,
        categoryName,
        maxExpenseAmountNoReceipt: maxAmountNoReceipt,
        maxExpenseAmountNoItemizedReceipt: maxAmountNoItemizedReceipt,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    const requireFieldRuleOnyxData = buildRequireFieldRuleOnyxData({
        rulesCollection: rules,
        policyID,
        categoryName,
        policyCategories: policyData.categories,
        policyCurrency: policyData.policy?.outputCurrency ?? CONST.CURRENCY.USD,
        changes: [
            buildReceiptRequireFieldRuleChange(CONST.RULES.REQUIRE_FIELD.FIELD.RECEIPT, maxAmountNoReceipt),
            buildReceiptRequireFieldRuleChange(CONST.RULES.REQUIRE_FIELD.FIELD.ITEMIZED_RECEIPT, maxAmountNoItemizedReceipt),
        ],
    });

    API.write(
        WRITE_COMMANDS.SET_POLICY_CATEGORY_RECEIPTS_AND_ITEMIZED_RECEIPT_REQUIRED,
        parameters,
        withReviewWorkspaceSettingsTaskData(withRequireFieldRuleOnyxData(onyxData, requireFieldRuleOnyxData), reviewWorkspaceSettingsTaskData),
    );
}

function createPolicyCategory({
    policyID,
    categoryName,
    isSetupCategoriesTaskParentReportArchived,
    setupCategoryTaskReport,
    setupCategoryTaskParentReport,
    currentUserAccountID,
    hasOutstandingChildTask,
    parentReportAction,
    setupCategoriesAndTagsTaskReport,
    setupCategoriesAndTagsTaskParentReport,
    isSetupCategoriesAndTagsTaskParentReportArchived,
    setupCategoriesAndTagsHasOutstandingChildTask,
    setupCategoriesAndTagsParentReportAction,
    policyHasTags,
    reviewWorkspaceSettingsTaskData = {},
}: CreatePolicyCategoryParams) {
    const onyxData = buildOptimisticPolicyCategories(policyID, [categoryName]);
    appendSetupCategoriesOnboardingData(
        onyxData,
        setupCategoryTaskReport,
        setupCategoryTaskParentReport,
        isSetupCategoriesTaskParentReportArchived,
        currentUserAccountID,
        hasOutstandingChildTask,
        parentReportAction,
    );
    // Complete the combined "Set up categories and tags" task only if tags already exist
    if (setupCategoriesAndTagsTaskReport && policyHasTags) {
        appendSetupCategoriesOnboardingData(
            onyxData,
            setupCategoriesAndTagsTaskReport,
            setupCategoriesAndTagsTaskParentReport,
            isSetupCategoriesAndTagsTaskParentReportArchived ?? false,
            currentUserAccountID,
            setupCategoriesAndTagsHasOutstandingChildTask ?? false,
            setupCategoriesAndTagsParentReportAction,
        );
    }
    const parameters: CreateWorkspaceCategoriesParams = {
        policyID,
        categories: JSON.stringify([{name: categoryName}]),
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.CREATE_WORKSPACE_CATEGORIES, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

async function importPolicyCategories(policyID: string, categories: PolicyCategory[], existingCategories?: OnyxEntry<PolicyCategories>): Promise<ImportFinalModal> {
    const policyCategories = existingCategories ?? {};
    const seenNames = new Set<string>();

    const {added, updated} = categories.reduce(
        (acc, category) => {
            const name = category.name?.trim();
            if (!name || seenNames.has(name)) {
                return acc;
            }
            seenNames.add(name);

            const existing = policyCategories[name];
            if (!existing) {
                acc.added++;
            } else if (
                existing.enabled !== category.enabled ||
                (existing['GL Code'] ?? '') !== (category['GL Code'] ?? '') ||
                ('maxAmountNoReceipt' in category && existing.maxAmountNoReceipt !== category.maxAmountNoReceipt) ||
                ('maxAmountNoItemizedReceipt' in category && existing.maxAmountNoItemizedReceipt !== category.maxAmountNoItemizedReceipt) ||
                ('Payroll Code' in category && (existing['Payroll Code'] ?? '') !== (category['Payroll Code'] ?? '')) ||
                ('areCommentsRequired' in category && !!existing.areCommentsRequired !== !!category.areCommentsRequired) ||
                ('commentHint' in category && (existing.commentHint ?? '') !== (category.commentHint ?? '')) ||
                ('expenseLimitType' in category && existing.expenseLimitType !== category.expenseLimitType) ||
                ('maxExpenseAmount' in category && existing.maxExpenseAmount !== category.maxExpenseAmount)
            ) {
                acc.updated++;
            }

            return acc;
        },
        {added: 0, updated: 0},
    );

    const importFinalModal = getImportCategoriesFinalModal({added, updated});

    const parameters = {
        policyID,
        categories: JSON.stringify(
            categories.map((category) => ({
                name: category.name,
                enabled: category.enabled,
                // eslint-disable-next-line @typescript-eslint/naming-convention
                'GL Code': String(category['GL Code']),
                ...('maxAmountNoReceipt' in category && {maxAmountNoReceipt: category.maxAmountNoReceipt}),
                ...('maxAmountNoItemizedReceipt' in category && {maxAmountNoItemizedReceipt: category.maxAmountNoItemizedReceipt}),
                // eslint-disable-next-line @typescript-eslint/naming-convention
                ...('Payroll Code' in category && {'Payroll Code': String(category['Payroll Code'])}),
                ...('areCommentsRequired' in category && {areCommentsRequired: category.areCommentsRequired}),
                ...('commentHint' in category && {commentHint: category.commentHint}),
                ...('expenseLimitType' in category && {expenseLimitType: category.expenseLimitType}),
                ...('maxExpenseAmount' in category && {maxExpenseAmount: category.maxExpenseAmount}),
            })),
        ),
    };

    try {
        // We need the server result immediately so the initiating page can show the final confirmation modal
        // without storing transient modal state in Onyx.
        // eslint-disable-next-line rulesdir/no-api-side-effects-method
        const response = await API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.IMPORT_CATEGORIES_SPREADSHEET, parameters);
        return response?.jsonCode === CONST.JSON_CODE.SUCCESS ? importFinalModal : getImportFailedFinalModal();
    } catch {
        return getImportFailedFinalModal();
    }
}

function renamePolicyCategory(
    policyData: PolicyData,
    policyCategory: {oldName: string; newName: string},
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const policy = policyData.policy;
    const policyID = policy.id;
    const policyCategoryToUpdate = policyData.categories?.[policyCategory.oldName];

    const policyCategoryApproverRule = CategoryUtils.getCategoryApproverRule(policy?.rules?.approvalRules ?? [], policyCategory.oldName);
    const approvalRules = policy?.rules?.approvalRules ?? [];
    const mccGroup = policy?.mccGroup ?? {};
    const updatedApprovalRules: ApprovalRule[] = lodashCloneDeep(approvalRules);
    const clonedMccGroup: Record<string, MccGroup> = lodashCloneDeep(mccGroup);
    const updatedMccGroup = CategoryUtils.updateCategoryInMccGroup(clonedMccGroup, policyCategory.oldName, policyCategory.newName);
    const updatedMccGroupWithClearedPendingAction = CategoryUtils.updateCategoryInMccGroup(clonedMccGroup, policyCategory.oldName, policyCategory.newName, true);

    // Its related by name, so the corresponding rule has to be updated to handle offline scenario
    if (policyCategoryApproverRule) {
        const indexToUpdate = updatedApprovalRules.findIndex((rule) => rule.id === policyCategoryApproverRule.id);
        policyCategoryApproverRule.applyWhen = policyCategoryApproverRule.applyWhen.map((ruleCondition) => {
            const {value, field, condition} = ruleCondition;

            if (value === policyCategory.oldName && field === CONST.POLICY.FIELDS.CATEGORY && condition === CONST.POLICY.RULE_CONDITIONS.MATCHES) {
                return {...ruleCondition, value: policyCategory.newName};
            }

            return ruleCondition;
        });
        updatedApprovalRules[indexToUpdate] = policyCategoryApproverRule;
    }

    const policyOptimisticData = {
        rules: {
            approvalRules: updatedApprovalRules,
        },
        mccGroup: updatedMccGroup,
    };

    const policyCategoriesOptimisticData = {
        [policyCategory.newName]: {
            ...policyCategoryToUpdate,
            errors: null,
            name: policyCategory.newName,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            pendingFields: {
                ...(policyCategoryToUpdate?.pendingFields ?? {}),
                name: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
            previousCategoryName: policyCategory.oldName,
        },
    };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES | typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [policyCategory.oldName]: null,
                    ...policyCategoriesOptimisticData,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: policyOptimisticData,
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    mccGroup: updatedMccGroupWithClearedPendingAction,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [policyCategory.newName]: {
                        pendingAction: null,
                        pendingFields: {
                            name: null,
                        },
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [policyCategory.newName]: null,
                    [policyCategory.oldName]: {
                        ...policyCategoryToUpdate,
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.categories.updateFailureMessage'),
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    rules: {
                        approvalRules,
                    },
                    mccGroup,
                },
            },
        ],
    };

    const policyCategories = Object.values(policyData.categories ?? {}).reduce<PolicyCategories>((acc, category) => {
        if (category.name === policyCategory.oldName) {
            return acc;
        }
        acc[category.name] = category;
        return acc;
    }, {});

    pushTransactionViolationsOnyxData(onyxData, {...policyData, categories: policyCategories}, isVendorMatchingBetaEnabled, policyOptimisticData, policyCategoriesOptimisticData);

    const parameters: RenameWorkspaceCategoriesParams = {
        policyID,
        categories: JSON.stringify({
            [policyCategory.oldName]: policyCategory.newName,
        }),
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.RENAME_WORKSPACE_CATEGORY, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

function setPolicyCategoryPayrollCode(policyID: string, categoryName: string, payrollCode: string, policyCategories: PolicyCategories = {}) {
    const policyCategoryToUpdate = policyCategories?.[categoryName] ?? {};

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        ...policyCategoryToUpdate,
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        pendingFields: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            'Payroll Code': CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        },
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        'Payroll Code': payrollCode,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        ...policyCategoryToUpdate,
                        pendingAction: null,
                        pendingFields: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            'Payroll Code': null,
                        },
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        'Payroll Code': payrollCode,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        ...policyCategoryToUpdate,
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.categories.updatePayrollCodeFailureMessage'),
                        pendingAction: null,
                        pendingFields: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            'Payroll Code': null,
                        },
                    },
                },
            },
        ],
    };

    const parameters: UpdatePolicyCategoryPayrollCodeParams = {
        policyID,
        categoryName,
        payrollCode,
    };

    API.write(WRITE_COMMANDS.UPDATE_POLICY_CATEGORY_PAYROLL_CODE, parameters, onyxData);
}

function setPolicyCategoryGLCode(policyID: string, categoryName: string, glCode: string, policyCategories: PolicyCategories = {}) {
    const policyCategoryToUpdate = policyCategories?.[categoryName] ?? {};

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        ...policyCategoryToUpdate,
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        pendingFields: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            'GL Code': CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        },
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        'GL Code': glCode,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        ...policyCategoryToUpdate,
                        pendingAction: null,
                        pendingFields: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            'GL Code': null,
                        },
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        'GL Code': glCode,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        ...policyCategoryToUpdate,
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.categories.updateGLCodeFailureMessage'),
                        pendingAction: null,
                        pendingFields: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            'GL Code': null,
                        },
                    },
                },
            },
        ],
    };

    const parameters: UpdatePolicyCategoryGLCodeParams = {
        policyID,
        categoryName,
        glCode,
    };

    API.write(WRITE_COMMANDS.UPDATE_POLICY_CATEGORY_GL_CODE, parameters, onyxData);
}

/** Pass shouldRecomputeViolations = false when tag Required changes in the same save: each recompute SETs violations from the pre-save snapshot, so two overwrite each other. */
function setWorkspaceRequiresCategory(
    policyData: PolicyData,
    requiresCategory: boolean,
    isVendorMatchingBetaEnabled: boolean | undefined,
    shouldRecomputeViolations = true,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const policyID = policyData.policy?.id;

    // Required categories are a rule, so the backend turns Rules on for a Collect or Control workspace when categories become required
    const shouldEnableRules = requiresCategory && isPaidGroupPolicy(policyData.policy) && policyData.policy?.areRulesEnabled !== true;
    const policyOptimisticData: Partial<Policy> = {
        requiresCategory,
        ...(shouldEnableRules ? {areRulesEnabled: true} : {}),
        errors: {
            requiresCategory: null,
        },
        pendingFields: {
            requiresCategory: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
        },
    };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: policyOptimisticData,
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    errors: {
                        requiresCategory: null,
                    },
                    pendingFields: {
                        requiresCategory: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    requiresCategory: !requiresCategory,
                    ...(shouldEnableRules ? {areRulesEnabled: policyData.policy?.areRulesEnabled ?? null} : {}),
                    errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.categories.updateFailureMessage'),
                    pendingFields: {
                        requiresCategory: null,
                    },
                },
            },
        ],
    };

    if (shouldRecomputeViolations) {
        pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, policyOptimisticData);
    }

    const parameters: SetWorkspaceRequiresCategoryParams = {
        policyID,
        requiresCategory,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.SET_WORKSPACE_REQUIRES_CATEGORY, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

function setPolicyAutoCategorizeNewExpenses(policyID: string, enabled: boolean, reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {}) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    autoCategorizeNewExpenses: enabled,
                    errorFields: {
                        autoCategorizeNewExpenses: null,
                    },
                    pendingFields: {
                        autoCategorizeNewExpenses: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    errorFields: {
                        autoCategorizeNewExpenses: null,
                    },
                    pendingFields: {
                        autoCategorizeNewExpenses: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    autoCategorizeNewExpenses: !enabled,
                    errorFields: {
                        autoCategorizeNewExpenses: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.categories.updateFailureMessage'),
                    },
                    pendingFields: {
                        autoCategorizeNewExpenses: null,
                    },
                },
            },
        ],
    };

    const parameters: SetPolicyAutoCategorizeNewExpensesParams = {
        policyID,
        enabled,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_AUTO_CATEGORIZE_NEW_EXPENSES, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

function setPolicyShowCategoryGLCodes(policyID: string | undefined, showCategoryGLCodes: boolean) {
    if (!policyID) {
        return;
    }

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    showCategoryGLCodes,
                    errorFields: {
                        showCategoryGLCodes: null,
                    },
                    pendingFields: {
                        showCategoryGLCodes: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    errorFields: {
                        showCategoryGLCodes: null,
                    },
                    pendingFields: {
                        showCategoryGLCodes: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    showCategoryGLCodes: !showCategoryGLCodes,
                    errorFields: {
                        showCategoryGLCodes: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.categories.updateFailureMessage'),
                    },
                    pendingFields: {
                        showCategoryGLCodes: null,
                    },
                },
            },
        ],
    };

    const parameters: SetPolicyShowCategoryGLCodesParams = {
        policyID,
        enabled: showCategoryGLCodes,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_SHOW_CATEGORY_GL_CODES, parameters, onyxData);
}

function clearCategoryErrors(policyID: string, categoryName: string, policyCategories: PolicyCategories = {}) {
    const category = policyCategories?.[categoryName];

    if (!category) {
        return;
    }

    if (category.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) {
        Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, {
            [category.name]: null,
        });
        return;
    }

    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, {
        [category.name]: {
            errors: null,
        },
    });
}

function deleteWorkspaceCategories(
    policyData: PolicyData,
    categoryNamesToDelete: string[],
    isSetupCategoriesTaskParentReportArchived: boolean,
    setupCategoryTaskReport: OnyxEntry<Report>,
    setupCategoryTaskParentReport: OnyxEntry<Report>,
    currentUserAccountID: number,
    hasOutstandingChildTask: boolean,
    parentReportAction: OnyxEntry<ReportAction>,
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const policyID = policyData.policy?.id;
    const optimisticPolicyCategoriesData = categoryNamesToDelete.reduce<Record<string, Partial<PolicyCategory>>>((acc, categoryName) => {
        acc[categoryName] = {
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            enabled: false,
        };
        return acc;
    }, {});

    // Use a Set so the membership check is O(1) per category instead of scanning the selection each time.
    const categoryNamesToDeleteSet = new Set(categoryNamesToDelete);
    const shouldDisableRequiresCategory = !Object.values(policyData.categories).some((category) => !categoryNamesToDeleteSet.has(category.name) && isOptionEnabled(category));
    const optimisticPolicyData: Partial<Policy> = shouldDisableRequiresCategory
        ? {
              requiresCategory: false,
          }
        : {};

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES | typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: optimisticPolicyCategoriesData,
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: categoryNamesToDelete.reduce<Record<string, null>>((acc, categoryName) => {
                    acc[categoryName] = null;
                    return acc;
                }, {}),
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: categoryNamesToDelete.reduce<Record<string, Partial<PolicyCategory>>>((acc, categoryName) => {
                    acc[categoryName] = {
                        pendingAction: null,
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.categories.deleteFailureMessage'),
                        enabled: !!policyData.categories?.[categoryName]?.enabled,
                    };
                    return acc;
                }, {}),
            },
        ],
    };

    const autoSelections = pushTransactionAutoSelectionsOnyxData(onyxData, policyData, optimisticPolicyData, optimisticPolicyCategoriesData);

    pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, optimisticPolicyData, optimisticPolicyCategoriesData, {}, autoSelections);
    appendSetupCategoriesOnboardingData(
        onyxData,
        setupCategoryTaskReport,
        setupCategoryTaskParentReport,
        isSetupCategoriesTaskParentReportArchived,
        currentUserAccountID,
        hasOutstandingChildTask,
        parentReportAction,
    );

    const parameters: DeleteWorkspaceCategoriesParams = {
        policyID,
        categories: JSON.stringify(categoryNamesToDelete),
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.DELETE_WORKSPACE_CATEGORIES, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

function enablePolicyCategories(policyData: PolicyData, enabled: boolean, isVendorMatchingBetaEnabled: boolean | undefined, shouldGoBack = true) {
    const policyID = policyData.policy?.id;
    const policyUpdate: Partial<Policy> = {
        areCategoriesEnabled: enabled,
        ...(!enabled ? {requiresCategory: false} : {}),
        pendingFields: {
            areCategoriesEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
        },
    };
    const policyCategoriesUpdate: Record<string, Partial<PolicyCategory>> = Object.fromEntries(
        Object.entries(policyData.categories).map(([categoryName]) => [
            categoryName,
            {
                enabled,
            },
        ]),
    );
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: policyUpdate,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: policyCategoriesUpdate,
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        areCategoriesEnabled: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: Object.fromEntries(
                    Object.entries(policyData.categories).map(([categoryName]) => [
                        categoryName,
                        {
                            enabled: !enabled,
                        },
                    ]),
                ),
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    ...(!enabled ? {requiresCategory: policyData.policy?.requiresCategory ?? null} : {}),
                    areCategoriesEnabled: !enabled,
                    pendingFields: {
                        areCategoriesEnabled: null,
                    },
                },
            },
        ],
    };

    const autoSelections = pushTransactionAutoSelectionsOnyxData(onyxData, policyData, policyUpdate, policyCategoriesUpdate);

    pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, policyUpdate, policyCategoriesUpdate, {}, autoSelections);

    const parameters: EnablePolicyCategoriesParams = {policyID, enabled};

    // We can't use writeWithNoDuplicatesEnableFeatureConflicts because the categories data is also changed when disabling/enabling this feature
    API.write(WRITE_COMMANDS.ENABLE_POLICY_CATEGORIES, parameters, onyxData);

    if (enabled && getIsNarrowLayout() && shouldGoBack) {
        goBackWhenEnableFeature();
    }
}

function setPolicyCustomUnitDefaultCategory(policyID: string, customUnitID: string, oldCategory: string | undefined, category: string, customUnit?: CustomUnit) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                customUnits: {
                    [customUnitID]: {
                        defaultCategory: category,
                        pendingFields: {
                            defaultCategory: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        },
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                customUnits: {
                    [customUnitID]: {
                        pendingFields: {defaultCategory: null},
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                customUnits: {
                    [customUnitID]: {
                        defaultCategory: oldCategory,
                        errorFields: {
                            defaultCategory: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                        },
                        pendingFields: {defaultCategory: null},
                    },
                },
            },
        },
    ];

    const shouldUpdateCustomUnit = category === '' && customUnit !== undefined;
    const command = shouldUpdateCustomUnit ? WRITE_COMMANDS.UPDATE_WORKSPACE_CUSTOM_UNIT : WRITE_COMMANDS.SET_CUSTOM_UNIT_DEFAULT_CATEGORY;
    const params = shouldUpdateCustomUnit
        ? {
              policyID,
              customUnit: JSON.stringify(
                  removePendingFieldsFromCustomUnit({
                      ...customUnit,
                      defaultCategory: category,
                  }),
              ),
          }
        : {
              policyID,
              customUnitID,
              category,
          };

    API.write(command, params, {
        optimisticData,
        successData,
        failureData,
    });
}

function downloadCategoriesCSV(policyID: string, onDownloadFailed: () => void, translate: LocalizedTranslate) {
    const finalParameters = enhanceParameters(WRITE_COMMANDS.EXPORT_CATEGORIES_CSV, {
        policyID,
    });

    const fileName = 'Categories.csv';

    const formData = new FormData();
    for (const [key, value] of Object.entries(finalParameters)) {
        formData.append(key, String(value));
    }

    fileDownload(translate, ApiUtils.getCommandURL({command: WRITE_COMMANDS.EXPORT_CATEGORIES_CSV}), fileName, '', false, formData, CONST.NETWORK.METHOD.POST, onDownloadFailed);
}

function setWorkspaceCategoryDescriptionHint(
    policyID: string,
    categoryName: string,
    commentHint: string,
    policyCategories: PolicyCategories = {},
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const originalCommentHint = policyCategories?.[categoryName]?.commentHint;

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        pendingFields: {
                            commentHint: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        },
                        commentHint,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        pendingAction: null,
                        pendingFields: {
                            commentHint: null,
                        },
                        commentHint,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                        pendingAction: null,
                        pendingFields: {
                            commentHint: null,
                        },
                        commentHint: originalCommentHint,
                    },
                },
            },
        ],
    };

    const parameters: SetWorkspaceCategoryDescriptionHintParams = {
        policyID,
        categoryName,
        commentHint,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.SET_WORKSPACE_CATEGORY_DESCRIPTION_HINT, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

function setPolicyCategoryMaxAmount(
    policyID: string,
    categoryName: string,
    maxExpenseAmount: string,
    expenseLimitType: PolicyCategoryExpenseLimitType,
    policyCategories: PolicyCategories = {},
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const policyCategoryToUpdate = policyCategories?.[categoryName];
    const originalMaxExpenseAmount = policyCategoryToUpdate?.maxExpenseAmount;
    const originalExpenseLimitType = policyCategoryToUpdate?.expenseLimitType;
    const parsedMaxExpenseAmount = maxExpenseAmount === '' ? null : CurrencyUtils.convertToBackendAmount(parseFloat(maxExpenseAmount));
    const isRemoving = maxExpenseAmount === '';
    const optimisticCategoryData = isRemoving
        ? {
              pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
              pendingFields: {
                  maxExpenseAmount: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                  expenseLimitType: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
              },
              maxExpenseAmount: originalMaxExpenseAmount,
              expenseLimitType: originalExpenseLimitType,
          }
        : {
              pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
              pendingFields: {
                  maxExpenseAmount: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                  expenseLimitType: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
              },
              maxExpenseAmount: parsedMaxExpenseAmount,
              expenseLimitType,
          };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: optimisticCategoryData,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        pendingAction: null,
                        pendingFields: {
                            maxExpenseAmount: null,
                            expenseLimitType: null,
                        },
                        maxExpenseAmount: parsedMaxExpenseAmount,
                        expenseLimitType,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                        pendingAction: null,
                        pendingFields: {
                            maxExpenseAmount: null,
                            expenseLimitType: null,
                        },
                        maxExpenseAmount: originalMaxExpenseAmount,
                        expenseLimitType: originalExpenseLimitType,
                    },
                },
            },
        ],
    };

    const parameters: SetPolicyCategoryMaxAmountParams = {
        policyID,
        categoryName,
        maxExpenseAmount: parsedMaxExpenseAmount,
        expenseLimitType,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_CATEGORY_MAX_AMOUNT, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

function setPolicyCategoryApprover(policyID: string, categoryName: string, approver: string, approvalRules: ApprovalRule[]) {
    let updatedApprovalRules: ApprovalRule[] = lodashCloneDeep(approvalRules);
    const existingCategoryApproverRule = CategoryUtils.getCategoryApproverRule(updatedApprovalRules, categoryName);

    let newApprover = approver;

    if (!existingCategoryApproverRule) {
        updatedApprovalRules.push({
            approver,
            applyWhen: [
                {
                    condition: CONST.POLICY.RULE_CONDITIONS.MATCHES,
                    field: 'category',
                    value: categoryName,
                },
            ],
        });
    } else if (existingCategoryApproverRule?.approver === approver) {
        updatedApprovalRules = updatedApprovalRules.filter((rule) => rule !== existingCategoryApproverRule);
        newApprover = '';
    } else {
        const indexToUpdate = updatedApprovalRules.indexOf(existingCategoryApproverRule);
        const approvalRule = updatedApprovalRules.at(indexToUpdate);
        if (approvalRule && indexToUpdate !== -1) {
            approvalRule.approver = approver;
        }
    }

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    rules: {
                        approvalRules: updatedApprovalRules,
                    },
                },
            },
        ],

        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    rules: {
                        approvalRules,
                    },
                },
            },
        ],
    };

    const parameters: SetPolicyCategoryApproverParams = {
        policyID,
        categoryName,
        approver: newApprover,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_CATEGORY_APPROVER, parameters, onyxData);
}

/**
 * Sets which enabled categories the given members can use. A category open to everyone (`visibleTo` is null) is
 * restricted to every other workspace member when the given members lose access to it.
 *
 * The pending state and any error live on the members themselves (`memberLogins` are their employeeList keys), so they
 * show on the member that was changed rather than on every category the change touched.
 */
function setPolicyMemberCategoryVisibility(
    policyID: string,
    accountIDs: number[],
    categories: string[],
    policyCategories: PolicyCategories,
    policyMemberAccountIDs: number[],
    memberLogins: string[],
) {
    const optimisticCategories: Record<string, NullishDeep<PolicyCategory>> = {};
    const successCategories: Record<string, NullishDeep<PolicyCategory>> = {};
    const failureCategories: Record<string, NullishDeep<PolicyCategory>> = {};

    const visibleToPatches = CategoryUtils.getMemberCategoryVisibilityPatches(policyCategories, accountIDs, categories, policyMemberAccountIDs);
    for (const [categoryName, {optimisticVisibleTo, failureVisibleTo}] of Object.entries(visibleToPatches)) {
        optimisticCategories[categoryName] = {
            visibleTo: optimisticVisibleTo,
            pendingFields: {visibleTo: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        };
        successCategories[categoryName] = {
            pendingFields: {visibleTo: null},
        };
        failureCategories[categoryName] = {
            visibleTo: failureVisibleTo,
            pendingFields: {visibleTo: null},
        };
    }

    const buildEmployeeList = (employee: PolicyEmployee): PolicyEmployeeList => Object.fromEntries(memberLogins.map((login) => [login, employee]));

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES | typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: optimisticCategories,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    employeeList: buildEmployeeList({
                        pendingFields: {categoryVisibility: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                        errorFields: {categoryVisibility: null},
                    }),
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: successCategories,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    employeeList: buildEmployeeList({pendingFields: {categoryVisibility: null}}),
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: failureCategories,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    employeeList: buildEmployeeList({
                        pendingFields: {categoryVisibility: null},
                        errorFields: {categoryVisibility: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                    }),
                },
            },
        ],
    };

    const parameters: SetPolicyMemberCategoryVisibilityParams = {
        policyID,
        accountIDList: JSON.stringify(accountIDs),
        categories: JSON.stringify(categories),
    };

    API.write(WRITE_COMMANDS.SET_POLICY_MEMBER_CATEGORY_VISIBILITY, parameters, onyxData);
}

/**
 * Sets which members can use the given categories, from the category side. Unlike setPolicyMemberCategoryVisibility,
 * the server works out each member's new list of categories, so only the categories being changed are updated here.
 * A member who gets a new restriction also changes other categories' visibleTo, and that comes from the server's MERGE.
 *
 * Deselecting every member disables the categories instead, since a category nobody can use shouldn't stay enabled.
 */
function setPolicyCategoryMemberVisibility(
    policyID: string,
    categoryNames: string[],
    selectedAccountIDs: number[],
    deselectedAccountIDs: number[],
    policyData: PolicyData,
    isVendorMatchingBetaEnabled: boolean | undefined,
) {
    const isEveryMemberSelected = deselectedAccountIDs.length === 0;
    const isEveryMemberDeselected = selectedAccountIDs.length === 0;
    const optimisticCategories: Record<string, NullishDeep<PolicyCategory>> = {};
    const successCategories: Record<string, NullishDeep<PolicyCategory>> = {};
    const failureCategories: Record<string, NullishDeep<PolicyCategory>> = {};

    // visibleTo is merged, so members are added with true and removed with null, and null for the whole field opens the
    // category to everyone. The patch is the same for every category, while the failure patch below depends on each one.
    const optimisticVisibleTo = isEveryMemberSelected
        ? null
        : {
              ...Object.fromEntries(deselectedAccountIDs.map((accountID) => [accountID, null])),
              ...Object.fromEntries(selectedAccountIDs.map((accountID) => [accountID, true])),
          };

    for (const categoryName of categoryNames) {
        const category = policyData.categories[categoryName];
        const previousVisibleTo = category?.visibleTo ?? null;

        if (isEveryMemberDeselected) {
            // The server also clears visibleTo, so the category is open to everyone if an admin re-enables it. Clearing it
            // here too keeps the Visible to row from showing the old members until the request goes through.
            optimisticCategories[categoryName] = {
                enabled: false,
                visibleTo: null,
                errors: null,
                pendingFields: {enabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, visibleTo: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            };
            successCategories[categoryName] = {
                pendingFields: {enabled: null, visibleTo: null},
            };
            failureCategories[categoryName] = {
                enabled: category?.enabled,
                visibleTo: previousVisibleTo,
                errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.categories.updateFailureMessage'),
                pendingFields: {enabled: null, visibleTo: null},
            };
            continue;
        }

        if (isEveryMemberSelected && !previousVisibleTo) {
            continue;
        }

        // visibleTo is merged, so members the optimistic patch added would keep access after a failure unless they're nulled out here.
        const failureVisibleTo = previousVisibleTo
            ? {
                  ...Object.fromEntries(selectedAccountIDs.filter((accountID) => !previousVisibleTo[accountID]).map((accountID) => [accountID, null])),
                  ...previousVisibleTo,
              }
            : null;

        optimisticCategories[categoryName] = {
            visibleTo: optimisticVisibleTo,
            errors: null,
            pendingFields: {visibleTo: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        };
        successCategories[categoryName] = {
            pendingFields: {visibleTo: null},
        };
        failureCategories[categoryName] = {
            visibleTo: failureVisibleTo,
            errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.categories.updateFailureMessage'),
            pendingFields: {visibleTo: null},
        };
    }

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: optimisticCategories,
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: successCategories,
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: failureCategories,
            },
        ],
    };

    if (isEveryMemberDeselected) {
        // Disabling here affects expenses the same way the Enable toggle does, so they get the same auto-selected
        // category and violations offline as with setWorkspaceCategoryEnabled.
        const disabledCategories = Object.fromEntries(categoryNames.map((categoryName) => [categoryName, {enabled: false}]));
        const autoSelections = pushTransactionAutoSelectionsOnyxData(onyxData, policyData, {}, disabledCategories);
        pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, {}, disabledCategories, {}, autoSelections);
    }

    const parameters: SetPolicyCategoryMemberVisibilityParams = {
        policyID,
        categoryNames: JSON.stringify(categoryNames),
        selectedAccountIDList: JSON.stringify(selectedAccountIDs),
        deselectedAccountIDList: JSON.stringify(deselectedAccountIDs),
    };

    API.write(WRITE_COMMANDS.SET_POLICY_CATEGORY_MEMBER_VISIBILITY, parameters, onyxData);
}

function setWorkspaceCategoriesSelectedForBulkEdit(policyID: string, categoryNames: string[]) {
    Onyx.set(ONYXKEYS.RAM_ONLY_WORKSPACE_CATEGORIES_SELECTED_FOR_BULK_EDIT, {policyID, categoryNames});
}

function clearWorkspaceCategoriesSelectedForBulkEdit() {
    Onyx.set(ONYXKEYS.RAM_ONLY_WORKSPACE_CATEGORIES_SELECTED_FOR_BULK_EDIT, null);
}

/** Signals the "Cannot disable category" modal for members the backend refused to leave without a category. */
function setMembersNeedCategoryModal(policyID: string, accountIDs: number[], categoryNames: string[], isRemovingAccess = false) {
    Onyx.set(ONYXKEYS.RAM_ONLY_MEMBERS_NEED_CATEGORY_MODAL, {policyID, accountIDs, categoryNames, isRemovingAccess});
}

/** Clears the signal for the "Cannot disable category" modal once it has been shown. */
function clearMembersNeedCategoryModal() {
    Onyx.set(ONYXKEYS.RAM_ONLY_MEMBERS_NEED_CATEGORY_MODAL, null);
}

/** Dismisses the error left on a member by a failed category visibility change. */
function clearPolicyMemberCategoryVisibilityError(policyID: string, memberLogin: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        employeeList: {
            [memberLogin]: {errorFields: {categoryVisibility: null}},
        },
    });
}

function setPolicyCategoryAttendeesRequired(
    policyID: string,
    categoryName: string,
    areAttendeesRequired: boolean,
    policyCategories: PolicyCategories = {},
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
    rules?: OnyxCollection<Rule>,
) {
    const policyCategoryToUpdate = policyCategories?.[categoryName];
    const originalAreAttendeesRequired = policyCategoryToUpdate?.areAttendeesRequired;
    const isRemoving = !areAttendeesRequired;
    const optimisticCategoryData = isRemoving
        ? {
              pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
              pendingFields: {
                  areAttendeesRequired: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
              },
              areAttendeesRequired: originalAreAttendeesRequired,
          }
        : {
              pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
              pendingFields: {
                  areAttendeesRequired: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
              },
              areAttendeesRequired,
          };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: optimisticCategoryData,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        pendingAction: null,
                        pendingFields: {
                            areAttendeesRequired: null,
                        },
                        areAttendeesRequired,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`,
                value: {
                    [categoryName]: {
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                        pendingAction: null,
                        pendingFields: {
                            areAttendeesRequired: null,
                        },
                        areAttendeesRequired: originalAreAttendeesRequired,
                    },
                },
            },
        ],
    };

    const parameters: SetPolicyCategoryAttendeesRequiredParams = {
        policyID,
        categoryName,
        areAttendeesRequired,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    const requireFieldRuleOnyxData = buildRequireFieldRuleOnyxData({
        rulesCollection: rules,
        policyID,
        categoryName,
        policyCategories,
        changes: [{field: CONST.RULES.REQUIRE_FIELD.FIELD.ATTENDEES, value: areAttendeesRequired ? true : undefined}],
    });

    API.write(
        WRITE_COMMANDS.SET_POLICY_CATEGORY_ATTENDEES_REQUIRED,
        parameters,
        withReviewWorkspaceSettingsTaskData(withRequireFieldRuleOnyxData(onyxData, requireFieldRuleOnyxData), reviewWorkspaceSettingsTaskData),
    );
}

export {
    clearMembersNeedCategoryModal,
    clearCategoryErrors,
    createPolicyCategory,
    clearPolicyMemberCategoryVisibilityError,
    deleteWorkspaceCategories,
    downloadCategoriesCSV,
    enablePolicyCategories,
    getPolicyCategories,
    importPolicyCategories,
    openPolicyCategoriesPage,
    removePolicyCategoryReceiptsRequired,
    removePolicyCategoryItemizedReceiptsRequired,
    renamePolicyCategory,
    setPolicyCategoryApprover,
    setPolicyCategoryAttendeesRequired,
    setPolicyCategoryDescriptionRequired,
    setPolicyCategoryGLCode,
    setPolicyCategoryMaxAmount,
    setPolicyCategoryPayrollCode,
    setPolicyCategoryReceiptsAndItemizedReceiptRequired,
    setPolicyCategoryReceiptsRequired,
    setPolicyCategoryItemizedReceiptsRequired,
    setPolicyCustomUnitDefaultCategory,
    setMembersNeedCategoryModal,
    setPolicyCategoryMemberVisibility,
    setWorkspaceCategoriesSelectedForBulkEdit,
    clearWorkspaceCategoriesSelectedForBulkEdit,
    setPolicyMemberCategoryVisibility,
    setWorkspaceCategoryDescriptionHint,
    setWorkspaceCategoryEnabled,
    setWorkspaceRequiresCategory,
    setPolicyAutoCategorizeNewExpenses,
    setPolicyShowCategoryGLCodes,
};
