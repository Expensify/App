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
import {getOwnedPaidPolicies} from '@libs/PolicyUtils';
import {getFieldRequiredErrors} from '@libs/ValidationUtils';

import variables from '@styles/variables';

import {clearError} from '@userActions/CloseAccount';
import {closeAccount} from '@userActions/User';

import CONST from '@src/CONST';
import type {SubscriptionType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/CloseAccountForm';
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {isUserValidatedSelector} from '@selectors/Account';
import {reasonForLeavingSelector} from '@selectors/CloseAccountForm';
import {Str} from 'expensify-common';
import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

/**
 * Closing the account deletes every workspace the user owns, and the last paid one can't be deleted until its final bill is paid.
 * That bill can only be paid (deleting the workspace) on a monthly subscription while it's the only paid workspace left, archived ones included.
 */
function shouldCalculateBillBeforeClosingAccount(subscriptionType: SubscriptionType | undefined, accountID: number | undefined, policies: OnyxCollection<Policy>) {
    return subscriptionType === CONST.SUBSCRIPTION.TYPE.PAY_PER_USE && getOwnedPaidPolicies(policies, accountID).length === 1;
}

function CloseAccountPage() {
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [countryCode = CONST.DEFAULT_COUNTRY_CODE] = useOnyx(ONYXKEYS.COUNTRY_CODE);
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [isUserValidated] = useOnyx(ONYXKEYS.ACCOUNT, {selector: isUserValidatedSelector});
    const [subscriptionType] = useOnyx(ONYXKEYS.NVP_PRIVATE_SUBSCRIPTION, {selector: (subscription) => subscription?.type});

    // The account being closed can be a workspace's RuleBot agent. Closing it would leave the workspace's Agent rules without an enforcer, so it stays open until those rules are removed.
    const ruleBotEnforcedPolicy = getRuleBotEnforcedPolicy(session?.accountID, policies);

    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();

    const continueClosingAccount = (reasonForLeaving: string) => {
        // An unvalidated account has no confirmed login to send a security code to, so it closes without one.
        // An account that hasn't loaded yet still asks for a code, so only an explicit false skips it.
        if (isUserValidated === false) {
            closeAccount(reasonForLeaving, '');
            return;
        }
        Navigation.navigate(ROUTES.SETTINGS_CLOSE_ACCOUNT_CONFIRM_VALIDATE_CODE);
    };

    // The final bill comes back after onSubmit returns, so the reason for leaving is read from the draft it saved
    const [draftReasonForLeaving] = useOnyx(ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM_DRAFT, {selector: reasonForLeavingSelector});
    const {setIsDeletingPaidWorkspace, isLoadingBill} = usePayAndDowngrade(() => continueClosingAccount(draftReasonForLeaving ?? ''));
    const [hasRequestedBill, setHasRequestedBill] = useState(false);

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

    const onSubmit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM>) => {
        if (ruleBotEnforcedPolicy) {
            showRuleBotGuardModal('closeAccount', ruleBotEnforcedPolicy.id);
            return;
        }
        showCloseAccountWarningModal().then((result) => {
            if (result.action !== ModalActions.CONFIRM) {
                return;
            }

            // Paying the final bill doesn't need a security code, so every account settles it before closing
            setDraftValues(ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM, {
                reasonForLeaving: values.reasonForLeaving,
                phoneOrEmail: values.phoneOrEmail,
            }).then(() => {
                if (shouldCalculateBillBeforeClosingAccount(subscriptionType, session?.accountID, policies)) {
                    setHasRequestedBill(true);
                    setIsDeletingPaidWorkspace(true);
                    calculateBillNewDot();
                    return;
                }
                continueClosingAccount(values.reasonForLeaving);
            });
        });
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
                    // is dismissed or blocked. A CloseAccount request shows its own loading through the form state. This
                    // prop only adds loading while the final bill this page asked for is calculated, since that flag is
                    // persisted and would stay on after a reload in the middle of that request.
                    shouldShowLoadingImmediatelyOnPress={false}
                    isLoading={hasRequestedBill && !!isLoadingBill}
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

export {shouldCalculateBillBeforeClosingAccount};
export default CloseAccountPage;
