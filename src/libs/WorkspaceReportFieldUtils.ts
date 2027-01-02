import type {FormInputErrors} from '@components/Form/types';
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {WorkspaceReportFieldForm} from '@src/types/form';
import INPUT_IDS from '@src/types/form/WorkspaceReportFieldForm';
import type {InputID} from '@src/types/form/WorkspaceReportFieldForm';
import type {Policy} from '@src/types/onyx';
import type {PolicyReportField, PolicyReportFieldType} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {deepEqual} from 'fast-equals';

import {addErrorMessage} from './ErrorUtils';
import {FORMULA_PART_TYPES, parse} from './FormulaParser';
import {isRecord} from './ObjectUtils';
import {isRequiredFulfilled} from './ValidationUtils';

/**
 * Gets the translation key for the report field type.
 */
function getReportFieldTypeTranslationKey(reportFieldType: PolicyReportFieldType): TranslationPaths {
    const typeTranslationKeysStrategy: Record<string, TranslationPaths> = {
        [CONST.REPORT_FIELD_TYPES.TEXT]: 'workspace.reportFields.textType',
        [CONST.REPORT_FIELD_TYPES.DATE]: 'workspace.reportFields.dateType',
        [CONST.REPORT_FIELD_TYPES.LIST]: 'workspace.reportFields.dropdownType',
        [CONST.REPORT_FIELD_TYPES.FORMULA]: 'workspace.reportFields.formulaType',
    };

    return typeTranslationKeysStrategy[reportFieldType];
}

/**
 * Gets the translation key for the alternative text for the report field.
 */
function getReportFieldAlternativeTextTranslationKey(reportFieldType: PolicyReportFieldType): TranslationPaths {
    const typeTranslationKeysStrategy: Record<string, TranslationPaths> = {
        [CONST.REPORT_FIELD_TYPES.TEXT]: 'workspace.reportFields.textAlternateText',
        [CONST.REPORT_FIELD_TYPES.DATE]: 'workspace.reportFields.dateAlternateText',
        [CONST.REPORT_FIELD_TYPES.LIST]: 'workspace.reportFields.dropdownAlternateText',
        [CONST.REPORT_FIELD_TYPES.FORMULA]: 'workspace.reportFields.formulaAlternateText',
    };

    return typeTranslationKeysStrategy[reportFieldType];
}

/**
 * Validates the list value name.
 */
function validateReportFieldListValueName(
    valueName: string,
    priorValueName: string,
    listValues: string[],
    inputID: InputID,
    translate: LocalizedTranslate,
): FormInputErrors<typeof ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM> {
    const errors: FormInputErrors<typeof ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM> = {};

    if (!isRequiredFulfilled(valueName)) {
        errors[inputID] = translate('workspace.reportFields.listValueRequiredError');
    } else if (priorValueName !== valueName && listValues.some((currentValueName) => currentValueName === valueName)) {
        errors[inputID] = translate('workspace.reportFields.existingListValueError');
    } else if ([...valueName].length > CONST.WORKSPACE_REPORT_FIELD_POLICY_MAX_LENGTH) {
        // Uses the spread syntax to count the number of Unicode code points instead of the number of UTF-16 code units.
        addErrorMessage(errors, inputID, translate('common.error.characterLimitExceedCounter', [...valueName].length, CONST.WORKSPACE_REPORT_FIELD_POLICY_MAX_LENGTH));
    }

    return errors;
}
/**
 * Generates a field ID based on the field name.
 */
function generateFieldID(name: string, target?: ValueOf<typeof CONST.REPORT_FIELD_TARGETS>) {
    const targetPrefix = target ? `${target.toUpperCase()}_` : '';
    return `field_id_${targetPrefix}${name.replaceAll(CONST.REGEX.ANY_SPACE, '_').toUpperCase()}`;
}

/**
 * Gets the initial value for a report field.
 */
function getReportFieldInitialValue(reportField: PolicyReportField | null, translate: LocalizedTranslate): string {
    if (!reportField) {
        return '';
    }

    if (reportField.type === CONST.REPORT_FIELD_TYPES.LIST) {
        return reportField.defaultValue ?? '';
    }

    if (reportField.type === CONST.REPORT_FIELD_TYPES.DATE) {
        return translate('common.currentDate');
    }

    return reportField.value ?? reportField.defaultValue;
}

