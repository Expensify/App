import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import type {PolicyFeature} from '@libs/PolicyUtils';
import {getReportFieldKey} from '@libs/ReportUtils';
import StringUtils from '@libs/StringUtils';
import {isReportFieldImportedFromIntegration, isReportFieldTargetValid, validateReportFieldListValueName} from '@libs/WorkspaceReportFieldUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import {addReportFieldListValue, createReportFieldsListValue} from '@userActions/Policy/ReportField';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/WorkspaceReportFieldForm';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React from 'react';
import {Keyboard} from 'react-native';

import useReportFieldDraftDiscardGuard from './useReportFieldDraftDiscardGuard';

type FieldsAddListValuePageProps = {
    policy: OnyxEntry<Policy>;
    policyID: string;
    reportFieldID?: string;
    featureName: ValueOf<typeof CONST.POLICY.MORE_FEATURES>;
    policyFeature: PolicyFeature;
    expectedTarget: ValueOf<typeof CONST.REPORT_FIELD_TARGETS>;
    testID: string;
};

function FieldsAddListValuePage({policy, policyID, reportFieldID, featureName, policyFeature, expectedTarget, testID}: FieldsAddListValuePageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput(true);
    const [formDraft] = useOnyx(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM_DRAFT);
    const {canWrite} = usePolicyFeatureWriteAccess(policy, policyFeature);
    const isCreatingField = !reportFieldID;
    const isInvoiceField = expectedTarget === CONST.REPORT_FIELD_TARGETS.INVOICE;
    const backToRoute = isCreatingField ? (isInvoiceField ? ROUTES.WORKSPACE_INVOICE_FIELDS_LIST_VALUES : ROUTES.WORKSPACE_REPORT_FIELDS_LIST_VALUES).getRoute(policyID) : undefined;

    useReportFieldDraftDiscardGuard(policyID, isInvoiceField, isCreatingField);
    const reportField = reportFieldID ? policy?.fieldList?.[getReportFieldKey(reportFieldID)] : undefined;
    const isReportFieldInvalid = !!reportFieldID && (!reportField || !isReportFieldTargetValid(reportField, expectedTarget));
    const draftListValues = formDraft?.[INPUT_IDS.LIST_VALUES];
    const draftDisabledListValues = formDraft?.[INPUT_IDS.DISABLED_LIST_VALUES];

    const reportFieldListValues: string[] = reportFieldID ? Object.values(reportField?.values ?? {}) : (draftListValues ?? []);
    const listValues = reportFieldListValues;

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM>) =>
        validateReportFieldListValueName(values[INPUT_IDS.VALUE_NAME].trim(), '', listValues, INPUT_IDS.VALUE_NAME, translate);

    const createValue = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM>) => {
        if (reportFieldID) {
            addReportFieldListValue({policy, reportFieldID, valueName: values[INPUT_IDS.VALUE_NAME]});
        } else {
            createReportFieldsListValue({
                valueName: values[INPUT_IDS.VALUE_NAME],
                listValues: draftListValues ?? [],
                disabledListValues: draftDisabledListValues ?? [],
            });
        }
        Keyboard.dismiss();
        Navigation.goBack(backToRoute);
    };

    if (isReportFieldInvalid) {
        return <NotFoundPage />;
    }

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={featureName}
            policyFeature={policyFeature}
            shouldBeBlocked={isReportFieldImportedFromIntegration(reportField, policy)}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                style={styles.defaultModalContainer}
                testID={testID}
                shouldEnableMaxHeight
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.reportFields.addValue')}
                    onBackButtonPress={() => Navigation.goBack(backToRoute)}
                />
                <FormProvider
                    shouldConstrainWebContentHeight
                    submitFlexEnabled={false}
                    formID={ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM}
                    onSubmit={(values) => createValue({...values, [INPUT_IDS.VALUE_NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.VALUE_NAME])})}
                    submitButtonText={translate('common.save')}
                    validate={(values) => validate({...values, [INPUT_IDS.VALUE_NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.VALUE_NAME])})}
                    style={[styles.mh5, styles.flex1]}
                    enabledWhenOffline
                    isSubmitButtonVisible={canWrite}
                    shouldHideFixErrorsAlert
                    addBottomSafeAreaPadding
                >
                    <AutoGrowHeightInputContainer shouldKeepMinimumHeight>
                        {(maxAutoGrowHeight) => (
                            <InputWrapper
                                InputComponent={TextInput}
                                label={translate('common.value')}
                                accessibilityLabel={translate('common.value')}
                                inputID={INPUT_IDS.VALUE_NAME}
                                role={CONST.ROLE.PRESENTATION}
                                ref={inputCallbackRef}
                                disabled={!canWrite}
                                maxAutoGrowHeight={maxAutoGrowHeight}
                                autoGrowSingleLine
                            />
                        )}
                    </AutoGrowHeightInputContainer>
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default FieldsAddListValuePage;
