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
import StringUtils from '@libs/StringUtils';
import {validateReportFieldListValueName} from '@libs/WorkspaceReportFieldUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import {renameReportFieldsListValue} from '@userActions/Policy/ReportField';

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

type FieldsEditValuePageProps = {
    policy: OnyxEntry<Policy>;
    policyID: string;
    valueIndex: number;
    featureName: ValueOf<typeof CONST.POLICY.MORE_FEATURES>;
    policyFeature: PolicyFeature;
    testID: string;
};

function FieldsEditValuePage({policy, policyID, valueIndex, featureName, policyFeature, testID}: FieldsEditValuePageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput(true);
    const [formDraft] = useOnyx(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM_DRAFT);
    const {canWrite} = usePolicyFeatureWriteAccess(policy, policyFeature);
    const isInvoiceField = featureName === CONST.POLICY.MORE_FEATURES.ARE_INVOICE_FIELDS_ENABLED;
    const valueSettingsRoute = (isInvoiceField ? ROUTES.WORKSPACE_INVOICE_FIELDS_VALUE_SETTINGS : ROUTES.WORKSPACE_REPORT_FIELDS_VALUE_SETTINGS).getRoute(policyID, valueIndex);

    useReportFieldDraftDiscardGuard(policyID, isInvoiceField);

    const currentValueName = formDraft?.listValues?.[valueIndex] ?? '';

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM>) =>
        validateReportFieldListValueName(values[INPUT_IDS.NEW_VALUE_NAME].trim(), currentValueName, formDraft?.[INPUT_IDS.LIST_VALUES] ?? [], INPUT_IDS.NEW_VALUE_NAME, translate);

    const editValue = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM>) => {
        const valueName = values[INPUT_IDS.NEW_VALUE_NAME]?.trim();
        if (currentValueName !== valueName) {
            renameReportFieldsListValue({
                valueIndex,
                newValueName: valueName,
                listValues: formDraft?.[INPUT_IDS.LIST_VALUES] ?? [],
            });
        }
        Keyboard.dismiss();
        Navigation.goBack(valueSettingsRoute);
    };

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={featureName}
            policyFeature={policyFeature}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                style={styles.defaultModalContainer}
                testID={testID}
                shouldEnableMaxHeight
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.reportFields.editValue')}
                    onBackButtonPress={() => Navigation.goBack(valueSettingsRoute)}
                />
                <FormProvider
                    shouldConstrainWebContentHeight
                    submitFlexEnabled={false}
                    formID={ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM}
                    onSubmit={(values) => editValue({...values, [INPUT_IDS.NEW_VALUE_NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.NEW_VALUE_NAME])})}
                    submitButtonText={translate('common.save')}
                    validate={(values) => validate({...values, [INPUT_IDS.NEW_VALUE_NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.NEW_VALUE_NAME])})}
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
                                defaultValue={currentValueName}
                                label={translate('common.value')}
                                accessibilityLabel={translate('common.value')}
                                inputID={INPUT_IDS.NEW_VALUE_NAME}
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

export default FieldsEditValuePage;