/**
 * Determine if a string contains any recognized formula parts (e.g., {report:id}).
 * Only returns true when at least one parsed part is not free text.
 */
function hasFormulaPartsInInitialValue(initialValue?: string): boolean {
    if (!initialValue || typeof initialValue !== 'string') {
        return false;
    }

    return parse(initialValue).some((part) => part.type !== FORMULA_PART_TYPES.FREETEXT);
}

/**
 * Finds an existing report field with the specified name in the policy's field list (case-insensitive).
 */
function getExistingReportFieldByName(
    fieldList: Record<string, PolicyReportField> | undefined,
    fieldName: string,
    expectedTarget?: ValueOf<typeof CONST.REPORT_FIELD_TARGETS>,
): PolicyReportField | undefined {
    return Object.values(fieldList ?? {}).find((reportField) => {
        if (!isReportFieldTargetValid(reportField, expectedTarget)) {
            return false;
        }

        return reportField.name.toLowerCase() === fieldName.toLowerCase();
    });
}

/**
 * Determines whether a report field matches the expected target.
 */
function isReportFieldTargetValid(reportField: PolicyReportField | null, expectedTarget?: ValueOf<typeof CONST.REPORT_FIELD_TARGETS>): boolean {
    if (!reportField) {
        return false;
    }

    if (expectedTarget === CONST.REPORT_FIELD_TARGETS.INVOICE) {
        return reportField.target === CONST.REPORT_FIELD_TARGETS.INVOICE;
    }

    if (expectedTarget === CONST.REPORT_FIELD_TARGETS.EXPENSE) {
        return !reportField.target || reportField.target === CONST.REPORT_FIELD_TARGETS.EXPENSE;
    }

    return true;
}

/**
 * Returns report fields that match the expected target.
 */
function getReportFieldsForTarget(fieldList: Record<string, PolicyReportField> | undefined, expectedTarget?: ValueOf<typeof CONST.REPORT_FIELD_TARGETS>): Record<string, PolicyReportField> {
    return Object.fromEntries(Object.entries(fieldList ?? {}).filter(([, reportField]) => isReportFieldTargetValid(reportField, expectedTarget)));
}

/**
 * Determines whether a report field was imported from the accounting integration the workspace is currently connected to.
 *
 * The `origin` an integration stamps on a report field sticks around after that integration is disconnected, so the
 * origin on its own isn't enough. A field only counts as imported while the connection that created it is still active,
 * which means leftover fields from a disconnected (or replaced) integration become regular fields that admins can
 * disable and delete again.
 */
function isReportFieldImportedFromIntegration(reportField: PolicyReportField | undefined | null, policy: OnyxEntry<Policy>): boolean {
    if (!reportField?.origin) {
        return false;
    }

    return CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES.some(
        (connectionName) => CONST.POLICY.CONNECTIONS.REPORT_FIELD_ORIGIN[connectionName] === reportField.origin && !!policy?.connections?.[connectionName],
    );
}

/**
 * Returns the list of unsupported {report:*} formula parts in the initial value.
 * Used to validate formula report fields so unsupported tokens (e.g. {report:i}) are rejected with a clear error.
 */
