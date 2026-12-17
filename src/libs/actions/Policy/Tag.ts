import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import type PolicyData from '@hooks/usePolicyData/types';

import {getImportFailedFinalModal, getImportFinalModalID, getImportFinalModalOnyxData, waitForImportFinalModal} from '@libs/actions/ImportSpreadsheet';
import * as API from '@libs/API';
import type {
    CreatePolicyTagsParams,
    EnablePolicyTagsParams,
    ImportMultiLevelTagsParams,
    OpenPolicyTagsPageParams,
    RenamePolicyTagListParams,
    RenamePolicyTagsParams,
    SetPolicyTagApproverParams,
    SetPolicyTagListsRequired,
    SetPolicyTagsEnabled,
    SetPolicyTagsRequired,
    SetPolicyShowTagGLCodesParams,
    UpdatePolicyTagGLCodeParams,
    SetPolicyRequiresTag,
    SetPolicyMemberTagVisibilityParams,
} from '@libs/API/parameters';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import * as ApiUtils from '@libs/ApiUtils';
import * as ErrorUtils from '@libs/ErrorUtils';
import fileDownload from '@libs/fileDownload';
import {readFileAsync} from '@libs/fileDownload/FileUtils';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import Log from '@libs/Log';
import {getMemberVisibilityPatches} from '@libs/MemberVisibilityUtils';
import enhanceParameters from '@libs/Network/enhanceParameters';
import * as PolicyUtils from '@libs/PolicyUtils';
import {goBackWhenEnableFeature} from '@libs/PolicyUtils';
import {pushTransactionAutoSelectionsOnyxData, pushTransactionViolationsOnyxData} from '@libs/ReportUtils';
import {getTagArrayFromName} from '@libs/TransactionUtils';

import type {PolicyTagList} from '@pages/workspace/tags/types';

import type {OnboardingTaskCompletionOnyxData} from '@userActions/Task';
import {getFinishOnboardingTaskOnyxData, withReviewWorkspaceSettingsTaskData} from '@userActions/Task';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ImportedSpreadsheet, Policy, PolicyEmployee, PolicyEmployeeList, PolicyTag, PolicyTagLists, RecentlyUsedTags, Report, ReportAction} from '@src/types/onyx';
import type {ImportFinalModal} from '@src/types/onyx/ImportedSpreadsheet';
import type {OnyxValueWithOfflineFeedback} from '@src/types/onyx/OnyxCommon';
import type {ApprovalRule} from '@src/types/onyx/Policy';
import type {OnyxData} from '@src/types/onyx/Request';

