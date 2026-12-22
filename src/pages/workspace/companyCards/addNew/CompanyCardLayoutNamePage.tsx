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

import {addErrorMessage} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import StringUtils from '@libs/StringUtils';
import {getFieldRequiredErrors, isValidInputLength} from '@libs/ValidationUtils';

import Navigation from '@navigation/Navigation';
import type {WorkspaceSplitNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import {setAddNewCompanyCardStepAndData} from '@userActions/CompanyCards';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/CompanyCardLayoutNameForm';

import React from 'react';

type CompanyCardLayoutNamePageProps = PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.COMPANY_CARDS_LAYOUT_NAME>;

function CompanyCardLayoutNamePage({route}: CompanyCardLayoutNamePageProps) {
    const {policyID} = route.params;
    const dynamicAddNewPath = createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARDS_ADD_NEW.path, ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID));
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {inputCallbackRef} = useAutoFocusInput(true);
    const [addNewCard] = useOnyx(ONYXKEYS.ADD_NEW_COMPANY_CARD);
    const defaultValue = addNewCard?.data?.companyCardLayoutName ?? '';
    const requiredFields = [INPUT_IDS.COMPANY_CARD_LAYOUT_NAME];

    const submit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.COMPANY_CARD_LAYOUT_NAME_FORM>) => {
        const companyCardLayoutName = values[INPUT_IDS.COMPANY_CARD_LAYOUT_NAME].trim();
        setAddNewCompanyCardStepAndData({
            data: {companyCardLayoutName},
        });
        Navigation.goBack(dynamicAddNewPath);
    };

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.COMPANY_CARD_LAYOUT_NAME_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.COMPANY_CARD_LAYOUT_NAME_FORM> => {
        const errors = getFieldRequiredErrors(values, requiredFields, translate);
        const {isValid, byteLength} = isValidInputLength(values[INPUT_IDS.COMPANY_CARD_LAYOUT_NAME], CONST.STANDARD_LENGTH_LIMIT);
        if (!isValid) {
            addErrorMessage(errors, INPUT_IDS.COMPANY_CARD_LAYOUT_NAME, translate('common.error.characterLimitExceedCounter', byteLength, CONST.STANDARD_LENGTH_LIMIT));
        }
        return errors;
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_COMPANY_CARDS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.COMPANY_CARDS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                testID="CompanyCardLayoutNamePage"
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnablePickerAvoiding={false}
                shouldEnableMaxHeight
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.companyCards.addNewCard.companyCardLayoutName')}
                    onBackButtonPress={() => Navigation.goBack(dynamicAddNewPath)}
                />
                <FormProvider
                    shouldConstrainWebContentHeight
                    submitFlexEnabled={false}
                    formID={ONYXKEYS.FORMS.COMPANY_CARD_LAYOUT_NAME_FORM}
                    submitButtonText={translate('common.save')}
                    onSubmit={(values) => submit({...values, [INPUT_IDS.COMPANY_CARD_LAYOUT_NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.COMPANY_CARD_LAYOUT_NAME])})}
                    validate={(values) => validate({...values, [INPUT_IDS.COMPANY_CARD_LAYOUT_NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.COMPANY_CARD_LAYOUT_NAME])})}
                    style={[styles.flexGrow1, styles.ph5]}
                    enabledWhenOffline
                    shouldHideFixErrorsAlert
                    addBottomSafeAreaPadding
                >
                    <AutoGrowHeightInputContainer
                        shouldKeepMinimumHeight
                        style={styles.mb4}
                    >
                        {(maxAutoGrowHeight) => (
                            <InputWrapper
                                InputComponent={TextInput}
                                inputID={INPUT_IDS.COMPANY_CARD_LAYOUT_NAME}
                                label={translate('workspace.companyCards.addNewCard.companyCardLayoutName')}
                                accessibilityLabel={translate('workspace.companyCards.addNewCard.companyCardLayoutName')}
                                role={CONST.ROLE.PRESENTATION}
                                defaultValue={defaultValue}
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

export default CompanyCardLayoutNamePage;
