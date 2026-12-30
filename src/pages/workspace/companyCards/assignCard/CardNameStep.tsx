import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import CollapsibleHeaderOnKeyboard from '@components/CollapsibleHeaderOnKeyboard';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import TextInput from '@components/TextInput';
import withLimitedCopilotNoAccess from '@components/withLimitedCopilotNoAccess';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {getCardNameError, getCardNameErrorMessage} from '@libs/CardUtils';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import StringUtils from '@libs/StringUtils';

import Navigation from '@navigation/Navigation';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import {setAssignCardStepAndData} from '@userActions/CompanyCards';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/EditExpensifyCardNameForm';

import React from 'react';

type CardNameStepProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.COMPANY_CARDS_ASSIGN_CARD_CARD_NAME>;

function CardNameStep({route}: CardNameStepProps) {
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput(true);
    const styles = useThemeStyles();
    const [assignCard] = useOnyx(ONYXKEYS.ASSIGN_CARD);

    const policyID = route.params.policyID;

    const cardToAssign = assignCard?.cardToAssign;

    const submit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.EDIT_WORKSPACE_COMPANY_CARD_NAME_FORM>) => {
        setAssignCardStepAndData({
            cardToAssign: {
                customCardName: StringUtils.sanitizeName(values.name),
                isCustomCardNameEdited: true,
            },
            isEditing: false,
        });
        Navigation.goBack();
    };

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.EDIT_WORKSPACE_COMPANY_CARD_NAME_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.EDIT_WORKSPACE_COMPANY_CARD_NAME_FORM> => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.EDIT_WORKSPACE_COMPANY_CARD_NAME_FORM> = {};
        const error = getCardNameError(values.name);

        if (error) {
            errors[INPUT_IDS.NAME] = getCardNameErrorMessage(translate, error, values.name);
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
                shouldEnableMaxHeight
                testID="CardNameStep"
                shouldEnablePickerAvoiding={false}
                enableEdgeToEdgeBottomSafeAreaPadding
            >
                <CollapsibleHeaderOnKeyboard>
                    <HeaderWithBackButtonAndTitle
                        title={translate('workspace.moreFeatures.companyCards.cardName')}
                        onBackButtonPress={() => {
                            setAssignCardStepAndData({isEditing: false});
                            Navigation.goBack();
                        }}
                    />
                    <Text style={[styles.mh5, styles.mt3, styles.mb5]}>{translate('workspace.moreFeatures.companyCards.giveItNameInstruction')}</Text>
                </CollapsibleHeaderOnKeyboard>
                <FormProvider
                    shouldConstrainWebContentHeight
                    submitFlexEnabled={false}
                    key={cardToAssign?.customCardName}
                    formID={ONYXKEYS.FORMS.EDIT_WORKSPACE_COMPANY_CARD_NAME_FORM}
                    submitButtonText={translate('common.save')}
                    onSubmit={(values) => submit({...values, [INPUT_IDS.NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.NAME])})}
                    style={[styles.flex1, styles.mh5]}
                    enabledWhenOffline
                    validate={(values) => validate({...values, [INPUT_IDS.NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.NAME])})}
                    shouldHideFixErrorsAlert
                    addBottomSafeAreaPadding
                >
                    <AutoGrowHeightInputContainer shouldKeepMinimumHeight>
                        {(maxAutoGrowHeight) => (
                            <InputWrapper
                                InputComponent={TextInput}
                                inputID={INPUT_IDS.NAME}
                                label={translate('workspace.moreFeatures.companyCards.cardName')}
                                aria-label={translate('workspace.moreFeatures.companyCards.cardName')}
                                role={CONST.ROLE.PRESENTATION}
                                defaultValue={cardToAssign?.customCardName}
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

export default withLimitedCopilotNoAccess(CardNameStep);