import type {NullishDeep, OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import lodashCloneDeep from 'lodash/cloneDeep';
import Onyx from 'react-native-onyx';

import {buildPolicyDataLoadingStateOnyxData} from './PolicyDataLoadingState';

type CreatePolicyTagParams = {
    policyData: PolicyData;
    tagName: string;
    setupTagsTaskReport: OnyxEntry<Report>;
    setupTagsTaskParentReport: OnyxEntry<Report>;
    isSetupTagsTaskParentReportArchived: boolean;
    setupTagsHasOutstandingChildTask: boolean;
    setupTagsParentReportAction: OnyxEntry<ReportAction>;
    setupCategoriesAndTagsTaskReport: OnyxEntry<Report>;
    setupCategoriesAndTagsTaskParentReport: OnyxEntry<Report>;
    isSetupCategoriesAndTagsTaskParentReportArchived: boolean;
    setupCategoriesAndTagsHasOutstandingChildTask: boolean;
    setupCategoriesAndTagsParentReportAction: OnyxEntry<ReportAction>;
    currentUserAccountID: number;
    policyHasCustomCategories: boolean;
    pendingRequiresTagRestore?: boolean;
    isVendorMatchingBetaEnabled: boolean | undefined;
    reviewWorkspaceSettingsTaskData?: OnboardingTaskCompletionOnyxData;
};

function getEnabledPolicyTagsCount(policyTagList: PolicyTagList) {
    return Object.values(policyTagList.tags ?? {}).filter((tag) => tag.enabled && tag.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE).length;
}

function openPolicyTagsPage(policyID: string) {
    if (!policyID) {
        Log.warn('openPolicyTagsPage invalid params', {policyID});
        return;
    }

    const params: OpenPolicyTagsPageParams = {
        policyID,
    };

    API.read(READ_COMMANDS.OPEN_POLICY_TAGS_PAGE, params, buildPolicyDataLoadingStateOnyxData(ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE, policyID));
}

type BuildOptimisticPolicyRecentlyUsedTagsProps = {
    policyTags: PolicyTagLists;
    policyRecentlyUsedTags: OnyxEntry<RecentlyUsedTags>;
    transactionTags?: string;
};

function buildOptimisticPolicyRecentlyUsedTags({policyTags, policyRecentlyUsedTags, transactionTags}: BuildOptimisticPolicyRecentlyUsedTagsProps): RecentlyUsedTags {
    if (!transactionTags) {
        return {};
    }

    const policyTagKeys = PolicyUtils.getSortedTagKeys(policyTags);
    const newOptimisticPolicyRecentlyUsedTags: RecentlyUsedTags = {};

    for (const [index, tag] of getTagArrayFromName(transactionTags).entries()) {
        if (!tag) {
            continue;
        }

        const tagListKey = policyTagKeys.at(index) ?? '';
        const recentlyUsedTagsForList = policyRecentlyUsedTags?.[tagListKey];
        newOptimisticPolicyRecentlyUsedTags[tagListKey] = [...new Set([tag, ...(Array.isArray(recentlyUsedTagsForList) ? recentlyUsedTagsForList : [])])];
    }

    return newOptimisticPolicyRecentlyUsedTags;
}

function getImportTagsFinalModal(tagsLength: number): ImportFinalModal {
    return {
        titleKey: 'spreadsheet.importSuccessfulTitle',
        promptKey: 'spreadsheet.importTagsSuccessfulDescription',
        promptKeyParams: {
            count: tagsLength,
        },
    };
}

function getImportMultiLevelTagsFinalModal(): ImportFinalModal {
    return {
        titleKey: 'spreadsheet.importSuccessfulTitle',
        promptKey: 'spreadsheet.importMultiLevelTagsSuccessfulDescription',
    };
}

function createPolicyTag({
    policyData,
    tagName,
    setupTagsTaskReport,
    setupTagsTaskParentReport,
    isSetupTagsTaskParentReportArchived,
    setupTagsHasOutstandingChildTask,
    setupTagsParentReportAction,
    setupCategoriesAndTagsTaskReport,
    setupCategoriesAndTagsTaskParentReport,
    isSetupCategoriesAndTagsTaskParentReportArchived,
    setupCategoriesAndTagsHasOutstandingChildTask,
    setupCategoriesAndTagsParentReportAction,
    currentUserAccountID,
    policyHasCustomCategories,
    pendingRequiresTagRestore,
    isVendorMatchingBetaEnabled,
    reviewWorkspaceSettingsTaskData = {},
}: CreatePolicyTagParams) {
    const {policy, tags: policyTags} = policyData;
    const policyID = policy?.id;
    const policyTag = PolicyUtils.getTagLists(policyTags)?.at(0) ?? ({} as PolicyTagList);
    const newTagName = PolicyUtils.escapeTagName(tagName);
    // Restore the required toggle only for the first tag created after the switch-level cleanup.
    const shouldRestoreRequiresTag = !!policyID && pendingRequiresTagRestore === true && getEnabledPolicyTagsCount(policyTag) === 0;
    const policyRequiresTagOptimisticData: Partial<Policy> = shouldRestoreRequiresTag ? {requiresTag: true} : {};
    const tagListsOptimisticData = {
        [policyTag.name]: {
            ...(shouldRestoreRequiresTag ? {required: true} : {}),
            tags: {
                [newTagName]: {
                    name: newTagName,
                    enabled: true,
                    errors: null,
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            },
        },
    };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_TAGS | typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: tagListsOptimisticData,
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {
                    [policyTag.name]: {
                        ...(shouldRestoreRequiresTag ? {required: true} : {}),
                        tags: {
                            [newTagName]: {
                                errors: null,
                                pendingAction: null,
                            },
                        },
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {
                    [policyTag.name]: {
                        ...(shouldRestoreRequiresTag ? {required: policyTag.required} : {}),
                        tags: {
                            [newTagName]: {
                                errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.tags.genericFailureMessage'),
                            },
                        },
                    },
                },
            },
        ],
    };

    if (shouldRestoreRequiresTag) {
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                ...policyRequiresTagOptimisticData,
                pendingRequiresTagRestore: null,
            },
        });
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                requiresTag: policy?.requiresTag ?? false,
                // Keep the marker if tag creation fails, so retrying the first tag can still restore the required state.
                pendingRequiresTagRestore: true,
            },
        });
    }

    pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, policyRequiresTagOptimisticData, {}, tagListsOptimisticData);
    const parameters: CreatePolicyTagsParams = {
        policyID,
        tags: JSON.stringify([{name: newTagName}]),
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.CREATE_POLICY_TAG, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));

    const isTaskForCurrentWorkspace = (taskReport: OnyxEntry<Report>) => !taskReport?.policyID || taskReport.policyID === policyID;

    // Complete the "Set up tags" onboarding task
    if (setupTagsTaskReport && currentUserAccountID && isTaskForCurrentWorkspace(setupTagsTaskReport)) {
        getFinishOnboardingTaskOnyxData(
            setupTagsTaskReport,
            setupTagsTaskParentReport,
            isSetupTagsTaskParentReportArchived ?? false,
            currentUserAccountID,
            setupTagsHasOutstandingChildTask ?? false,
            setupTagsParentReportAction,
            // delegateEmail: will be threaded in PR 16; buildOptimisticTaskReportAction falls back to module-level Onyx.connect value (https://github.com/Expensify/App/issues/66425)
            undefined,
        );
    }

    // Complete the combined "Set up categories and tags" task only if categories already exist
    if (setupCategoriesAndTagsTaskReport && policyHasCustomCategories && currentUserAccountID && isTaskForCurrentWorkspace(setupCategoriesAndTagsTaskReport)) {
        getFinishOnboardingTaskOnyxData(
            setupCategoriesAndTagsTaskReport,
            setupCategoriesAndTagsTaskParentReport,
            isSetupCategoriesAndTagsTaskParentReportArchived ?? false,
            currentUserAccountID,
            setupCategoriesAndTagsHasOutstandingChildTask ?? false,
            setupCategoriesAndTagsParentReportAction,
            // delegateEmail: will be threaded in PR 16; buildOptimisticTaskReportAction falls back to module-level Onyx.connect value (https://github.com/Expensify/App/issues/66425)
            undefined,
        );
    }
}

async function importPolicyTags(policyID: string, tags: PolicyTag[]): Promise<ImportFinalModal> {
    const importFinalModal = getImportTagsFinalModal(tags.length);

    // eslint-disable-next-line @typescript-eslint/naming-convention
    const optimisticTags = tags.map((tag) => ({name: tag.name, enabled: tag.enabled, 'GL Code': tag['GL Code']}));

    const parameters = {
        policyID,
        tags: JSON.stringify(optimisticTags),
    };

    try {
        // We need the server result immediately so the initiating page can show the final confirmation modal
        // without storing transient modal state in Onyx.
        // eslint-disable-next-line rulesdir/no-api-side-effects-method
        const response = await API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.IMPORT_TAGS_SPREADSHEET, parameters);
        return response?.jsonCode === CONST.JSON_CODE.SUCCESS ? importFinalModal : getImportFailedFinalModal();
    } catch {
        return getImportFailedFinalModal();
    }
}

