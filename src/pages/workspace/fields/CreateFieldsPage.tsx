import FormProvider from '@components/Form/FormProvider';
import FormValueWatcher from '@components/Form/FormValueWatcher';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues, FormRef} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import ScreenWrapper from '@components/ScreenWrapper';
import TextPicker from '@components/TextPicker';

import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';

import {setDraftValues} from '@libs/actions/FormActions';
import {addErrorMessage} from '@libs/ErrorUtils';
import {hasCircularReferences} from '@libs/Formula';
import Navigation from '@libs/Navigation/Navigation';
import {isRequiredFulfilled} from '@libs/ValidationUtils';
import {
    getExistingReportFieldByName,
    getReportFieldsForTarget,
    getUnsupportedReportFieldFormulaParts,
    hasFormulaPartsInInitialValue,
    hasUnsavedReportFieldDraft,
    isReportFieldDraftRoute,
} from '@libs/WorkspaceReportFieldUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import InitialListValueSelector from '@pages/workspace/reports/InitialListValueSelector';
import TypeSelector from '@pages/workspace/reports/TypeSelector';

import {createReportField, setInitialCreateReportFieldsForm} from '@userActions/Policy/ReportField';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route as Routes} from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/WorkspaceReportFieldForm';
import type {Policy, Report} from '@src/types/onyx';
import type {PolicyReportFieldType} from '@src/types/onyx/Policy';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React, {useRef} from 'react';
import {View} from 'react-native';

type CreateFieldsPageProps = {
    policy: OnyxEntry<Policy>;
    policyID: string;
    isInvoiceField: boolean;
    listValuesRoute: Routes;
    getTypeSelectorRoute: (policyID: string, currentType?: PolicyReportFieldType) => Routes;
    initialListValueRoute: Routes;
    featureName: ValueOf<typeof CONST.POLICY.MORE_FEATURES>;
    testID: string;
};

