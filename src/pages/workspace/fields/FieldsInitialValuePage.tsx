import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';

import {hasCircularReferences} from '@libs/Formula';
import Navigation from '@libs/Navigation/Navigation';
import {getReportFieldKey, hasEnabledListValue} from '@libs/ReportUtils';
import StringUtils from '@libs/StringUtils';
import {isRequiredFulfilled} from '@libs/ValidationUtils';
import {getReportFieldInitialValue, getReportFieldsForTarget, getUnsupportedReportFieldFormulaParts, isReportFieldTargetValid} from '@libs/WorkspaceReportFieldUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import ReportFieldsInitialListValuePicker from '@pages/workspace/reports/InitialListValueSelector/ReportFieldsInitialListValuePicker';

import {updateReportFieldInitialValue} from '@userActions/Policy/ReportField';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/WorkspaceReportFieldForm';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React, {useState} from 'react';
import {View} from 'react-native';

type FieldsInitialValuePageProps = {
    policy: OnyxEntry<Policy>;
    policyID: string;
    reportFieldID: string;
    featureName: ValueOf<typeof CONST.POLICY.MORE_FEATURES>;
    expectedTarget: ValueOf<typeof CONST.REPORT_FIELD_TARGETS>;
    testID: string;
};

function FieldsInitialValuePage({policy, policyID, reportFieldID, featureName, expectedTarget, testID}: FieldsInitialValuePageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput(true);
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();

    const reportField = policy?.fieldList?.[getReportFieldKey(reportFieldID)] ?? null;
    const isInvoiceField = reportField?.target === CONST.REPORT_FIELD_TARGETS.INVOICE;
    const hasAvailableListValues = !!reportField && hasEnabledListValue(reportField);
    const currentInitialValue = getReportFieldInitialValue(reportField, translate);
    const [initialValue, setInitialValue] = useState(currentInitialValue);

    const submitForm = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM>) => {
        if (currentInitialValue !== values.initialValue) {
            updateReportFieldInitialValue({policy, reportFieldID, newInitialValue: values.initialValue, reviewWorkspaceSettingsTaskData: getReviewWorkspaceSettingsTaskCompletion()});
        }
        Navigation.goBack();
    };

    const submitListValueUpdate = (value: string) => {
        if (value === currentInitialValue || (value !== '' && !reportField?.values.some((option, index) => option === value && !reportField.disabledOptions?.[index]))) {
            return;
        }
        updateReportFieldInitialValue({
            policy,
            reportFieldID,
            newInitialValue: value,
            reviewWorkspaceSettingsTaskData: getReviewWorkspaceSettingsTaskCompletion(),
        });
        Navigation.goBack();
    };

    const validateForm = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM> => {
        const {initialValue: formInitialValue} = values;
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM> = {};

        if (formInitialValue.length > CONST.WORKSPACE_REPORT_FIELD_POLICY_MAX_LENGTH) {
            errors[INPUT_IDS.INITIAL_VALUE] = translate('common.error.characterLimitExceedCounter', formInitialValue.length, CONST.WORKSPACE_REPORT_FIELD_POLICY_MAX_LENGTH);
        }

        if (
            (reportField?.type === CONST.REPORT_FIELD_TYPES.TEXT || reportField?.type === CONST.REPORT_FIELD_TYPES.FORMULA) &&
            hasCircularReferences(formInitialValue, reportField?.name, getReportFieldsForTarget(policy?.fieldList, expectedTarget))
        ) {
            errors[INPUT_IDS.INITIAL_VALUE] = translate('workspace.reportFields.circularReferenceError');
        }

        if ((reportField?.type === CONST.REPORT_FIELD_TYPES.TEXT || reportField?.type === CONST.REPORT_FIELD_TYPES.FORMULA) && !!formInitialValue && !errors[INPUT_IDS.INITIAL_VALUE]) {
            const unsupportedFormulaParts = getUnsupportedReportFieldFormulaParts(formInitialValue);
            if (unsupportedFormulaParts.length > 0) {
                errors[INPUT_IDS.INITIAL_VALUE] = translate('workspace.reportFields.unsupportedFormulaValueError', unsupportedFormulaParts.join(', '));
            }
        }

        if (reportField?.type === CONST.REPORT_FIELD_TYPES.LIST && hasAvailableListValues && !isRequiredFulfilled(formInitialValue)) {
            errors[INPUT_IDS.INITIAL_VALUE] = translate(
                isInvoiceField ? 'workspace.invoiceFields.invoiceFieldInitialValueRequiredError' : 'workspace.reportFields.reportFieldInitialValueRequiredError',
            );
        }

        return errors;
    };

    if (!reportField || !isReportFieldTargetValid(reportField, expectedTarget)) {
        return <NotFoundPage />;
    }

    const isTextFieldType = reportField.type === CONST.REPORT_FIELD_TYPES.TEXT;
    const isFormulaFieldType = reportField.type === CONST.REPORT_FIELD_TYPES.FORMULA;
    const isListFieldType = reportField.type === CONST.REPORT_FIELD_TYPES.LIST;

    const renderInput = (maxAutoGrowHeight?: number) => (
        <InputWrapper
            containerStyles={styles.mh5}
            InputComponent={TextInput}
            inputID={INPUT_IDS.INITIAL_VALUE}
            label={translate('common.initialValue')}
            accessibilityLabel={translate('workspace.editor.initialValueInputLabel')}
            autoGrowSingleLine={isTextFieldType}
            value={initialValue}
            role={CONST.ROLE.PRESENTATION}
            ref={inputCallbackRef}
            onChangeText={setInitialValue}
            maxAutoGrowHeight={maxAutoGrowHeight}
        />
    );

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
                <HeaderWithBackButtonAndTitle title={translate('common.initialValue')} />
                {isListFieldType && (
                    <View style={[styles.ph5, styles.pb4]}>
                        <Text style={[styles.sidebarLinkText, styles.optionAlternateText]}>
                            {translate(isInvoiceField ? 'workspace.invoiceFields.listValuesInputSubtitle' : 'workspace.reportFields.listValuesInputSubtitle')}
                        </Text>
                    </View>
                )}

                {(isTextFieldType || isFormulaFieldType) && (
                    <FormProvider
                        shouldConstrainWebContentHeight={isTextFieldType}
                        submitFlexEnabled={!isTextFieldType}
                        addBottomSafeAreaPadding
                        formID={ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM}
                        onSubmit={(values) => submitForm({...values, initialValue: isTextFieldType ? StringUtils.lineBreaksToSpaces(values.initialValue) : values.initialValue})}
                        submitButtonText={translate('common.save')}
                        validate={(values) => validateForm({...values, initialValue: isTextFieldType ? StringUtils.lineBreaksToSpaces(values.initialValue) : values.initialValue})}
                        style={styles.flex1}
                        enabledWhenOffline
                        isSubmitButtonVisible
                        submitButtonStyles={styles.mh5}
                        shouldHideFixErrorsAlert
                    >
                        {isTextFieldType ? <AutoGrowHeightInputContainer shouldKeepMinimumHeight>{renderInput}</AutoGrowHeightInputContainer> : renderInput()}
                    </FormProvider>
                )}
                {isListFieldType && (
                    <ReportFieldsInitialListValuePicker
                        listValues={reportField.values}
                        disabledOptions={reportField.disabledOptions}
                        value={initialValue}
                        onValueChange={(value) => setInitialValue(initialValue === value ? '' : value)}
                        confirmButtonOptions={{
                            showButton: hasAvailableListValues,
                            text: translate('common.save'),
                            isDisabled: initialValue === currentInitialValue,
                            onConfirm: () => submitListValueUpdate(initialValue),
                        }}
                    />
                )}
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default FieldsInitialValuePage;
