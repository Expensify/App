import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import ScreenWrapper from '@components/ScreenWrapper';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateDraftMerchantRule} from '@libs/actions/User';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import StringUtils from '@libs/StringUtils';
import {isRequiredFulfilled, isValidInputLength} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import MERCHANT_RULE_INPUT_IDS from '@src/types/form/MerchantRuleForm';

import React from 'react';
import {View} from 'react-native';

import {getMatchTypeLabel} from './matchTypeOptions';
import useMatchTypeDiscard from './useMatchTypeDiscard';
import useMerchantRuleRoute from './useMerchantRuleRoute';

type AddMerchantToMatchPageProps = PlatformStackScreenProps<
    SettingsNavigatorParamList,
    typeof SCREENS.WORKSPACE.RULES_MERCHANT_MERCHANT_TO_MATCH | typeof SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_MERCHANT_TO_MATCH
>;

function AddMerchantToMatchPage({route}: AddMerchantToMatchPageProps) {
    const {policyID, ruleID} = route.params;
    const {isEditing, backToRoute, getRuleRoute} = useMerchantRuleRoute(DYNAMIC_ROUTES.RULES_MERCHANT_MERCHANT_TO_MATCH_FROM_EXPENSE.path, policyID, ruleID);
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const [form] = useOnyx(ONYXKEYS.FORMS.MERCHANT_RULE_FORM);
    const {inputCallbackRef} = useAutoFocusInput(true);

    const currentValue = form?.merchantToMatch ?? '';

    const keepMatchType = useMatchTypeDiscard('matchType', form?.matchType);

    const goBack = () => {
        Navigation.goBack(backToRoute);
    };

    const onSave = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.MERCHANT_RULE_FORM>) => {
        keepMatchType();
        updateDraftMerchantRule(values);
        goBack();
    };

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.MERCHANT_RULE_FORM>) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.MERCHANT_RULE_FORM> = {};
        const fieldID = MERCHANT_RULE_INPUT_IDS.MERCHANT_TO_MATCH;
        const fieldValue = values[fieldID] ?? '';

        if (typeof fieldValue !== 'string') {
            return errors;
        }

        const trimmedValue = fieldValue.trim();

        if (!isRequiredFulfilled(fieldValue)) {
            // A rule can match on a category or a tag instead, so clearing the merchant here is how an admin swaps
            // one condition for another. The rule editor still refuses a rule that matches on nothing.
            return errors;
        }

        const {isValid, byteLength} = isValidInputLength(trimmedValue, CONST.MERCHANT_NAME_MAX_BYTES);

        if (!isValid) {
            errors[fieldID] = translate('common.error.characterLimitExceedCounter', byteLength, CONST.MERCHANT_NAME_MAX_BYTES);
        }

        return errors;
    };

    return (
        <ScreenWrapper
            testID="AddMerchantToMatchPage"
            offlineIndicatorStyle={styles.mtAuto}
            includeSafeAreaPaddingBottom
            shouldEnableMaxHeight
        >
            <HeaderWithBackButtonAndTitle
                title={translate('common.merchant')}
                onBackButtonPress={goBack}
            />
            <FormProvider
                shouldConstrainWebContentHeight
                submitFlexEnabled={false}
                style={[styles.flex1]}
                formID={ONYXKEYS.FORMS.MERCHANT_RULE_FORM}
                validate={(values) => validate({...values, [MERCHANT_RULE_INPUT_IDS.MERCHANT_TO_MATCH]: StringUtils.lineBreaksToSpaces(values[MERCHANT_RULE_INPUT_IDS.MERCHANT_TO_MATCH])})}
                onSubmit={(values) => onSave({...values, [MERCHANT_RULE_INPUT_IDS.MERCHANT_TO_MATCH]: StringUtils.lineBreaksToSpaces(values[MERCHANT_RULE_INPUT_IDS.MERCHANT_TO_MATCH])})}
                submitButtonText={translate('common.save')}
                enabledWhenOffline
                submitButtonStyles={[styles.ph5]}
                shouldUseStrictHtmlTagValidation
            >
                <AutoGrowHeightInputContainer shouldKeepMinimumHeight>
                    {(maxAutoGrowHeight) => (
                        <>
                            <View style={styles.mb5}>
                                <InputWrapper
                                    InputComponent={TextInput}
                                    inputID={MERCHANT_RULE_INPUT_IDS.MERCHANT_TO_MATCH}
                                    name={MERCHANT_RULE_INPUT_IDS.MERCHANT_TO_MATCH}
                                    defaultValue={currentValue}
                                    label={translate('common.merchant')}
                                    accessibilityLabel={translate('common.merchant')}
                                    role={CONST.ROLE.PRESENTATION}
                                    ref={inputCallbackRef}
                                    containerStyles={[styles.ph5]}
                                    maxAutoGrowHeight={maxAutoGrowHeight}
                                    autoGrowSingleLine
                                />
                            </View>
                            {/* Match type stays right under the input, inside the measured content, so the input only grows into the space left below it. */}
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.MERCHANT_RULE_MATCH_TYPE}
                                name={translate('workspace.rules.merchantRules.matchType')}
                                onPress={() =>
                                    Navigation.navigate(
                                        getRuleRoute(
                                            DYNAMIC_ROUTES.RULES_MERCHANT_MATCH_TYPE_FROM_EXPENSE.path,
                                            ROUTES.RULES_MERCHANT_MATCH_TYPE.getRoute(policyID, isEditing ? ruleID : undefined),
                                        ),
                                    )
                                }
                                value={getMatchTypeLabel('matchType', form?.matchType, translate)}
                            />
                        </>
                    )}
                </AutoGrowHeightInputContainer>
            </FormProvider>
        </ScreenWrapper>
    );
}

AddMerchantToMatchPage.displayName = 'AddMerchantToMatchPage';

export default AddMerchantToMatchPage;