function buildTagUpdates<T>(keys: readonly string[], getUpdate: (key: string) => T): Record<string, T> {
    const updates: Record<string, T> = {};
    for (const key of keys) {
        updates[key] = getUpdate(key);
    }
    return updates;
}

function setWorkspaceTagEnabled(
    policyData: PolicyData,
    tagsToUpdate: Record<string, {name: string; enabled: boolean}>,
    tagListIndex: number,
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const policyTagListEntry = PolicyUtils.getTagListEntryByOrderWeight(policyData.tags, tagListIndex);

    if (!policyTagListEntry || !policyData.policy) {
        return;
    }

    const [policyTagListKey] = policyTagListEntry;
    const policyID = policyData.policy?.id;
    const tagKeys = Object.keys(tagsToUpdate);
    const policyTagsOptimisticData = buildTagUpdates<PolicyTag>(tagKeys, (key) => ({
        ...tagsToUpdate[key],
        errors: null,
        pendingFields: {
            enabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
        },
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
    }));
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_TAGS> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {
                    [policyTagListKey]: {
                        tags: policyTagsOptimisticData,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {
                    [policyTagListKey]: {
                        tags: buildTagUpdates<PolicyTag>(tagKeys, (key) => ({
                            ...tagsToUpdate[key],
                            errors: null,
                            pendingFields: {
                                enabled: null,
                            },
                            pendingAction: null,
                        })),
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {
                    [policyTagListKey]: {
                        tags: buildTagUpdates<PolicyTag>(tagKeys, (key) => ({
                            ...tagsToUpdate[key],
                            errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.tags.genericFailureMessage'),
                            pendingFields: {
                                enabled: null,
                            },
                            pendingAction: null,
                        })),
                    },
                },
            },
        ],
    };

    const autoSelections = pushTransactionAutoSelectionsOnyxData(
        onyxData,
        policyData,
        {},
        {},
        {
            [policyTagListKey]: {
                tags: policyTagsOptimisticData,
            },
        },
    );
    pushTransactionViolationsOnyxData(
        onyxData,
        policyData,
        isVendorMatchingBetaEnabled,
        {},
        {},
        {
            [policyTagListKey]: {
                tags: policyTagsOptimisticData,
            },
        },
        autoSelections,
    );

    const parameters: SetPolicyTagsEnabled = {
        policyID,
        tags: JSON.stringify(tagKeys.map((key) => tagsToUpdate[key])),
        tagListIndex,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_TAGS_ENABLED, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

function deletePolicyTags(
    policyData: PolicyData,
    tagsToDelete: string[],
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const policyID = policyData.policy?.id;
    const policyTag = PolicyUtils.getTagLists(policyData.tags)?.at(0);

    if (!policyTag) {
        return;
    }

    const policyTagsOptimisticData: Record<string, Record<string, NullishDeep<PolicyTag>>> = {
        [policyTag.name]: {
            tags: buildTagUpdates<Partial<OnyxValueWithOfflineFeedback<PolicyTag>>>(tagsToDelete, () => ({
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                enabled: false,
            })),
        },
    };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_TAGS | typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: policyTagsOptimisticData,
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {
                    [policyTag.name]: {
                        tags: buildTagUpdates(tagsToDelete, () => null),
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {
                    [policyTag.name]: {
                        tags: buildTagUpdates(tagsToDelete, (tagName) => ({
                            pendingAction: null,
                            errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.tags.deleteFailureMessage'),
                            enabled: !!policyTag.tags[tagName]?.enabled,
                        })),
                    },
                },
            },
        ],
    };

    const autoSelections = pushTransactionAutoSelectionsOnyxData(onyxData, policyData, {}, {}, policyTagsOptimisticData);

    pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, {}, {}, policyTagsOptimisticData, autoSelections);
    const parameters = {
        policyID,
        tags: JSON.stringify(tagsToDelete),
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.DELETE_POLICY_TAGS, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

type ClearPolicyTagErrorsProps = {
    policyID: string;
    tagName: string;
    tagListIndex: number;
    policyTags: OnyxEntry<PolicyTagLists>;
};

function clearPolicyTagErrors({policyID, tagName, tagListIndex, policyTags}: ClearPolicyTagErrorsProps) {
    const tagListEntry = PolicyUtils.getTagListEntryByOrderWeight(policyTags, tagListIndex);
    const tag = tagListEntry?.[1]?.tags?.[tagName];
    if (!tagListEntry || !tag) {
        return;
    }
    const [tagListKey] = tagListEntry;

    if (tag.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) {
        Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, {
            [tagListKey]: {
                tags: {
                    [tagName]: null,
                },
            },
        });
        return;
    }

    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, {
        [tagListKey]: {
            tags: {
                [tagName]: {
                    errors: null,
                    pendingAction: null,
                },
            },
        },
    });
}

type ClearPolicyTagListErrorFieldProps = {
    policyID: string;
    tagListIndex: number;
    errorField: string;
    policyTags: OnyxEntry<PolicyTagLists>;
};

function clearPolicyTagListErrorField({policyID, tagListIndex, errorField, policyTags}: ClearPolicyTagListErrorFieldProps) {
    const policyTagListEntry = PolicyUtils.getTagListEntryByOrderWeight(policyTags, tagListIndex);

    if (!policyTagListEntry || !policyTagListEntry[1].name) {
        return;
    }

    const [policyTagListKey] = policyTagListEntry;

    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, {
        [policyTagListKey]: {
            errorFields: {
                [errorField]: null,
            },
        },
    });
}

type ClearPolicyTagListErrorsProps = {
    policyID: string;
    tagListIndex: number;
    policyTags: OnyxEntry<PolicyTagLists>;
};