function getUnsupportedReportFieldFormulaParts(initialValue?: string): string[] {
    if (!initialValue || typeof initialValue !== 'string') {
        return [];
    }

    // cspell:ignore oldid
    const supportedReportFields = new Set([
        'id',
        'oldid',
        'title',
        'status',
        'displaystatus',
        'expensescount',
        'type',
        'startdate',
        'enddate',
        'total',
        'reimbursable',
        'currency',
        'policyname',
        'workspacename',
        'created',
        'approve',
        'submit',
        'autoreporting',
    ]);

    const supportedSubmitDirections = new Set(['from', 'to', 'date']);
    const supportedSubmitPersonFields = new Set(['firstname', 'lastname', 'fullname', 'email', 'userid', 'customfield1', 'payrollid', 'customfield2']);
    const supportedAutoReportingFields = new Set(['start', 'end']);

    const unsupported: string[] = [];
    const parts = parse(initialValue);

    for (const part of parts) {
        if (part.type !== FORMULA_PART_TYPES.REPORT) {
            continue;
        }

        const [field, ...rest] = part.fieldPath ?? [];
        const normalizedField = field?.trim().toLowerCase();

        if (!normalizedField || !supportedReportFields.has(normalizedField)) {
            unsupported.push(part.definition);
            continue;
        }

        if (normalizedField === 'submit') {
            const direction = rest.at(0)?.trim().toLowerCase();
            if (!direction || !supportedSubmitDirections.has(direction)) {
                unsupported.push(part.definition);
                continue;
            }

            // report:submit:from and report:submit:to are valid without subfield.
            if ((direction === 'from' || direction === 'to') && rest.length === 1) {
                continue;
            }

            // report:submit:date is valid (format is optional and validated elsewhere)
            if (direction === 'date') {
                continue;
            }

            // report:submit:from:* and report:submit:to:* need a subfield
            const submitField = rest.at(1)?.trim().toLowerCase();
            if (!submitField || !supportedSubmitPersonFields.has(submitField)) {
                unsupported.push(part.definition);
            }
            continue;
        }

        if (normalizedField === 'autoreporting') {
            const subField = rest.at(0)?.trim().toLowerCase();
            if (!subField || !supportedAutoReportingFields.has(subField)) {
                unsupported.push(part.definition);
            }
        }

        if (normalizedField === 'approve') {
            if (rest.at(0)?.trim().toLowerCase() !== 'date') {
                unsupported.push(part.definition);
            }
        }
    }

    return unsupported;
}

/**
 * Whether the draft of a report or invoice field being created holds anything the user would lose by leaving the create flow.
 */
function hasUnsavedReportFieldDraft(formDraft: OnyxEntry<Partial<WorkspaceReportFieldForm>>): boolean {
    return !!formDraft?.[INPUT_IDS.NAME] || !!formDraft?.[INPUT_IDS.TYPE] || !!formDraft?.[INPUT_IDS.INITIAL_VALUE] || !!formDraft?.[INPUT_IDS.LIST_VALUES]?.length;
}

const REPORT_FIELD_CREATE_FLOW_SCREENS = new Set<string>([
    SCREENS.WORKSPACE.REPORT_FIELDS_CREATE,
    SCREENS.WORKSPACE.REPORT_FIELDS_TYPE_SELECTOR,
    SCREENS.WORKSPACE.REPORT_FIELDS_LIST_VALUES,
    SCREENS.WORKSPACE.REPORT_FIELDS_ADD_VALUE,
    SCREENS.WORKSPACE.REPORT_FIELDS_VALUE_SETTINGS,
    SCREENS.WORKSPACE.REPORT_FIELDS_EDIT_VALUE,
    SCREENS.WORKSPACE.DYNAMIC_REPORT_FIELDS_INITIAL_LIST_VALUE,
]);

const INVOICE_FIELD_CREATE_FLOW_SCREENS = new Set<string>([
    SCREENS.WORKSPACE.INVOICE_FIELDS_CREATE,
    SCREENS.WORKSPACE.INVOICE_FIELDS_TYPE_SELECTOR,
    SCREENS.WORKSPACE.INVOICE_FIELDS_LIST_VALUES,
    SCREENS.WORKSPACE.INVOICE_FIELDS_ADD_VALUE,
    SCREENS.WORKSPACE.INVOICE_FIELDS_VALUE_SETTINGS,
    SCREENS.WORKSPACE.INVOICE_FIELDS_EDIT_VALUE,
    SCREENS.WORKSPACE.DYNAMIC_INVOICE_FIELDS_INITIAL_LIST_VALUE,
]);

/**
 * Whether a route is one of the screens in the create flow of a new report or invoice field in this workspace.
 * Moving between them (for example via browser back/forward after a refresh) keeps the same draft.
 */
