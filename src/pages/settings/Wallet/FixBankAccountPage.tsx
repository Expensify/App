import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import Button from '@components/Button';
import ConfirmationPage from '@components/ConfirmationPage';
import ConfirmationPageDefault from '@components/ConfirmationPage/composed/ConfirmationPageDefault';
import FixedFooter from '@components/FixedFooter';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearResendFailedValidationAmountsErrors, resendFailedValidationAmounts} from '@libs/actions/BankAccounts';
import {hasDebitBlockedError, hasInsufficientFundsError} from '@libs/BankAccountUtils';
import {getLatestErrorMessage} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {useRoute} from '@react-navigation/native';
import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

type FixBankAccountPageRoute = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.DYNAMIC_FIX_BANK_ACCOUNT>['route'];

function FixBankAccountPage() {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const route = useRoute<FixBankAccountPageRoute>();
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.FIX_BANK_ACCOUNT.path);
    const {isOffline} = useNetwork();
    const [hasSubmitted, setHasSubmitted] = useState(false);
    const illustrations = useMemoizedLazyIllustrations(['LaptopWithSecondScreenBank', 'ScissorsCuttingMoney']);

    const bankAccountID = route.params?.bankAccountID ? Number(route.params?.bankAccountID) : undefined;
    const [bankAccount] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST, {
        selector: (list) => (route.params?.bankAccountID ? list?.[route.params?.bankAccountID] : undefined),
    });
    const accountData = bankAccount?.accountData;
    const hasBankAccount = !!bankAccount;

    const isInsufficientFunds = hasInsufficientFundsError(accountData);
    const isDebitBlocked = hasDebitBlockedError(accountData);
    const isValidationFailed = accountData?.state === CONST.BANK_ACCOUNT.STATE.VALIDATION_FAILED;

    const isLoading = !!bankAccount?.pendingFields?.accountData;
    const resendErrorMessage = getLatestErrorMessage(bankAccount);
    const didSend = hasSubmitted && !isLoading && !isValidationFailed && !resendErrorMessage;

    useAccessibilityAnnouncement(translate('walletPage.fixBankAccount.successTitle'), didSend, {shouldAnnounceOnNative: true, shouldAnnounceOnWeb: true});

    // Clear stale errors when the RHP unmounts so the next open starts clean. Skipped for unknown IDs, since the merge would create an empty entry.
    useEffect(
        () => () => {
            if (!bankAccountID || !hasBankAccount) {
                return;
            }
            clearResendFailedValidationAmountsErrors(bankAccountID);
        },
        [bankAccountID, hasBankAccount],
    );

    const onResend = () => {
        if (!bankAccountID) {
            return;
        }
        setHasSubmitted(true);
        resendFailedValidationAmounts(bankAccountID);
    };

    const onDismiss = () => Navigation.dismissModal();
    const onBack = () => Navigation.goBack(backPath);

    const resendButton = (
        <View>
            {!!resendErrorMessage && (
                <View style={[styles.pAbsolute, styles.l0, styles.r0, styles.bFull, styles.mb2]}>
                    <FormHelpMessage
                        isError
                        message={resendErrorMessage}
                    />
                </View>
            )}
            <Button
                sentryLabel={CONST.SENTRY_LABEL.SETTINGS_WALLET.FIX_BANK_ACCOUNT_RESEND}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                size={CONST.BUTTON_SIZE.LARGE}
                isLoading={isLoading}
                isDisabled={isOffline || isLoading}
                onPress={onResend}
            >
                <Button.Text>{translate('walletPage.fixBankAccount.resendButton')}</Button.Text>
            </Button>
        </View>
    );

    return (
        <ScreenWrapper
            shouldEnableMaxHeight
            testID="FixBankAccountPage"
        >
            <FullPageNotFoundView shouldShow={!isValidationFailed && !didSend}>
                <HeaderWithBackButtonAndTitle
                    title={translate('walletPage.fixBankAccount.title')}
                    onBackButtonPress={didSend ? onDismiss : onBack}
                />
                {didSend && (
                    <ConfirmationPageDefault
                        illustration={illustrations.LaptopWithSecondScreenBank}
                        heading={translate('walletPage.fixBankAccount.successTitle')}
                        description={translate('walletPage.fixBankAccount.successBody')}
                        descriptionStyle={styles.textSupportingNormal}
                        buttonText={translate('walletPage.fixBankAccount.successButton')}
                        buttonSentryLabel={CONST.SENTRY_LABEL.SETTINGS_WALLET.FIX_BANK_ACCOUNT_SUCCESS_GOT_IT}
                        onButtonPress={onDismiss}
                        containerStyle={styles.flex1}
                    />
                )}
                {!didSend && isInsufficientFunds && (
                    <>
                        <ConfirmationPage style={styles.flex1}>
                            <ConfirmationPage.Content>
                                <ConfirmationPage.Illustration illustration={illustrations.ScissorsCuttingMoney} />
                                <ConfirmationPage.Heading>{translate('common.actionRequired')}</ConfirmationPage.Heading>
                                <ConfirmationPage.Description style={styles.textSupportingNormal}>
                                    {translate('walletPage.fixBankAccount.insufficientFundsBody')}
                                </ConfirmationPage.Description>
                            </ConfirmationPage.Content>
                        </ConfirmationPage>
                        <FixedFooter>{resendButton}</FixedFooter>
                    </>
                )}
                {!didSend && !isInsufficientFunds && (
                    <>
                        <ScrollView contentContainerStyle={[styles.flexGrow1, styles.ph5]}>
                            <Text
                                role={CONST.ROLE.HEADING}
                                aria-level={1}
                                style={[styles.textHeadlineH1, styles.mb3]}
                            >
                                {translate('common.actionRequired')}
                            </Text>
                            <RenderHTML
                                html={isDebitBlocked ? translate('walletPage.fixBankAccount.debitBlockedBody') : translate('walletPage.bankAccountStatus.validationFailedFallback')}
                            />
                        </ScrollView>
                        {isDebitBlocked && <FixedFooter>{resendButton}</FixedFooter>}
                    </>
                )}
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default FixBankAccountPage;