function clearPolicyTagListErrors({policyID, tagListIndex, policyTags}: ClearPolicyTagListErrorsProps) {
    const policyTagListEntry = PolicyUtils.getTagListEntryByOrderWeight(policyTags, tagListIndex);

    if (!policyTagListEntry || !policyTagListEntry[1].name) {
        return;
    }

    const [policyTagListKey] = policyTagListEntry;

    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, {
        [policyTagListKey]: {
            errors: null,
        },
    });
}

function renamePolicyTag(
    policyData: PolicyData,
    policyTag: {oldName: string; newName: string},
    tagListIndex: number,
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const policyID = policyData.policy?.id;
    const tagListEntry = PolicyUtils.getTagListEntryByOrderWeight(policyData.tags, tagListIndex);
    if (!tagListEntry) {
        return;
    }
    const [tagListKey, tagList] = tagListEntry;
    const tag = tagList.tags?.[policyTag.oldName];
    const oldTagName = policyTag.oldName;
    const newTagName = PolicyUtils.escapeTagName(policyTag.newName);

    const policyTagRule = PolicyUtils.getTagApproverRule(policyData.policy, oldTagName);
    const approvalRules = policyData.policy?.rules?.approvalRules ?? [];
    const updatedApprovalRules: ApprovalRule[] = lodashCloneDeep(approvalRules);

    // Its related by name, so the corresponding rule has to be updated to handle offline scenario
    if (policyTagRule) {
        const indexToUpdate = updatedApprovalRules.findIndex((rule) => rule.id === policyTagRule.id);
        policyTagRule.applyWhen = policyTagRule.applyWhen.map((ruleCondition) => {
            const {value, field, condition} = ruleCondition;

            if (value === policyTag.oldName && field === CONST.POLICY.FIELDS.TAG && condition === CONST.POLICY.RULE_CONDITIONS.MATCHES) {
                return {...ruleCondition, value: policyTag.newName};
            }

            return ruleCondition;
        });
        updatedApprovalRules[indexToUpdate] = policyTagRule;
    }

    const policyOptimisticData: Partial<Policy> = {
        rules: {
            approvalRules: updatedApprovalRules,
        },
    };

    const policyTagsOptimisticData: Record<string, Record<string, NullishDeep<PolicyTag>>> = {
        [tagListKey]: {
            tags: {
                [oldTagName]: null,
                [newTagName]: {
                    ...tag,
                    name: newTagName,
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    pendingFields: {
                        ...tag.pendingFields,
                        name: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                    previousTagName: oldTagName,
                    errors: null,
                },
            },
        },
    };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_TAGS | typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: policyTagsOptimisticData,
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
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {
                    [tagListKey]: {
                        tags: {
                            [newTagName]: {
                                pendingAction: null,
                                pendingFields: {
                                    ...tag.pendingFields,
                                    name: null,
                                },
                            },
                        },
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {
                    [tagListKey]: {
                        tags: {
                            [newTagName]: null,
                            [oldTagName]: {
                                ...tag,
                                pendingAction: null,
                                pendingFields: {
                                    ...tag.pendingFields,
                                    name: null,
                                },
                                errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.tags.genericFailureMessage'),
                                previousTagName: newTagName,
                            },
                        },
                    },
                },
            },
        ],
    };

    pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, policyOptimisticData, {}, policyTagsOptimisticData);
    const parameters: RenamePolicyTagsParams = {
        policyID,
        oldName: oldTagName,
        newName: newTagName,
        tagListIndex,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.RENAME_POLICY_TAG, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

// Builds a POLICY_TAGS update that sets every tag in the given lists to `enabled`.
function buildPolicyTagsEnabledData(policyTags: PolicyTagLists, enabled: boolean): Record<string, Partial<PolicyTagList>> {
    return Object.fromEntries(
        Object.entries(policyTags).map(([listName, tagList]): [string, Partial<PolicyTagList>] => [
            listName,
            {tags: Object.fromEntries(Object.entries(tagList.tags ?? {}).map(([tagName, tag]): [string, PolicyTag] => [tagName, {...tag, enabled}]))},
        ]),
    );
}

// Builds a POLICY_TAGS update that restores every list's tags to their current state (used as failure data).
function buildPolicyTagsRestoreData(policyTags: PolicyTagLists): Record<string, Partial<PolicyTagList>> {
    return Object.fromEntries(Object.entries(policyTags).map(([listName, tagList]): [string, Partial<PolicyTagList>] => [listName, {tags: tagList.tags}]));
}

function enablePolicyTags(policyData: PolicyData, enabled: boolean, isVendorMatchingBetaEnabled: boolean | undefined) {
    const policyID = policyData.policy?.id;
    const policyOptimisticData = {
        areTagsEnabled: enabled,
        pendingFields: {
            areTagsEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
        },
    };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.POLICY_TAGS> = {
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
                    pendingFields: {
                        areTagsEnabled: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    areTagsEnabled: !enabled,
                    pendingFields: {
                        areTagsEnabled: null,
                    },
                },
            },
        ],
    };

    // BE flags only the first tag level out of policy when the Tags feature is toggled, so scope the optimistic
    // enable/disable to that list to mirror it.
    const firstTagList = PolicyUtils.getTagLists(policyData.tags).at(0);
    const firstTagListData: PolicyTagLists = firstTagList ? {[firstTagList.name]: firstTagList} : {};

    if (Object.keys(policyData.tags).length === 0) {
        const defaultTagList: PolicyTagLists = {
            Tag: {
                name: 'Tag',
                orderWeight: 0,
                required: false,
                tags: {},
            },
        };
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
            value: CONST.POLICY.DEFAULT_TAG_LIST,
        });
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
            value: null,
        });
        pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, policyOptimisticData, {}, defaultTagList);
    } else if (!enabled) {
        const policyTagsOptimisticData = buildPolicyTagsEnabledData(firstTagListData, false);

        onyxData.optimisticData?.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: policyTagsOptimisticData,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    requiresTag: false,
                },
            },
        );
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
            value: buildPolicyTagsRestoreData(firstTagListData),
        });

        const autoSelections = pushTransactionAutoSelectionsOnyxData(onyxData, policyData, {...policyOptimisticData, requiresTag: false}, {}, policyTagsOptimisticData);

        pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, {...policyOptimisticData, requiresTag: false}, {}, policyTagsOptimisticData, autoSelections);
    } else if (firstTagList && Object.keys(firstTagList.tags ?? {}).length > 0) {
        const policyTagsOptimisticData = buildPolicyTagsEnabledData(firstTagListData, true);

        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
            value: policyTagsOptimisticData,
        });
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
            value: buildPolicyTagsRestoreData(firstTagListData),
        });

        pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, policyOptimisticData, {}, policyTagsOptimisticData);
    } else {
        pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, policyOptimisticData);
    }

    const parameters: EnablePolicyTagsParams = {policyID, enabled};

    // We can't use writeWithNoDuplicatesEnableFeatureConflicts because the tags data is also changed when disabling/enabling this feature
    API.write(WRITE_COMMANDS.ENABLE_POLICY_TAGS, parameters, onyxData);

    if (enabled && getIsNarrowLayout()) {
        goBackWhenEnableFeature();
    }
}