function isReportFieldDraftRoute(route: {name: string; params?: unknown}, policyID: string, isInvoiceField: boolean): boolean {
    if (!isRecord(route.params) || route.params.policyID !== policyID || !!route.params.reportFieldID) {
        return false;
    }
    return isInvoiceField ? INVOICE_FIELD_CREATE_FLOW_SCREENS.has(route.name) : REPORT_FIELD_CREATE_FLOW_SCREENS.has(route.name);
}

/**
 * Returns the options a report should keep when its policy field is deleted, or `undefined` to leave the report as-is.
 * Pass `shouldKeepHiddenFieldsHidden` as true only for approved reports, so a hidden field stays hidden like Auth does.
 */
function getPreservedListFieldOptions(policyField: PolicyReportField, reportField: PolicyReportField, shouldKeepHiddenFieldsHidden: boolean): Partial<PolicyReportField> | undefined {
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
    const policyValues = policyField.values ?? [];
    for (let index = 0; index < policyValues.length; index++) {
        if (!policyField.disabledOptions?.[index]) {
            policyEnabledValues.add(policyValues[index]);
        }
    }

    // Auth keeps the report's own options instead of the policy's when adopting the policy's would re-enable an option
    // this report had disabled, or (for approved reports only) bring back a field the report hid, so skip those here too.
    const wouldReEnableHiddenOrDisabledOption =
        shouldKeepHiddenFieldsHidden && reportEnabledValues.size === 0 ? policyEnabledValues.size > 0 : [...policyEnabledValues].some((value) => reportDisabledValues.has(value));
    if (wouldReEnableHiddenOrDisabledOption) {
        return undefined;
    }

    const selectedValue = reportField.value;
    const isSelectedValueDropped = !!selectedValue && !policyValues.includes(selectedValue);
    let optimisticField: Partial<PolicyReportField>;
    if (isSelectedValueDropped) {
        const reportExternalIDs = reportField.externalIDs ?? [];
        // Duplicate labels can carry different external IDs, so resolve the chosen option by its saved external ID and fall back to the label.
        const selectedExternalID = reportField.externalID;
        const selectedByExternalID = selectedExternalID != null ? reportExternalIDs.indexOf(selectedExternalID) : -1;
        const selectedIndex = selectedByExternalID !== -1 ? selectedByExternalID : reportValues.indexOf(selectedValue);
        const selectedKey = reportField.keys?.[selectedIndex] ?? selectedValue;
        const policyExternalIDs = policyField.externalIDs ?? [];
        let prependedExternalIDs: string[] = [];
        if (policyExternalIDs.length) {
            prependedExternalIDs = selectedExternalID ? [selectedExternalID, ...policyExternalIDs] : ['', ...policyExternalIDs];
        }
        // Auth keeps the member's answer by prepending the removed option as a disabled entry carrying its key and external ID.
        optimisticField = {
            values: [selectedValue, ...policyValues],
            keys: (policyField.keys ?? []).length ? [selectedKey, ...(policyField.keys ?? [])] : [],
            disabledOptions: [true, ...Array.from({length: policyValues.length}, (_, index) => policyField.disabledOptions?.[index] ?? false)],
            externalIDs: prependedExternalIDs,
        };
    } else {
        optimisticField = {values: policyField.values, keys: policyField.keys ?? [], disabledOptions: policyField.disabledOptions ?? [], externalIDs: policyField.externalIDs ?? []};
    }

    if (deepEqual(optimisticField, {values: reportField.values, keys: reportField.keys, disabledOptions: reportField.disabledOptions, externalIDs: reportField.externalIDs})) {
        return undefined;
    }

    return optimisticField;
}

export {
    getReportFieldTypeTranslationKey,
    getReportFieldAlternativeTextTranslationKey,
    validateReportFieldListValueName,
    generateFieldID,
    getReportFieldInitialValue,
    getUnsupportedReportFieldFormulaParts,
    hasFormulaPartsInInitialValue,
    getExistingReportFieldByName,
    isReportFieldTargetValid,
    getReportFieldsForTarget,
    isReportFieldImportedFromIntegration,
    hasUnsavedReportFieldDraft,
    isReportFieldDraftRoute,
    getPreservedListFieldOptions,
};
