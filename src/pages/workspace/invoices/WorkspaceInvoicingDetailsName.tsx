import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import StringUtils from '@libs/StringUtils';
import {getFieldRequiredErrors} from '@libs/ValidationUtils';

import Navigation from '@navigation/Navigation';
import type {SettingsNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import {updateInvoiceCompanyName} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/WorkspaceInvoicesCompanyNameForm';

import React from 'react';

type WorkspaceInvoicingDetailsNameProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.INVOICES_COMPANY_NAME>;

function WorkspaceInvoicingDetailsName({route}: WorkspaceInvoicingDetailsNameProps) {
    const {policyID} = route.params;

    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput(true);
    const styles = useThemeStyles();
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);

    const submit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_INVOICES_COMPANY_NAME_FORM>) => {
        if (values[INPUT_IDS.COMPANY_NAME] !== policy?.invoice?.companyName) {
            updateInvoiceCompanyName(policyID, values[INPUT_IDS.COMPANY_NAME], policy?.invoice?.companyName);
        }
        Navigation.goBack();
    };

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_INVOICES_COMPANY_NAME_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.WORKSPACE_INVOICES_COMPANY_NAME_FORM> =>
        getFieldRequiredErrors(values, [INPUT_IDS.COMPANY_NAME], translate);

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_INVOICES_ENABLED}
        >
            <ScreenWrapper
                testID="WorkspaceInvoicingDetailsName"
                shouldEnablePickerAvoiding={false}
                shouldEnableMaxHeight
                enableEdgeToEdgeBottomSafeAreaPadding
            >
                <HeaderWithBackButtonAndTitle title={translate('workspace.invoices.companyName')} />
                <FormProvider
                    shouldConstrainWebContentHeight
                    submitFlexEnabled={false}
                    formID={ONYXKEYS.FORMS.WORKSPACE_INVOICES_COMPANY_NAME_FORM}
                    submitButtonText={translate('common.save')}
                    onSubmit={(values) => submit({...values, [INPUT_IDS.COMPANY_NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.COMPANY_NAME])})}
                    style={[styles.flex1, styles.mh5]}
                    enabledWhenOffline
                    validate={(values) => validate({...values, [INPUT_IDS.COMPANY_NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.COMPANY_NAME])})}
                    shouldHideFixErrorsAlert
                    addBottomSafeAreaPadding
                >
                    <AutoGrowHeightInputContainer shouldKeepMinimumHeight>
                        {(maxAutoGrowHeight) => (
                            <InputWrapper
                                InputComponent={TextInput}
                                inputID={INPUT_IDS.COMPANY_NAME}
                                label={translate('workspace.invoices.companyName')}
                                accessibilityLabel={translate('workspace.invoices.companyName')}
                                role={CONST.ROLE.PRESENTATION}
                                defaultValue={policy?.invoice?.companyName}
                                shouldFollowStoredValue
                                ref={inputCallbackRef}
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

export default WorkspaceInvoicingDetailsName;