function cleanPolicyTags(policyID: string, shouldRestoreRequiresTagAfterTagCreate = false) {
    if (shouldRestoreRequiresTagAfterTagCreate) {
        // Remember this locally because the clean response can leave policy.requiresTag false until the next policy refresh.
        Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {pendingRequiresTagRestore: true});
    }

    // We do not have any optimistic data or success data for this command as this action cannot be done offline
    API.write(WRITE_COMMANDS.CLEAN_POLICY_TAGS, {policyID});
}

function setImportedSpreadsheetIsImportingMultiLevelTags(isImportingMultiLevelTags: boolean) {
    Onyx.merge(ONYXKEYS.IMPORTED_SPREADSHEET, {isImportingMultiLevelTags});
}

function setImportedSpreadsheetIsImportingIndependentMultiLevelTags(isImportingIndependentMultiLevelTags: boolean) {
    Onyx.merge(ONYXKEYS.IMPORTED_SPREADSHEET, {isImportingIndependentMultiLevelTags});
}

function setImportedSpreadsheetIsAppendingToExistingLists(isAppendingToExistingLists: boolean) {
    Onyx.merge(ONYXKEYS.IMPORTED_SPREADSHEET, {isAppendingToExistingLists});
}

function setImportedSpreadsheetIsFirstLineHeader(containsHeader: boolean) {
    Onyx.merge(ONYXKEYS.IMPORTED_SPREADSHEET, {containsHeader});
}

function setImportedSpreadsheetIsGLAdjacent(isGLAdjacent: boolean) {
    Onyx.merge(ONYXKEYS.IMPORTED_SPREADSHEET, {isGLAdjacent});
}

function importMultiLevelTags(policyID: string, spreadsheet: ImportedSpreadsheet | undefined): Promise<ImportFinalModal> {
    if (!spreadsheet) {
        return Promise.resolve(getImportFailedFinalModal());
    }

    const importFinalModalID = getImportFinalModalID();
    const importFinalModalResult = waitForImportFinalModal(importFinalModalID);
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.IMPORTED_SPREADSHEET>> = [
        getImportFinalModalOnyxData(importFinalModalID, getImportFailedFinalModal()),
    ];
    // When appending, the accounting connection tag lists are kept, so a failed append shouldn't change whether the policy has multiple tag lists
    if (!spreadsheet.isAppendingToExistingLists) {
        failureData.unshift({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                hasMultipleTagLists: false,
            },
        });
    }
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.IMPORTED_SPREADSHEET> = {
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    hasMultipleTagLists: true,
                },
            },
            getImportFinalModalOnyxData(importFinalModalID, getImportMultiLevelTagsFinalModal()),
        ],
        failureData,
    };

    return new Promise((resolve) => {
        readFileAsync(
            spreadsheet.fileURI ?? '',
            spreadsheet.fileName ?? CONST.MULTI_LEVEL_TAGS_FILE_NAME,
            (file) => {
                const parameters: ImportMultiLevelTagsParams = {
                    policyID,
                    isFirstLineHeader: spreadsheet.containsHeader,
                    isIndependent: spreadsheet.isImportingIndependentMultiLevelTags,
                    isGLAdjacent: spreadsheet.isGLAdjacent,
                    appendToExistingLists: !!spreadsheet.isAppendingToExistingLists,
                    file,
                };

                API.write(WRITE_COMMANDS.IMPORT_MULTI_LEVEL_TAGS, parameters, onyxData)
                    .then(() => importFinalModalResult.promise)
                    .then(resolve)
                    .catch(() => {
                        importFinalModalResult.cancel();
                        resolve(getImportFailedFinalModal());
                    });
            },
            () => {
                importFinalModalResult.cancel();
                resolve(getImportFailedFinalModal());
            },
            spreadsheet.fileType ?? CONST.SHARE_FILE_MIMETYPE.CSV,
        );
    });
}

