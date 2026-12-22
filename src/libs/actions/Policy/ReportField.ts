import * as API from '@libs/API';
import type {
    CreateWorkspaceInvoiceFieldListValueParams,
    CreateWorkspaceInvoiceFieldParams,
    CreateWorkspaceReportFieldListValueParams,
    CreateWorkspaceReportFieldParams,
    DeletePolicyInvoiceField,
    DeletePolicyReportField,
    EnableWorkspaceInvoiceFieldListValueParams,
    EnableWorkspaceReportFieldListValueParams,
    OpenPolicyReportFieldsPageParams,
    RemoveWorkspaceInvoiceFieldListValueParams,
    RemoveWorkspaceReportFieldListValueParams,
    UpdateWorkspaceInvoiceFieldInitialValueParams,
    UpdateWorkspaceReportFieldInitialValueParams,
} from '@libs/API/parameters';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import * as ErrorUtils from '@libs/ErrorUtils';
import Log from '@libs/Log';
import * as ReportUtils from '@libs/ReportUtils';
import * as WorkspaceReportFieldUtils from '@libs/WorkspaceReportFieldUtils';

import type {OnboardingTaskCompletionOnyxData} from '@userActions/Task';
import {withReviewWorkspaceSettingsTaskData} from '@userActions/Task';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {WorkspaceReportFieldForm} from '@src/types/form/WorkspaceReportFieldForm';
import INPUT_IDS from '@src/types/form/WorkspaceReportFieldForm';
import type {Policy, PolicyReportField, Report} from '@src/types/onyx';
import type {OnyxValueWithOfflineFeedback} from '@src/types/onyx/OnyxCommon';
import type {OnyxData} from '@src/types/onyx/Request';