function CreateFieldsPage({policy, policyID, isInvoiceField, listValuesRoute, getTypeSelectorRoute, initialListValueRoute, featureName, testID}: CreateFieldsPageProps) {
    const styles = useThemeStyles();
    const {translate, localeCompare} = useLocalize();
    const formRef = useRef<FormRef>(null);
    const [formDraft] = useOnyx(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM_DRAFT);
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();

    const reportTypeForTarget = isInvoiceField ? CONST.REPORT.TYPE.INVOICE : CONST.REPORT.TYPE.EXPENSE;
    const fieldTarget = isInvoiceField ? CONST.REPORT_FIELD_TARGETS.INVOICE : CONST.REPORT_FIELD_TARGETS.EXPENSE;

    const policyReportIDsSelector = (reports: OnyxCollection<Report>) =>
        Object.values(reports ?? {})
            .filter((report) => report?.policyID === policyID && report.type === reportTypeForTarget)
            .map((report) => report?.reportID);

    const [policyReportIDs] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: policyReportIDsSelector});

    // Add field is the first screen of the create flow, so it keeps guarding the draft while List values, Type or Initial value is open on top of it.
    // Closing the RHP from any of those steps asks first, and going Back between steps doesn't.
    const {suppressDiscardPrompt} = useDiscardChangesConfirmation({
        getHasUnsavedChanges: () => hasUnsavedReportFieldDraft(formDraft),
        onConfirm: () => setInitialCreateReportFieldsForm(),
        onTabSwitchDiscard: () => setInitialCreateReportFieldsForm(),
        shouldPromptWhenUnfocused: true,
        isRouteInFlow: (route) => isReportFieldDraftRoute(route, policyID, isInvoiceField),
    });

    const availableListValuesLength = (formDraft?.[INPUT_IDS.DISABLED_LIST_VALUES] ?? []).filter((disabledListValue) => !disabledListValue).length;

    const submitForm = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM>) => {
        const shouldClearListInitialValue = values[INPUT_IDS.TYPE] === CONST.REPORT_FIELD_TYPES.LIST && availableListValuesLength === 0;
        createReportField({
            policy,
            name: values[INPUT_IDS.NAME],
            type: values[INPUT_IDS.TYPE],
            initialValue: shouldClearListInitialValue ? '' : values[INPUT_IDS.INITIAL_VALUE],
            listValues: formDraft?.[INPUT_IDS.LIST_VALUES] ?? [],
            disabledListValues: formDraft?.[INPUT_IDS.DISABLED_LIST_VALUES] ?? [],
            policyReportIDs,
            isInvoiceField,
            reviewWorkspaceSettingsTaskData: getReviewWorkspaceSettingsTaskCompletion(),
        });
        setInitialCreateReportFieldsForm();
        // The draft is cleared asynchronously, so mute the prompt for this intentional close
        suppressDiscardPrompt();
        Navigation.goBack();
    };

    const getExistingFieldNameError = (name: string) => {
        const existingField = getExistingReportFieldByName(policy?.fieldList, name);
        if (!existingField) {
            return undefined;
        }

        return translate(
            existingField.target === CONST.REPORT_FIELD_TARGETS.INVOICE ? 'workspace.invoiceFields.existingInvoiceFieldNameError' : 'workspace.reportFields.existingReportFieldNameError',
        );
    };

    const validateForm = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM> => {
        const {name, type, initialValue: formInitialValue} = values;
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM> = {};

        const existingFieldNameError = getExistingFieldNameError(name);

        if (!isRequiredFulfilled(name)) {
            errors[INPUT_IDS.NAME] = translate(isInvoiceField ? 'workspace.invoiceFields.invoiceFieldNameRequiredError' : 'workspace.reportFields.reportFieldNameRequiredError');
        } else if (existingFieldNameError) {
            errors[INPUT_IDS.NAME] = existingFieldNameError;
        } else if ([...name].length > CONST.WORKSPACE_REPORT_FIELD_POLICY_MAX_LENGTH) {
            addErrorMessage(errors, INPUT_IDS.NAME, translate('common.error.characterLimitExceedCounter', [...name].length, CONST.WORKSPACE_REPORT_FIELD_POLICY_MAX_LENGTH));
        }

        if (!isRequiredFulfilled(type)) {
            errors[INPUT_IDS.TYPE] = translate(isInvoiceField ? 'workspace.invoiceFields.invoiceFieldTypeRequiredError' : 'workspace.reportFields.reportFieldTypeRequiredError');
        }

        if (type === CONST.REPORT_FIELD_TYPES.TEXT && !!formInitialValue && formInitialValue.length > CONST.WORKSPACE_REPORT_FIELD_POLICY_MAX_LENGTH) {
            errors[INPUT_IDS.INITIAL_VALUE] = translate('common.error.characterLimitExceedCounter', formInitialValue.length, CONST.WORKSPACE_REPORT_FIELD_POLICY_MAX_LENGTH);
        }

        if (
            (type === CONST.REPORT_FIELD_TYPES.TEXT || type === CONST.REPORT_FIELD_TYPES.FORMULA) &&
            hasCircularReferences(formInitialValue, name, getReportFieldsForTarget(policy?.fieldList, fieldTarget))
        ) {
            errors[INPUT_IDS.INITIAL_VALUE] = translate('workspace.reportFields.circularReferenceError');
        }

        if ((type === CONST.REPORT_FIELD_TYPES.TEXT || type === CONST.REPORT_FIELD_TYPES.FORMULA) && !!formInitialValue && !errors[INPUT_IDS.INITIAL_VALUE]) {
            const unsupportedFormulaParts = getUnsupportedReportFieldFormulaParts(formInitialValue);
            if (unsupportedFormulaParts.length > 0) {
                errors[INPUT_IDS.INITIAL_VALUE] = translate('workspace.reportFields.unsupportedFormulaValueError', unsupportedFormulaParts.join(', '));
            }
        }

        if (type === CONST.REPORT_FIELD_TYPES.LIST && availableListValuesLength > 0 && !isRequiredFulfilled(formInitialValue)) {
            errors[INPUT_IDS.INITIAL_VALUE] = translate(
                isInvoiceField ? 'workspace.invoiceFields.invoiceFieldInitialValueRequiredError' : 'workspace.reportFields.reportFieldInitialValueRequiredError',
            );
        }

        return errors;
    };

    const validateName = (values: Record<string, string>) => {
        const errors: Record<string, string> = {};
        const name = values[INPUT_IDS.NAME];
        const existingFieldNameError = getExistingFieldNameError(name);
        if (existingFieldNameError) {
            errors[INPUT_IDS.NAME] = existingFieldNameError;
        }
        return errors;
    };

    const handleOnValueCommitted = (initialValue: string) => {
        setDraftValues(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM, {
            [INPUT_IDS.TYPE]: hasFormulaPartsInInitialValue(initialValue) ? CONST.REPORT_FIELD_TYPES.FORMULA : CONST.REPORT_FIELD_TYPES.TEXT,
            [INPUT_IDS.INITIAL_VALUE]: initialValue,
        });
    };

    const listValues = [...(formDraft?.[INPUT_IDS.LIST_VALUES] ?? [])].sort(localeCompare).join(', ');

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={featureName}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                style={styles.defaultModalContainer}
                testID={testID}
                shouldEnableMaxHeight
            >
                <HeaderWithBackButtonAndTitle title={translate(isInvoiceField ? 'workspace.invoiceFields.addField' : 'workspace.reportFields.addField')} />
                <FormProvider
                    ref={formRef}
                    style={[styles.mh5, styles.flex1]}
                    formID={ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM}
                    onSubmit={submitForm}
                    validate={validateForm}
                    submitButtonText={translate('common.save')}
                    enabledWhenOffline
                    shouldValidateOnBlur={false}
                    addBottomSafeAreaPadding
                    shouldUseStrictHtmlTagValidation
                >
                    {({inputValues}) => (
                        <View style={styles.mhn5}>
                            <FormValueWatcher
                                values={inputValues}
                                onValuesChange={(current, previous) => {
                                    if (current[INPUT_IDS.TYPE] === previous[INPUT_IDS.TYPE]) {
                                        return;
                                    }
                                    formRef.current?.resetForm(current);
                                }}
                            />
                            <InputWrapper
                                InputComponent={TextPicker}
                                inputID={INPUT_IDS.NAME}
                                label={translate('common.name')}
                                subtitle={translate(isInvoiceField ? 'workspace.invoiceFields.nameInputSubtitle' : 'workspace.reportFields.nameInputSubtitle')}
                                description={translate('common.name')}
                                rightLabel={translate('common.required')}
                                accessibilityLabel={translate('workspace.editor.nameInputLabel')}
                                maxLength={CONST.WORKSPACE_REPORT_FIELD_POLICY_MAX_LENGTH}
                                multiline={false}
                                role={CONST.ROLE.PRESENTATION}
                                required
                                customValidate={validateName}
                                shouldUseStrictHtmlTagValidation
                                shouldSaveDraft
                            />
                            <InputWrapper
                                InputComponent={TypeSelector}
                                inputID={INPUT_IDS.TYPE}
                                label={translate('common.type')}
                                rightLabel={translate('common.required')}
                                route={getTypeSelectorRoute(policyID, inputValues[INPUT_IDS.TYPE] || undefined)}
                            />

                            {inputValues[INPUT_IDS.TYPE] === CONST.REPORT_FIELD_TYPES.LIST && (
                                <MenuItemField
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.REPORT_FIELDS.CREATE_LIST_VALUES}
                                    name={translate('workspace.reportFields.listValues')}
                                    value={listValues}
                                    numberOfLinesValue={5}
                                    onPress={() => Navigation.navigate(listValuesRoute)}
                                />
                            )}

                            {(inputValues[INPUT_IDS.TYPE] === CONST.REPORT_FIELD_TYPES.TEXT || inputValues[INPUT_IDS.TYPE] === CONST.REPORT_FIELD_TYPES.FORMULA) && (
                                <InputWrapper
                                    InputComponent={TextPicker}
                                    inputID={INPUT_IDS.INITIAL_VALUE}
                                    label={translate('common.initialValue')}
                                    subtitle={translate(isInvoiceField ? 'workspace.invoiceFields.initialValueInputSubtitle' : 'workspace.reportFields.initialValueInputSubtitle')}
                                    description={translate('common.initialValue')}
                                    accessibilityLabel={translate('workspace.editor.initialValueInputLabel')}
                                    maxLength={CONST.WORKSPACE_REPORT_FIELD_POLICY_MAX_LENGTH}
                                    multiline={false}
                                    role={CONST.ROLE.PRESENTATION}
                                    onValueCommitted={handleOnValueCommitted}
                                    shouldSaveDraft
                                />
                            )}

                            {inputValues[INPUT_IDS.TYPE] === CONST.REPORT_FIELD_TYPES.DATE && (
                                <MenuItemField
                                    name={translate('common.initialValue')}
                                    value={translate('common.currentDate')}
                                />
                            )}

                            {inputValues[INPUT_IDS.TYPE] === CONST.REPORT_FIELD_TYPES.LIST && availableListValuesLength > 0 && (
                                <InputWrapper
                                    InputComponent={InitialListValueSelector}
                                    inputID={INPUT_IDS.INITIAL_VALUE}
                                    label={translate('common.initialValue')}
                                    route={initialListValueRoute}
                                    shouldSaveDraft
                                />
                            )}
                        </View>
                    )}
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default CreateFieldsPage;