function renamePolicyTagList(
    policyID: string,
    policyTagListName: {oldName: string; newName: string},
    policyTags: OnyxEntry<PolicyTagLists>,
    tagListIndex: number,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const newName = policyTagListName.newName;
    const oldName = policyTagListName.oldName;
    // Tag list names can repeat, so find the list being renamed by its orderWeight and use its Onyx key, which can differ from its name
    const oldTagListEntry = PolicyUtils.getTagListEntryByOrderWeight(policyTags, tagListIndex);
    if (!oldTagListEntry) {
        return;
    }
    const [oldTagListKey, oldPolicyTags] = oldTagListEntry;
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_TAGS> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {
                    [oldTagListKey]: null,
                    [newName]: {...oldPolicyTags, name: newName, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, errors: null},
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {
                    [newName]: {pendingAction: null},
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {
                    [newName]: null,
                    [oldTagListKey]: {
                        ...oldPolicyTags,
                        pendingAction: null,
                        errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.tags.genericFailureMessage'),
                    },
                },
            },
        ],
    };

    const parameters: RenamePolicyTagListParams = {
        policyID,
        oldName,
        newName,
        tagListIndex,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.RENAME_POLICY_TAG_LIST, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

/** extraPolicyUpdate folds a caller's same-save requiresCategory change into this action's single violation recompute. */
function setPolicyRequiresTag(
    policyData: PolicyData,
    requiresTag: boolean,
    isVendorMatchingBetaEnabled: boolean | undefined,
    extraPolicyUpdate: Partial<Policy> = {},
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const policyID = policyData.policy?.id;

    const policyOptimisticData: Partial<Policy> = {
        ...extraPolicyUpdate,
        requiresTag,
        // A manual toggle is explicit, so any pending switch-level restore intent is no longer needed.
        pendingRequiresTagRestore: null,
        errors: {requiresTag: null},
        pendingFields: {
            requiresTag: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
        },
    };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.POLICY_TAGS> = {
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
                        requiresTag: null,
                    },
                    pendingFields: {
                        requiresTag: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    requiresTag: !requiresTag,
                    errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.tags.genericFailureMessage'),
                    pendingFields: {
                        requiresTag: null,
                    },
                },
            },
        ],
    };

    const tagListKeys = Object.keys(policyData.tags);
    const getUpdatedTagsData = (required: boolean) => buildTagUpdates(tagListKeys, () => ({required}));

    const getUpdatedTagsOnyxData = (required: boolean): OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY_TAGS> => ({
        key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
        onyxMethod: Onyx.METHOD.MERGE,
        value: getUpdatedTagsData(required),
    });

    onyxData.optimisticData?.push(getUpdatedTagsOnyxData(requiresTag));
    onyxData.failureData?.push(getUpdatedTagsOnyxData(!requiresTag));
    onyxData.successData?.push(getUpdatedTagsOnyxData(requiresTag));

    pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, policyOptimisticData, {}, getUpdatedTagsData(requiresTag));
    const parameters: SetPolicyRequiresTag = {
        policyID,
        requiresTag,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_REQUIRES_TAG, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

function setPolicyShowTagGLCodes(policyID: string | undefined, showTagGLCodes: boolean, currentShowTagGLCodes: boolean | undefined) {
    if (!policyID) {
        return;
    }

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    showTagGLCodes,
                    errorFields: {
                        showTagGLCodes: null,
                    },
                    pendingFields: {
                        showTagGLCodes: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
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
                        showTagGLCodes: null,
                    },
                    pendingFields: {
                        showTagGLCodes: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    showTagGLCodes: currentShowTagGLCodes,
                    errorFields: {
                        showTagGLCodes: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.tags.genericFailureMessage'),
                    },
                    pendingFields: {
                        showTagGLCodes: null,
                    },
                },
            },
        ],
    };

    const parameters: SetPolicyShowTagGLCodesParams = {
        policyID,
        enabled: showTagGLCodes,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_SHOW_TAG_GL_CODES, parameters, onyxData);
}

function setPolicyTagsRequired(policyData: PolicyData, requiresTag: boolean, tagListIndex: number, isVendorMatchingBetaEnabled: boolean | undefined) {
    const policyTagListEntry = PolicyUtils.getTagListEntryByOrderWeight(policyData.tags, tagListIndex);
    if (!policyTagListEntry || !policyTagListEntry[1].name) {
        return;
    }

    const [policyTagListKey, policyTag] = policyTagListEntry;

    const policyID = policyData.policy?.id;
    const policyTagsOptimisticData = {
        [policyTagListKey]: {
            required: requiresTag,
            pendingFields: {required: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            errorFields: {required: null},
        },
    };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_TAGS> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: policyTagsOptimisticData,
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {
                    [policyTagListKey]: {
                        pendingFields: {required: null},
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {
                    [policyTagListKey]: {
                        required: policyTag.required,
                        pendingFields: {required: null},
                        errorFields: {
                            required: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.tags.genericFailureMessage'),
                        },
                    },
                },
            },
        ],
    };

    pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, {}, {}, policyTagsOptimisticData);
    const parameters: SetPolicyTagsRequired = {
        policyID,
        tagListIndex,
        requireTagList: requiresTag,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_TAGS_REQUIRED, parameters, onyxData);
}

/**
 * Applies a mix of required and optional across independent tag levels in one save, keyed by orderWeight.
 *
 * Violations are recomputed once from the combined end state. Calling setPolicyTagsRequired per level instead would hand
 * each request only its own level's change against the same pre-save snapshot, and since the recompute SETs the violations
 * key, the last request would overwrite the others — e.g. requiring Region while clearing Department would drop the
 * Missing Region violation the first half just added.
 */