import type {OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import {deepEqual} from 'fast-equals';
import cloneDeep from 'lodash/cloneDeep';
import Onyx from 'react-native-onyx';

type CreateReportFieldsListValueParams = {
    valueName: string;
    listValues: string[];
    disabledListValues: boolean[];
};

type RenameReportFieldsListValueParams = {
    valueIndex: number;
    newValueName: string;
    listValues: string[];
};

type SetReportFieldsListValueEnabledParams = {
    valueIndexes: number[];
    enabled: boolean;
    disabledListValues: boolean[];
};

type DeleteReportFieldsListValueParams = {
    valueIndexes: number[];
    listValues: string[];
    disabledListValues: boolean[];
};

type CreateReportFieldParams = Pick<WorkspaceReportFieldForm, 'name' | 'type' | 'initialValue'> & {
    listValues: string[];
    disabledListValues: boolean[];
    policyReportIDs: Array<string | undefined> | undefined;
    isInvoiceField?: boolean;
    policy: OnyxEntry<Policy>;
    reviewWorkspaceSettingsTaskData?: OnboardingTaskCompletionOnyxData;
};

type DeleteReportFieldsParams = {
    reportFieldsToUpdate: string[];
    policy: OnyxEntry<Policy>;
    reports: OnyxCollection<Report>;
    reviewWorkspaceSettingsTaskData?: OnboardingTaskCompletionOnyxData;
};

type RemoveReportFieldListValueParams = {
    valueIndexes: number[];
    reportFieldID: string;
    policy: OnyxEntry<Policy>;
};

type AddReportFieldListValueParams = {
    valueName: string;
    reportFieldID: string;
    policy: OnyxEntry<Policy>;
};

type UpdateReportFieldListValueEnabledParams = {
    valueIndexes: number[];
    enabled: boolean;
    reportFieldID: string;
    policy: OnyxEntry<Policy>;
};

type UpdateReportFieldInitialValueParams = {
    newInitialValue: string;
    reportFieldID: string;
    policy: OnyxEntry<Policy>;
    reviewWorkspaceSettingsTaskData?: OnboardingTaskCompletionOnyxData;
};

function openPolicyReportFieldsPage(policyID: string) {
    if (!policyID) {
        Log.warn('openPolicyReportFieldsPage invalid params', {policyID});
        return;
    }

    const params: OpenPolicyReportFieldsPageParams = {
        policyID,
    };

    API.read(READ_COMMANDS.OPEN_POLICY_REPORT_FIELDS_PAGE, params);
}

function openPolicyInvoicesPage(policyID: string) {
    if (!policyID) {
        Log.warn('openPolicyInvoicesPage invalid params', {policyID});
        return;
    }

    const params: OpenPolicyReportFieldsPageParams = {
        policyID,
    };

    API.read(READ_COMMANDS.OPEN_POLICY_INVOICES_PAGE, params);
}

/**
 * Sets the initial form values for the workspace report fields form.
 */
function setInitialCreateReportFieldsForm() {
    Onyx.set(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM_DRAFT, {
        [INPUT_IDS.NAME]: '',
        [INPUT_IDS.TYPE]: '',
        [INPUT_IDS.INITIAL_VALUE]: '',
    });
}

/**
 * Creates a new list value in the workspace report fields form.
 */
function createReportFieldsListValue({valueName, listValues, disabledListValues}: CreateReportFieldsListValueParams) {
    Onyx.merge(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM_DRAFT, {
        [INPUT_IDS.LIST_VALUES]: [...listValues, valueName],
        [INPUT_IDS.DISABLED_LIST_VALUES]: [...disabledListValues, false],
    });
}

/**
 * Renames a list value in the workspace report fields form.
 */
function renameReportFieldsListValue({valueIndex, newValueName, listValues}: RenameReportFieldsListValueParams) {
    const listValuesCopy = [...listValues];
    listValuesCopy[valueIndex] = newValueName;

    Onyx.merge(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM_DRAFT, {
        [INPUT_IDS.LIST_VALUES]: listValuesCopy,
    });
}

/**
 * Sets the enabled state of a list value in the workspace report fields form.
 */
function setReportFieldsListValueEnabled({valueIndexes, enabled, disabledListValues}: SetReportFieldsListValueEnabledParams) {
    const disabledListValuesCopy = [...disabledListValues];

    for (const valueIndex of valueIndexes) {
        disabledListValuesCopy[valueIndex] = !enabled;
    }

    Onyx.merge(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM_DRAFT, {
        [INPUT_IDS.DISABLED_LIST_VALUES]: disabledListValuesCopy,
    });
}

/**
 * Deletes a list value from the workspace report fields form.
 */
function deleteReportFieldsListValue({valueIndexes, listValues, disabledListValues}: DeleteReportFieldsListValueParams) {
    const listValuesCopy = [...listValues];
    const disabledListValuesCopy = [...disabledListValues];

    for (const valueIndex of valueIndexes.sort((a, b) => b - a)) {
        listValuesCopy.splice(valueIndex, 1);
        disabledListValuesCopy.splice(valueIndex, 1);
    }

    Onyx.merge(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM_DRAFT, {
        [INPUT_IDS.LIST_VALUES]: listValuesCopy,
        [INPUT_IDS.DISABLED_LIST_VALUES]: disabledListValuesCopy,
    });
}

/**
 * Creates a new report field.
 */
function createReportField({
    name,
    type,
    initialValue,
    listValues,
    disabledListValues,
    policyReportIDs,
    isInvoiceField = false,
    policy,
    reviewWorkspaceSettingsTaskData = {},
}: CreateReportFieldParams) {
    if (!policy) {
        Log.warn('Policy data is not present');
        return;
    }

    if (!type) {
        Log.warn('Report field type is not present');
        return;
    }

    const previousFieldList = policy?.fieldList ?? {};
    const target = isInvoiceField ? CONST.REPORT_FIELD_TARGETS.INVOICE : CONST.REPORT_FIELD_TARGETS.EXPENSE;
    const defaultFieldID = WorkspaceReportFieldUtils.generateFieldID(name);
    const defaultFieldKey = ReportUtils.getReportFieldKey(defaultFieldID);
    const defaultField = previousFieldList[defaultFieldKey];
    const shouldUseTargetSpecificFieldID = isInvoiceField || (defaultField && !WorkspaceReportFieldUtils.isReportFieldTargetValid(defaultField, target));
    const fieldID = shouldUseTargetSpecificFieldID ? WorkspaceReportFieldUtils.generateFieldID(name, target) : defaultFieldID;
    const fieldKey = ReportUtils.getReportFieldKey(fieldID);

    // User selected type Text but entered a formula Initial value, treat it as a Formula type for optimistic UI
    const shouldTreatTextAsFormula = type === CONST.REPORT_FIELD_TYPES.TEXT && WorkspaceReportFieldUtils.hasFormulaPartsInInitialValue(initialValue);
    const optimisticType = shouldTreatTextAsFormula ? CONST.REPORT_FIELD_TYPES.FORMULA : type;

    const optimisticReportFieldDataForPolicy: Omit<OnyxValueWithOfflineFeedback<PolicyReportField>, 'value'> = {
        name,
        type: optimisticType,
        target,
        defaultValue: initialValue,
        values: listValues,
        disabledOptions: disabledListValues,
        fieldID,
        orderWeight: Object.keys(previousFieldList).length + 1,
        deletable: false,
        keys: [],
        externalIDs: [],
        isTax: false,
    };

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy?.id}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {
                fieldList: {
                    [fieldKey]: {...optimisticReportFieldDataForPolicy, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
                },
                errorFields: null,
            },
        },
        ...(policyReportIDs ?? []).map((reportID): OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT> => ({
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {
                fieldList: {
                    [fieldKey]: {...optimisticReportFieldDataForPolicy, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
                },
            },
        })),
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy?.id}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {
                fieldList: {
                    [fieldKey]: null,
                },
                errorFields: {
                    [fieldKey]: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.reportFields.genericFailureMessage'),
                },
            },
        },
        ...(policyReportIDs ?? []).map((reportID): OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT> => ({
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            onyxMethod: Onyx.METHOD.MERGE,
            value: {
                fieldList: {
                    [fieldKey]: null,
                },
            },
        })),
    ];

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> = {
        optimisticData,
        successData: [
            {
                key: `${ONYXKEYS.COLLECTION.POLICY}${policy?.id}`,
                onyxMethod: Onyx.METHOD.MERGE,
                value: {
                    fieldList: {
                        [fieldKey]: {pendingAction: null},
                    },
                    errorFields: null,
                },
            },
        ],
        failureData,
    };

    const parameters: CreateWorkspaceReportFieldParams | CreateWorkspaceInvoiceFieldParams = isInvoiceField
        ? {
              policyID: policy?.id,
              invoiceFields: JSON.stringify([optimisticReportFieldDataForPolicy]),
              completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
          }
        : {
              policyID: policy?.id,
              reportFields: JSON.stringify([optimisticReportFieldDataForPolicy]),
              completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
          };

    const createCommand = isInvoiceField ? WRITE_COMMANDS.CREATE_WORKSPACE_INVOICE_FIELD : WRITE_COMMANDS.CREATE_WORKSPACE_REPORT_FIELD;
    API.write(createCommand, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

function deleteReportFields({policy, reportFieldsToUpdate, reports, reviewWorkspaceSettingsTaskData = {}}: DeleteReportFieldsParams) {
    if (!policy) {
        Log.warn('Policy data is not present');
        return;
    }

    const allReportFields = policy?.fieldList ?? {};
    const resolvedReportFieldKeys = reportFieldsToUpdate.filter((reportFieldKey) => !!allReportFields[reportFieldKey]);
    if (resolvedReportFieldKeys.length === 0) {
        Log.warn('No valid report fields to delete', {reportFieldsToUpdate});
        return;
    }

    const reportFieldKeysToDelete = new Set(resolvedReportFieldKeys);
    const updatedReportFields = Object.fromEntries(Object.entries(allReportFields).filter(([key]) => !reportFieldKeysToDelete.has(key)));
    const optimisticReportFields = resolvedReportFieldKeys.reduce<Record<string, Partial<OnyxValueWithOfflineFeedback<PolicyReportField>>>>((acc, reportFieldKey) => {
        acc[reportFieldKey] = {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE};
        return acc;
    }, {});

    const successReportFields = resolvedReportFieldKeys.reduce<Record<string, null>>((acc, reportFieldKey) => {
        acc[reportFieldKey] = null;
        return acc;
    }, {});

    const failureReportFields = resolvedReportFieldKeys.reduce<Record<string, Partial<OnyxValueWithOfflineFeedback<PolicyReportField>>>>((acc, reportFieldKey) => {
        acc[reportFieldKey] = {pendingAction: null};
        return acc;
    }, {});

    const optimisticReportUpdates: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [];
    const failureReportUpdates: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [];
    const listFieldsToDelete = resolvedReportFieldKeys
        .map((key) => allReportFields[key])
        .filter((field) => field.type === CONST.REPORT_FIELD_TYPES.LIST && WorkspaceReportFieldUtils.isReportFieldTargetValid(field, CONST.REPORT_FIELD_TARGETS.EXPENSE))
        .map((field) => ({field, prefixedKey: ReportUtils.getReportFieldKey(field.fieldID)}));

    // getAvailableReportFields overlays the workspace options onto every unsettled report, so once the policy
    // field disappears those reports fall back to their own stale snapshot. Refresh those reports to the policy's
    // current options the same way Auth does on deletion; settled (reimbursed) reports are never overlaid, so
    // leave them untouched.
    if (listFieldsToDelete.length) {
        for (const report of Object.values(reports ?? {})) {
            if (!report || !report.reportID || report.policyID !== policy.id || !ReportUtils.isExpenseReport(report) || ReportUtils.isSettled(report)) {
                continue;
            }

            const optimisticFieldList: Record<string, Partial<PolicyReportField>> = {};
            const failureFieldList: Record<string, {values: string[]; keys: string[] | null; disabledOptions: boolean[] | null; externalIDs: string[] | null}> = {};
            for (const {field, prefixedKey} of listFieldsToDelete) {
                const fieldKey = report.fieldList?.[prefixedKey] ? prefixedKey : field.fieldID;
                const reportField = report.fieldList?.[fieldKey];
                if (!reportField) {
                    continue;
                }

                const reportEnabledValues = new Set<string>();
                const reportDisabledValues = new Set<string>();
                const reportValues = reportField.values ?? [];
                for (let index = 0; index < reportValues.length; index++) {
                    if (reportField.disabledOptions?.[index]) {
                        reportDisabledValues.add(reportValues[index]);
                    } else {
                        reportEnabledValues.add(reportValues[index]);
                    }
                }
                const policyEnabledValues = new Set<string>();
                const policyValues = field.values ?? [];
                for (let index = 0; index < policyValues.length; index++) {
                    if (!field.disabledOptions?.[index]) {
                        policyEnabledValues.add(policyValues[index]);
                    }
                }

                const wouldReEnableHiddenOrDisabledOption =
                    reportEnabledValues.size === 0 ? policyEnabledValues.size > 0 : [...policyEnabledValues].some((value) => reportDisabledValues.has(value));
                if (wouldReEnableHiddenOrDisabledOption) {
                    continue;
                }

                // If the member picked an option the workspace later removed, Auth keeps their answer by prepending it
                // as a disabled entry carrying its key and external ID, so do the same instead of dropping it.
                const selectedValue = reportField.value;
                const isSelectedValueDropped = !!selectedValue && !policyValues.includes(selectedValue);
                let optimisticField: Partial<PolicyReportField>;
                if (isSelectedValueDropped) {
                    const reportExternalIDs = reportField.externalIDs ?? [];
                    // Duplicate labels can carry different external IDs, so resolve the chosen option by its saved external ID and fall back to the label.
                    const selectedExternalID = reportField.externalID;
                    const selectedByExternalID = selectedExternalID != null ? reportExternalIDs.indexOf(selectedExternalID) : -1;
                    const selectedIndex = selectedByExternalID !== -1 ? selectedByExternalID : (reportField.values ?? []).indexOf(selectedValue);
                    const selectedKey = reportField.keys?.[selectedIndex] ?? selectedValue;
                    const selectedOptionExternalID = reportExternalIDs[selectedIndex];
                    optimisticField = {
                        values: [selectedValue, ...policyValues],
                        keys: (field.keys ?? []).length ? [selectedKey, ...(field.keys ?? [])] : [],
                        disabledOptions: [true, ...Array.from({length: policyValues.length}, (_, index) => field.disabledOptions?.[index] ?? false)],
                        externalIDs: (field.externalIDs ?? []).length && selectedOptionExternalID !== undefined ? [selectedOptionExternalID, ...(field.externalIDs ?? [])] : [],
                    };
                } else {
                    optimisticField = {values: field.values, keys: field.keys ?? [], disabledOptions: field.disabledOptions ?? [], externalIDs: field.externalIDs ?? []};
                }
                if (deepEqual(optimisticField, {values: reportField.values, keys: reportField.keys, disabledOptions: reportField.disabledOptions, externalIDs: reportField.externalIDs})) {
                    continue;
                }

                optimisticFieldList[fieldKey] = optimisticField;
                failureFieldList[fieldKey] = {
                    values: reportField.values,
                    keys: reportField.keys ?? null,
                    disabledOptions: reportField.disabledOptions ?? null,
                    externalIDs: reportField.externalIDs ?? null,
                };
            }

            if (Object.keys(optimisticFieldList).length) {
                const key = `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}` as const;
                optimisticReportUpdates.push({onyxMethod: Onyx.METHOD.MERGE, key, value: {fieldList: optimisticFieldList}});
                failureReportUpdates.push({onyxMethod: Onyx.METHOD.MERGE, key, value: {fieldList: failureFieldList}});
            }
        }
    }

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policy?.id}`,
                value: {
                    fieldList: optimisticReportFields,
                },
            },
            ...optimisticReportUpdates,
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policy?.id}`,
                value: {
                    fieldList: successReportFields,
                    errorFields: null,
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policy?.id}`,
                value: {
                    fieldList: failureReportFields,
                    errorFields: {
                        fieldList: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                    },
                },
            },
            ...failureReportUpdates,
        ],
    };

    const fieldsToDelete = resolvedReportFieldKeys.map((reportFieldKey) => allReportFields[reportFieldKey]).filter((reportField): reportField is PolicyReportField => !!reportField);
    const isInvoiceField = fieldsToDelete.length > 0 && fieldsToDelete.every((reportField) => reportField.target === CONST.REPORT_FIELD_TARGETS.INVOICE);
    const updatedReportFieldsValues = Object.values(updatedReportFields);
    const remainingInvoiceFields = updatedReportFieldsValues.filter((reportField) => reportField.target === CONST.REPORT_FIELD_TARGETS.INVOICE);
    const remainingExpenseFields = updatedReportFieldsValues.filter((reportField) => !reportField.target || reportField.target === CONST.REPORT_FIELD_TARGETS.EXPENSE);
    const invoiceFieldsPayload = remainingInvoiceFields;
    const parameters: DeletePolicyReportField | DeletePolicyInvoiceField = isInvoiceField
        ? {
              policyID: policy?.id,
              invoiceFields: JSON.stringify(invoiceFieldsPayload),
              completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
          }
        : {
              policyID: policy?.id,
              reportFields: JSON.stringify(remainingExpenseFields),
              completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
          };
    const deleteCommand = isInvoiceField ? WRITE_COMMANDS.DELETE_POLICY_INVOICE_FIELD : WRITE_COMMANDS.DELETE_POLICY_REPORT_FIELD;

    API.write(deleteCommand, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

/**
 * Updates the initial value of a report field.
 */
function updateReportFieldInitialValue({policy, reportFieldID, newInitialValue, reviewWorkspaceSettingsTaskData = {}}: UpdateReportFieldInitialValueParams) {
    if (!policy) {
        Log.warn('Policy data is not present');
        return;
    }

    const previousFieldList = policy?.fieldList ?? {};
    const fieldKey = ReportUtils.getReportFieldKey(reportFieldID);
    const existingField = previousFieldList[fieldKey];

    // Dynamically adjust type for text/formula fields based on the new initial value for optimistic UI
    let nextType = existingField?.type;
    const isTextOrFormula = existingField?.type === CONST.REPORT_FIELD_TYPES.TEXT || existingField?.type === CONST.REPORT_FIELD_TYPES.FORMULA;
    if (isTextOrFormula || !existingField) {
        nextType = WorkspaceReportFieldUtils.hasFormulaPartsInInitialValue(newInitialValue) ? CONST.REPORT_FIELD_TYPES.FORMULA : CONST.REPORT_FIELD_TYPES.TEXT;
    }

    const updatedReportField: PolicyReportField = {
        ...existingField,
        type: nextType,
        defaultValue: newInitialValue,
    };
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> = {
        optimisticData: [
            {
                key: `${ONYXKEYS.COLLECTION.POLICY}${policy?.id}`,
                onyxMethod: Onyx.METHOD.MERGE,
                value: {
                    fieldList: {
                        [fieldKey]: {...updatedReportField, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    },
                    errorFields: null,
                },
            },
        ],
        successData: [
            {
                key: `${ONYXKEYS.COLLECTION.POLICY}${policy?.id}`,
                onyxMethod: Onyx.METHOD.MERGE,
                value: {
                    fieldList: {
                        [fieldKey]: {pendingAction: null},
                    },
                    errorFields: null,
                },
            },
        ],
        failureData: [
            {
                key: `${ONYXKEYS.COLLECTION.POLICY}${policy?.id}`,
                onyxMethod: Onyx.METHOD.MERGE,
                value: {
                    fieldList: {
                        [fieldKey]: {...previousFieldList[fieldKey], pendingAction: null},
                    },
                    errorFields: {
                        [fieldKey]: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.reportFields.genericFailureMessage'),
                    },
                },
            },
        ],
    };
    const isInvoiceField = updatedReportField?.target === CONST.REPORT_FIELD_TARGETS.INVOICE;
    const parameters: UpdateWorkspaceReportFieldInitialValueParams | UpdateWorkspaceInvoiceFieldInitialValueParams = isInvoiceField
        ? {
              policyID: policy?.id,
              invoiceFields: JSON.stringify([updatedReportField]),
              completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
          }
        : {
              policyID: policy?.id,
              reportFields: JSON.stringify([updatedReportField]),
              completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
          };
    const updateCommand = isInvoiceField ? WRITE_COMMANDS.UPDATE_WORKSPACE_INVOICE_FIELD_INITIAL_VALUE : WRITE_COMMANDS.UPDATE_WORKSPACE_REPORT_FIELD_INITIAL_VALUE;

    API.write(updateCommand, parameters, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

function updateReportFieldListValueEnabled({policy, reportFieldID, valueIndexes, enabled}: UpdateReportFieldListValueEnabledParams) {
    if (!policy) {
        Log.warn('Policy data is not present');
        return;
    }

    const previousFieldList = policy?.fieldList ?? {};
    const fieldKey = ReportUtils.getReportFieldKey(reportFieldID);
    const reportField = previousFieldList[fieldKey];

    const updatedReportField = cloneDeep(reportField);

    for (const valueIndex of valueIndexes) {
        updatedReportField.disabledOptions[valueIndex] = !enabled;
        const shouldResetDefaultValue = !enabled && reportField.defaultValue === reportField.values.at(valueIndex);

        if (shouldResetDefaultValue) {
            updatedReportField.defaultValue = '';
        }
    }

    // We are using the offline pattern A (optimistic without feedback)
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                key: `${ONYXKEYS.COLLECTION.POLICY}${policy?.id}`,
                onyxMethod: Onyx.METHOD.MERGE,
                value: {
                    fieldList: {
                        [fieldKey]: updatedReportField,
                    },
                },
            },
        ],
    };

    const isInvoiceField = reportField?.target === CONST.REPORT_FIELD_TARGETS.INVOICE;
    const parameters: EnableWorkspaceReportFieldListValueParams | EnableWorkspaceInvoiceFieldListValueParams = isInvoiceField
        ? {
              policyID: policy?.id,
              invoiceFields: JSON.stringify([updatedReportField]),
          }
        : {
              policyID: policy?.id,
              reportFields: JSON.stringify([updatedReportField]),
          };
    const enableCommand = isInvoiceField ? WRITE_COMMANDS.ENABLE_WORKSPACE_INVOICE_FIELD_LIST_VALUE : WRITE_COMMANDS.ENABLE_WORKSPACE_REPORT_FIELD_LIST_VALUE;

    API.write(enableCommand, parameters, onyxData);
}

/**
 * Adds a new option to the list type report field on a workspace.
 */
function addReportFieldListValue({policy, reportFieldID, valueName}: AddReportFieldListValueParams) {
    if (!policy) {
        Log.warn('Policy data is not present');
        return;
    }

    const previousFieldList = policy?.fieldList ?? {};
    const reportFieldKey = ReportUtils.getReportFieldKey(reportFieldID);
    const reportField = previousFieldList[reportFieldKey];
    const updatedReportField = cloneDeep(reportField);

    updatedReportField.values.push(valueName);
    updatedReportField.disabledOptions.push(false);

    // We are using the offline pattern A (optimistic without feedback)
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                key: `${ONYXKEYS.COLLECTION.POLICY}${policy?.id}`,
                onyxMethod: Onyx.METHOD.MERGE,
                value: {
                    fieldList: {
                        [reportFieldKey]: updatedReportField,
                    },
                },
            },
        ],
    };

    const isInvoiceField = reportField?.target === CONST.REPORT_FIELD_TARGETS.INVOICE;
    const parameters: CreateWorkspaceReportFieldListValueParams | CreateWorkspaceInvoiceFieldListValueParams = isInvoiceField
        ? {
              policyID: policy?.id,
              invoiceFields: JSON.stringify([updatedReportField]),
          }
        : {
              policyID: policy?.id,
              reportFields: JSON.stringify([updatedReportField]),
          };
    const createCommand = isInvoiceField ? WRITE_COMMANDS.CREATE_WORKSPACE_INVOICE_FIELD_LIST_VALUE : WRITE_COMMANDS.CREATE_WORKSPACE_REPORT_FIELD_LIST_VALUE;

    API.write(createCommand, parameters, onyxData);
}

/**
 * Removes a list value from the workspace report fields.
 */
function removeReportFieldListValue({policy, reportFieldID, valueIndexes}: RemoveReportFieldListValueParams) {
    if (!policy) {
        Log.warn('Policy data is not present');
        return;
    }

    const previousFieldList = policy?.fieldList ?? {};
    const reportFieldKey = ReportUtils.getReportFieldKey(reportFieldID);
    const reportField = previousFieldList[reportFieldKey];
    const updatedReportField = cloneDeep(reportField);

    for (const valueIndex of valueIndexes.sort((a, b) => b - a)) {
        const shouldResetDefaultValue = reportField.defaultValue === reportField.values.at(valueIndex);

        if (shouldResetDefaultValue) {
            updatedReportField.defaultValue = '';
        }

        updatedReportField.values.splice(valueIndex, 1);
        updatedReportField.disabledOptions.splice(valueIndex, 1);
    }

    // We are using the offline pattern A (optimistic without feedback)
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                key: `${ONYXKEYS.COLLECTION.POLICY}${policy?.id}`,
                onyxMethod: Onyx.METHOD.MERGE,
                value: {
                    fieldList: {
                        [reportFieldKey]: updatedReportField,
                    },
                },
            },
        ],
    };

    const isInvoiceField = reportField?.target === CONST.REPORT_FIELD_TARGETS.INVOICE;
    const parameters: RemoveWorkspaceReportFieldListValueParams | RemoveWorkspaceInvoiceFieldListValueParams = isInvoiceField
        ? {
              policyID: policy?.id,
              invoiceFields: JSON.stringify([updatedReportField]),
          }
        : {
              policyID: policy?.id,
              reportFields: JSON.stringify([updatedReportField]),
          };
    const removeCommand = isInvoiceField ? WRITE_COMMANDS.REMOVE_WORKSPACE_INVOICE_FIELD_LIST_VALUE : WRITE_COMMANDS.REMOVE_WORKSPACE_REPORT_FIELD_LIST_VALUE;

    API.write(removeCommand, parameters, onyxData);
}

export type {CreateReportFieldParams};

export {
    setInitialCreateReportFieldsForm,
    createReportFieldsListValue,
    renameReportFieldsListValue,
    setReportFieldsListValueEnabled,
    deleteReportFieldsListValue,
    createReportField,
    deleteReportFields,
    updateReportFieldInitialValue,
    updateReportFieldListValueEnabled,
    openPolicyReportFieldsPage,
    openPolicyInvoicesPage,
    addReportFieldListValue,
    removeReportFieldListValue,
};
