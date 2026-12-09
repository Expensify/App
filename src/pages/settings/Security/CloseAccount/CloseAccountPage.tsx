import DelegateNoAccessWrapper from '@components/DelegateNoAccessWrapper';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useConfirmModal from '@hooks/useConfirmModal';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePayAndDowngrade from '@hooks/usePayAndDowngrade';
import useRuleBotGuardModal from '@hooks/useRuleBotGuardModal';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearDraftValues, setDraftValues} from '@libs/actions/FormActions';
import {calculateBillNewDot} from '@libs/actions/Policy/Policy';
import {getRuleBotEnforcedPolicy} from '@libs/AgentRulesUtils';
import {formatE164PhoneNumber, getPhoneNumberWithoutSpecialChars, sanitizePhoneOrEmail} from '@libs/LoginUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getFieldRequiredErrors} from '@libs/ValidationUtils';

import variables from '@styles/variables';

import {clearError} from '@userActions/CloseAccount';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/CloseAccountForm';

import {canDowngradeSelector} from '@selectors/Account';
import {Str} from 'expensify-common';
import React, {useEffect} from 'react';
import {View} from 'react-native';

function CloseAccountPage() {
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [countryCode = CONST.DEFAULT_COUNTRY_CODE] = useOnyx(ONYXKEYS.COUNTRY_CODE);
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [canDowngrade] = useOnyx(ONYXKEYS.ACCOUNT, {selector: canDowngradeSelector});

    // The account being closed can be a workspace's RuleBot agent. Closing it would leave the workspace's Agent rules without an enforcer, so it stays open until those rules are removed.
    const ruleBotEnforcedPolicy = getRuleBotEnforcedPolicy(session?.accountID, policies);

    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();

    const {showConfirmModal} = useConfirmModal();
    const showRuleBotGuardModal = useRuleBotGuardModal();
    const showCloseAccountWarningModal = () => {
        return showConfirmModal({
            title: translate('closeAccountPage.closeAccountWarning'),
            prompt: translate('closeAccountPage.closeAccountPermanentlyDeleteData'),
            confirmText: translate('common.yesContinue'),
            cancelText: translate('common.cancel'),
            shouldShowCancelButton: true,
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
            shouldDisableConfirmButtonWhenOffline: true,
        });
    };

    // If you are new to hooks this might look weird but basically it is something that only runs when the component unmounts
    // nothing runs on mount and we pass empty dependencies to prevent this from running on every re-render.
    // TODO: We should refactor this so that the data in instead passed directly as a prop instead of "side loading" the data
    // here, we left this as is during refactor to limit the breaking changes.
    useEffect(
        () => () => {
            clearError();
            clearDraftValues(ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM);
        },
        [],
    );

    const goToValidateCode = () => Navigation.navigate(ROUTES.SETTINGS_CLOSE_ACCOUNT_CONFIRM_VALIDATE_CODE);
    const {setIsDeletingPaidWorkspace, isLoadingBill} = usePayAndDowngrade(goToValidateCode, ROUTES.SETTINGS_CLOSE_ACCOUNT_PAY_FINAL_BILL);

    // Closing the account deletes the user's workspaces, and the last paid one can't be deleted until its final bill is paid.
    // The server decides whether a bill is due because archived workspaces count too, and they may not be loaded here.
    const continueToNextStep = () => {
        if (!canDowngrade) {
            goToValidateCode();
            return;
        }
        setIsDeletingPaidWorkspace(true);
        calculateBillNewDot();
    };

    const onSubmit = async (values: FormOnyxValues<typeof ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM>) => {
        if (ruleBotEnforcedPolicy) {
            showRuleBotGuardModal('closeAccount', ruleBotEnforcedPolicy.id);
            return;
        }
        const result = await showCloseAccountWarningModal();
        if (result.action !== ModalActions.CONFIRM) {
            return;
        }
        await setDraftValues(ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM, {
            reasonForLeaving: values.reasonForLeaving,
            phoneOrEmail: values.phoneOrEmail,
        });
        continueToNextStep();
    };

    const userEmailOrPhone = session?.email ? formatPhoneNumber(session.email) : null;

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM> => {
        const errors = getFieldRequiredErrors(values, ['reasonForLeaving', 'phoneOrEmail'], translate);

        if (values.phoneOrEmail && userEmailOrPhone) {
            let isValid = false;

            if (Str.isValidEmail(userEmailOrPhone)) {
                // Email comparison - use existing sanitization
                isValid = sanitizePhoneOrEmail(userEmailOrPhone) === sanitizePhoneOrEmail(values.phoneOrEmail);
            } else {
                // Phone number comparison - normalize to E.164
                const storedE164Phone = formatE164PhoneNumber(getPhoneNumberWithoutSpecialChars(userEmailOrPhone), countryCode);
                const inputE164Phone = formatE164PhoneNumber(getPhoneNumberWithoutSpecialChars(values.phoneOrEmail), countryCode);

                // Only compare if both numbers could be formatted to E.164
                if (storedE164Phone && inputE164Phone) {
                    isValid = storedE164Phone === inputE164Phone;
                }
            }

            if (!isValid) {
                errors.phoneOrEmail = translate('closeAccountPage.enterYourDefaultContactMethod');
            }
        }

        return errors;
    };

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            testID="CloseAccountPage"
        >
            <DelegateNoAccessWrapper accessDeniedVariants={[CONST.DELEGATE.DENIED_ACCESS_VARIANTS.DELEGATE]}>
                <HeaderWithBackButtonAndTitle title={translate('closeAccountPage.closeAccount')} />
                <FormProvider
                    formID={ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM}
                    validate={validate}
                    onSubmit={onSubmit}
                    submitButtonText={translate('closeAccountPage.closeAccount')}
                    style={[styles.flexGrow1, styles.mh5]}
                    buttonVariant={CONST.BUTTON_VARIANT.DANGER}
                    // onSubmit only opens a confirmation modal, so the press spinner would stay on forever when the modal
                    // is dismissed or blocked; the button only loads while the final bill is being checked.
                    shouldShowLoadingImmediatelyOnPress={false}
                    isLoading={!!isLoadingBill}
                >
                    <View
                        fsClass={CONST.FULLSTORY.CLASS.UNMASK}
                        style={[styles.flexGrow1]}
                    >
                        <Text>{translate('closeAccountPage.reasonForLeavingPrompt')}</Text>
                        <InputWrapper
                            InputComponent={TextInput}
                            inputID={INPUT_IDS.REASON_FOR_LEAVING}
                            autoGrowHeight
                            maxAutoGrowHeight={variables.textInputAutoGrowMaxHeight}
                            label={translate('closeAccountPage.enterMessageHere')}
                            aria-label={translate('closeAccountPage.enterMessageHere')}
                            role={CONST.ROLE.PRESENTATION}
                            containerStyles={[styles.mt5]}
                            forwardedFSClass={CONST.FULLSTORY.CLASS.UNMASK}
                        />
                        <Text style={[styles.mt5]}>
                            {translate('closeAccountPage.enterDefaultContactToConfirm')} <Text style={[styles.textStrong]}>{userEmailOrPhone}</Text>
                        </Text>
                        <InputWrapper
                            InputComponent={TextInput}
                            inputID={INPUT_IDS.PHONE_OR_EMAIL}
                            autoCapitalize="none"
                            label={translate('closeAccountPage.enterDefaultContact')}
                            aria-label={translate('closeAccountPage.enterDefaultContact')}
                            role={CONST.ROLE.PRESENTATION}
                            containerStyles={[styles.mt5]}
                            autoCorrect={false}
                            inputMode={userEmailOrPhone && Str.isValidEmail(userEmailOrPhone) ? CONST.INPUT_MODE.EMAIL : CONST.INPUT_MODE.TEXT}
                            forwardedFSClass={CONST.FULLSTORY.CLASS.UNMASK}
                        />
                    </View>
                </FormProvider>
            </DelegateNoAccessWrapper>
        </ScreenWrapper>
    );
}

export default CloseAccountPage;