function setPolicyTagLevelsRequired(
    policyData: PolicyData,
    requiredByOrderWeight: Record<number, boolean>,
    isVendorMatchingBetaEnabled: boolean | undefined,
    extraPolicyUpdate: Partial<Policy> = {},
) {
    const policyID = policyData.policy?.id;
    if (!policyID || !policyData.tags) {
        return;
    }

    // Keep each list's Onyx key, since tag list names can repeat
    const changedTagListEntries = Object.entries(policyData.tags).filter(([, tagList]) => !!tagList.name && requiredByOrderWeight[tagList.orderWeight] !== undefined);
    if (changedTagListEntries.length === 0) {
        return;
    }

    const combinedTagsUpdate: Record<string, Partial<PolicyTagList>> = {};
    for (const [tagListKey, tagList] of changedTagListEntries) {
        combinedTagsUpdate[tagListKey] = {required: requiredByOrderWeight[tagList.orderWeight]};
    }

    // ViolationsUtils gates every tag violation behind policy.requiresTag, so mirror what the backend derives from the
    // levels instead of waiting for the next policy refresh.
    const requiresTag = Object.values(policyData.tags).some((tagList) => requiredByOrderWeight[tagList.orderWeight] ?? !!tagList.required);
    const policyUpdate: Partial<Policy> = {...extraPolicyUpdate, requiresTag};

    const buildOnyxData = (tagListEntries: Array<[string, PolicyTagLists[string]]>, isRequired: boolean, shouldRecomputeViolations: boolean) => {
        const optimisticValue: Record<string, Partial<PolicyTagLists[string]>> = {};
        const successValue: Record<string, Partial<PolicyTagLists[string]>> = {};
        const failureValue: Record<string, Partial<PolicyTagLists[string]>> = {};

        for (const [tagListKey, tagList] of tagListEntries) {
            optimisticValue[tagListKey] = {
                required: isRequired,
                pendingFields: {required: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                errorFields: {required: null},
            };
            successValue[tagListKey] = {pendingFields: {required: null}};
            failureValue[tagListKey] = {
                required: tagList.required,
                pendingFields: {required: null},
                errorFields: {required: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.tags.genericFailureMessage')},
            };
        }

        const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.POLICY_TAGS> = {
            optimisticData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, value: optimisticValue}],
            successData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, value: successValue}],
            failureData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, value: failureValue}],
        };

        // Only the request that owns the recompute writes the derived policy flags, so the other can't revert them.
        if (shouldRecomputeViolations) {
            onyxData.optimisticData?.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`, value: policyUpdate});
            onyxData.failureData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {requiresTag: policyData.policy?.requiresTag ?? false},
            });
            pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, policyUpdate, {}, combinedTagsUpdate);
        }

        return onyxData;
    };

    // The command carries a single isRequired, so mixed directions still need one request each. Only the first one carries
    // the violation recompute, so the second can't overwrite it.
    let hasRecomputedViolations = false;
    for (const isRequired of [true, false]) {
        const tagListEntriesForDirection = changedTagListEntries.filter(([, tagList]) => requiredByOrderWeight[tagList.orderWeight] === isRequired);
        if (tagListEntriesForDirection.length === 0) {
            continue;
        }

        const onyxData = buildOnyxData(tagListEntriesForDirection, isRequired, !hasRecomputedViolations);
        hasRecomputedViolations = true;

        const parameters: SetPolicyTagListsRequired = {
            policyID,
            tagListIndexes: tagListEntriesForDirection.map(([, tagList]) => tagList.orderWeight),
            isRequired,
        };

        API.write(WRITE_COMMANDS.SET_POLICY_TAG_LISTS_REQUIRED, parameters, onyxData);
    }
}

type SetPolicyTagGLCodeProps = {
    policyID: string;
    tagName: string;
    tagListIndex: number;
    glCode: string;
    policyTags: OnyxEntry<PolicyTagLists>;
    parentTagsFilter?: string;
};

function setPolicyTagGLCode({policyID, tagName, tagListIndex, glCode, policyTags, parentTagsFilter}: SetPolicyTagGLCodeProps) {
    const tagListEntry = PolicyUtils.getTagListEntryByOrderWeight(policyTags, tagListIndex);
    const policyTagEntry = PolicyUtils.findPolicyTagEntryByParentFilter(tagListEntry?.[1]?.tags, tagName, parentTagsFilter);

    if (!tagListEntry || !policyTagEntry) {
        return;
    }

    const [tagListKey, {name: tagListName}] = tagListEntry;

    const {tag: policyTagToUpdate, tagKey} = policyTagEntry;

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_TAGS> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {
                    [tagListKey]: {
                        tags: {
                            [tagKey]: {
                                ...policyTagToUpdate,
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
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {
                    [tagListKey]: {
                        tags: {
                            [tagKey]: {
                                errors: null,
                                pendingAction: null,
                                pendingFields: {
                                    // eslint-disable-next-line @typescript-eslint/naming-convention
                                    'GL Code': null,
                                },
                            },
                        },
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {
                    [tagListKey]: {
                        tags: {
                            [tagKey]: {
                                ...policyTagToUpdate,
                                errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.tags.updateGLCodeFailureMessage'),
                            },
                        },
                    },
                },
            },
        ],
    };

    const parameters: UpdatePolicyTagGLCodeParams = {
        policyID,
        tagName: policyTagToUpdate.name,
        tagListName,
        tagListIndex,
        glCode,
        ...(parentTagsFilter ? {parentTagsFilter} : {}),
    };

    API.write(WRITE_COMMANDS.UPDATE_POLICY_TAG_GL_CODE, parameters, onyxData);
}

function setPolicyTagApprover(policy: OnyxEntry<Policy>, tag: string, approver: string) {
    if (!policy?.id) {
        return;
    }
    const policyID = policy.id;
    const prevApprovalRules = policy?.rules?.approvalRules ?? [];
    const approverRuleToUpdate = PolicyUtils.getTagApproverRule(policy, tag);
    const filteredApprovalRules = approverRuleToUpdate ? prevApprovalRules.filter((rule) => rule !== approverRuleToUpdate) : prevApprovalRules;
    const toBeUnselected = approverRuleToUpdate?.approver === approver;

    const updatedApproverRule = approverRuleToUpdate
        ? {...approverRuleToUpdate, approver}
        : {
              applyWhen: [
                  {
                      condition: CONST.POLICY.RULE_CONDITIONS.MATCHES,
                      field: CONST.POLICY.FIELDS.TAG,
                      value: tag,
                  },
              ],
              approver,
              id: '-1',
          };

    const updatedApprovalRules = toBeUnselected ? filteredApprovalRules : [...filteredApprovalRules, updatedApproverRule];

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
        successData: [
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
                        approvalRules: prevApprovalRules,
                    },
                },
            },
        ],
    };

    const parameters: SetPolicyTagApproverParams = {
        policyID,
        tagName: tag,
        approver: toBeUnselected ? null : approver,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_TAG_APPROVER, parameters, onyxData);
}

/**
 * Sets which of one tag list's tags the given members can use. Saving replaces the members' allowed tags in that list
 * with the given ones. The API takes the list's name, while Onyx keys the list by its entry key, which can differ.
 *
 * The pending state and any error go on the members, under the list's own field, so each list's row on member details
 * shows its own state and the Tags page doesn't get red dots.
 */
function setPolicyMemberTagVisibility(
    policyID: string,
    accountIDs: number[],
    tagListOrderWeight: number,
    tags: string[],
    policyTags: OnyxEntry<PolicyTagLists>,
    policyMemberAccountIDs: number[],
    memberLogins: string[],
) {
    const tagListEntry = PolicyUtils.getTagListEntryByOrderWeight(policyTags, tagListOrderWeight);
    if (!tagListEntry) {
        return;
    }
    const [tagListKey, tagList] = tagListEntry;
    const fieldKey = PolicyUtils.getTagVisibilityFieldKey(tagList.name);

    const optimisticTags: Record<string, NullishDeep<PolicyTag>> = {};
    const successTags: Record<string, NullishDeep<PolicyTag>> = {};
    const failureTags: Record<string, NullishDeep<PolicyTag>> = {};

    const visibleToPatches = getMemberVisibilityPatches(tagList.tags, accountIDs, tags, policyMemberAccountIDs);
    for (const [tagName, {optimisticVisibleTo, failureVisibleTo}] of Object.entries(visibleToPatches)) {
        optimisticTags[tagName] = {
            visibleTo: optimisticVisibleTo,
            pendingFields: {visibleTo: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        };
        successTags[tagName] = {
            pendingFields: {visibleTo: null},
        };
        failureTags[tagName] = {
            visibleTo: failureVisibleTo,
            pendingFields: {visibleTo: null},
        };
    }

    const buildEmployeeList = (employee: PolicyEmployee): PolicyEmployeeList => Object.fromEntries(memberLogins.map((login) => [login, employee]));

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY_TAGS | typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {[tagListKey]: {tags: optimisticTags}},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    employeeList: buildEmployeeList({
                        pendingFields: {[fieldKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                        errorFields: {[fieldKey]: null},
                    }),
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {[tagListKey]: {tags: successTags}},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    employeeList: buildEmployeeList({pendingFields: {[fieldKey]: null}}),
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`,
                value: {[tagListKey]: {tags: failureTags}},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    employeeList: buildEmployeeList({
                        pendingFields: {[fieldKey]: null},
                        errorFields: {[fieldKey]: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                    }),
                },
            },
        ],
    };

    const parameters: SetPolicyMemberTagVisibilityParams = {
        policyID,
        accountIDList: JSON.stringify(accountIDs),
        tagListName: tagList.name,
        tags: JSON.stringify(tags),
    };

    API.write(WRITE_COMMANDS.SET_POLICY_MEMBER_TAG_VISIBILITY, parameters, onyxData);
}

function clearPolicyMemberTagVisibilityError(policyID: string, memberLogin: string, tagListName: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        employeeList: {
            [memberLogin]: {errorFields: {[PolicyUtils.getTagVisibilityFieldKey(tagListName)]: null}},
        },
    });
}

function downloadTagsCSV(policyID: string, onDownloadFailed: () => void, translate: LocalizedTranslate) {
    const finalParameters = enhanceParameters(WRITE_COMMANDS.EXPORT_TAGS_CSV, {
        policyID,
    });
    const fileName = 'Tags.csv';

    const formData = new FormData();
    for (const [key, value] of Object.entries(finalParameters)) {
        formData.append(key, String(value));
    }

    fileDownload(translate, ApiUtils.getCommandURL({command: WRITE_COMMANDS.EXPORT_TAGS_CSV}), fileName, '', false, formData, CONST.NETWORK.METHOD.POST, onDownloadFailed);
}

function downloadMultiLevelTagsCSV(policyID: string, onDownloadFailed: () => void, hasDependentTags: boolean, translate: LocalizedTranslate) {
    const command = hasDependentTags ? WRITE_COMMANDS.EXPORT_MULTI_LEVEL_DEPENDENT_TAGS_CSV : WRITE_COMMANDS.EXPORT_MULTI_LEVEL_INDEPENDENT_TAGS_CSV;

    const finalParameters = enhanceParameters(command, {
        policyID,
    });
    const fileName = 'MultiLevelTags.csv';

    const formData = new FormData();
    for (const [key, value] of Object.entries(finalParameters)) {
        formData.append(key, String(value));
    }

    fileDownload(translate, ApiUtils.getCommandURL({command}), fileName, '', false, formData, CONST.NETWORK.METHOD.POST, onDownloadFailed);
}

export {
    buildOptimisticPolicyRecentlyUsedTags,
    setPolicyRequiresTag,
    setPolicyShowTagGLCodes,
    setPolicyTagLevelsRequired,
    setPolicyTagsRequired,
    createPolicyTag,
    clearPolicyTagErrors,
    clearPolicyTagListErrors,
    clearPolicyTagListErrorField,
    deletePolicyTags,
    enablePolicyTags,
    openPolicyTagsPage,
    renamePolicyTag,
    renamePolicyTagList,
    setWorkspaceTagEnabled,
    setPolicyTagGLCode,
    setPolicyTagApprover,
    setPolicyMemberTagVisibility,
    clearPolicyMemberTagVisibilityError,
    importPolicyTags,
    downloadTagsCSV,
    downloadMultiLevelTagsCSV,
    cleanPolicyTags,
    setImportedSpreadsheetIsImportingMultiLevelTags,
    setImportedSpreadsheetIsImportingIndependentMultiLevelTags,
    setImportedSpreadsheetIsAppendingToExistingLists,
    setImportedSpreadsheetIsFirstLineHeader,
    setImportedSpreadsheetIsGLAdjacent,
    importMultiLevelTags,
};
