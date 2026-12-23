import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import Icon from '@components/Icon';
import LottieAnimations from '@components/LottieAnimations';
import MenuItem from '@components/MenuItem';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Section from '@components/Section';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import useChangeBankAccount from '@hooks/useChangeBankAccount';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResetBankAccountModal from '@hooks/useResetBankAccountModal';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLatestError, getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {hasActiveAdminWorkspaces} from '@libs/PolicyUtils';

import {goToWithdrawalAccountSetupStep, openPlaidView, updateReimbursementAccountDraft} from '@userActions/BankAccounts';
import {setDraftValues} from '@userActions/FormActions';
import {openExternalLink} from '@userActions/Link';
import {
    prepareNewBankAccountSetup,
    requestResetBankAccount,
    resetReimbursementAccount,
    setBankAccountSubStep,
    setReimbursementAccountOptionPressed,
    updateReimbursementAccount,
} from '@userActions/ReimbursementAccount';
import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import {authTokenTypeSelector} from '@src/selectors/Session';
import type {ReimbursementAccountForm} from '@src/types/form';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';
import type * as OnyxTypes from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React, {useEffect} from 'react';
import {View} from 'react-native';

type VerifiedBankAccountFlowEntryPointProps = {
    /** Bank account currently in setup */
    reimbursementAccount: OnyxEntry<OnyxTypes.ReimbursementAccount>;

    /** Callback to continue to the next step of the setup */
    onContinuePress: () => void;

    /** The workspace name */
    policyName?: string;

    /** The workspace ID */
    policyID?: string;

    /** Back to url passed from page */
    backTo?: Route;

    shouldShowContinueSetupButton: boolean | null;

    /** Whether the workspace currency is set to non USD currency */
    isNonUSDWorkspace: boolean;

    /** Method to set the state of shouldShowContinueSetupButton */
    setShouldShowContinueSetupButton?: (shouldShowContinueSetupButton: boolean) => void;

    isComingFromExpensifyCard?: boolean;

    /** Whether this instance is starting a fresh setup from a "change bank account" flow */
    isChangingBankAccount?: boolean;
};

const bankInfoStepKeys = INPUT_IDS.BANK_INFO_STEP;

function VerifiedBankAccountFlowEntryPoint({
    policyName = '',
    policyID = '',
    backTo = '',
    reimbursementAccount,
    onContinuePress,
    shouldShowContinueSetupButton,
    isNonUSDWorkspace,
    setShouldShowContinueSetupButton,
    isComingFromExpensifyCard,
    isChangingBankAccount,
}: VerifiedBankAccountFlowEntryPointProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const [authTokenType] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {translate} = useLocalize();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Bank', 'Connect', 'Lightbulb', 'Lock', 'RotateLeft']);

    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const [isPlaidDisabled] = useOnyx(ONYXKEYS.IS_PLAID_DISABLED);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const errors = reimbursementAccount?.errors ?? {};
    const pendingAction = reimbursementAccount?.pendingAction ?? null;
    const [reimbursementAccountOptionPressed] = useOnyx(ONYXKEYS.REIMBURSEMENT_ACCOUNT_OPTION_PRESSED);
    const isAccountValidated = account?.validated ?? false;

    const {login: currentUserLogin} = useCurrentUserPersonalDetails();
    const isCurrentUserPolicyAdminSelector = (policies: OnyxCollection<OnyxTypes.Policy>) => hasActiveAdminWorkspaces(currentUserLogin, policies);
    const [isCurrentUserPolicyAdmin] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: isCurrentUserPolicyAdminSelector});

    const personalBankAccounts = bankAccountList ? Object.keys(bankAccountList).filter((key) => bankAccountList[key].accountType === CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT) : [];

    const currency = reimbursementAccount?.achData?.currency;
    // The "Change bank account" option is only offered when opening a partially setup account from the Workflows > Payments section
    const isComingFromWorkflowsPayments = !!policyID && backTo === ROUTES.WORKSPACE_WORKFLOWS.getRoute(policyID);
    const shouldShowChangeBankAccount = shouldShowContinueSetupButton === true && isComingFromWorkflowsPayments;
    const handleChangeBankAccount = useChangeBankAccount(policyID, currency, reimbursementAccount?.achData?.bankAccountID);

    const removeExistingBankAccountDetails = () => {
        // In a "change bank account" flow, start a completely fresh setup so the new account's steps aren't prefilled.
        if (isChangingBankAccount && currency) {
            prepareNewBankAccountSetup(currency, reimbursementAccount);
            return;
        }
        const bankAccountData: Partial<ReimbursementAccountForm> = {
            [bankInfoStepKeys.ROUTING_NUMBER]: '',
            [bankInfoStepKeys.ACCOUNT_NUMBER]: '',
            [bankInfoStepKeys.PLAID_MASK]: '',
            [bankInfoStepKeys.IS_SAVINGS]: undefined,
            [bankInfoStepKeys.BANK_NAME]: '',
            [bankInfoStepKeys.PLAID_ACCOUNT_ID]: '',
            [bankInfoStepKeys.PLAID_ACCESS_TOKEN]: '',
        };
        updateReimbursementAccountDraft(bankAccountData);
        updateReimbursementAccount({bankAccountID: 0});
    };

    /**
     * Prepares and redirects user to next step in the USD flow
     */
    const prepareNextStep = (setupType: ValueOf<typeof CONST.BANK_ACCOUNT.SETUP_TYPE>) => {
        setBankAccountSubStep(setupType);
        goToWithdrawalAccountSetupStep(CONST.BANK_ACCOUNT.STEP.COUNTRY);
        Navigation.navigate(ROUTES.BANK_ACCOUNT_USD_SETUP.getRoute({policyID, page: CONST.BANK_ACCOUNT.PAGE_NAMES.COUNTRY, backTo}));
    };

    /**
     * optionPressed ref indicates what user selected before modal to validate account was displayed
     * In this hook we check if account was validated and then prepare the data for the option user selected.
     * Navigation to the next step is done by DynamicReimbursementAccountVerifyAccountPage.
     * note: non USD accounts only have manual option available
     */
    useEffect(() => {
        if (!isAccountValidated) {
            return;
        }

        if (reimbursementAccountOptionPressed === CONST.BANK_ACCOUNT.SETUP_TYPE.MANUAL) {
            removeExistingBankAccountDetails();
            if (isNonUSDWorkspace) {
                if (isComingFromExpensifyCard) {
                    setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {isComingFromExpensifyCard});
                }
                setReimbursementAccountOptionPressed(CONST.BANK_ACCOUNT.SETUP_TYPE.NONE);
                return;
            }

            setBankAccountSubStep(CONST.BANK_ACCOUNT.SETUP_TYPE.MANUAL);
            goToWithdrawalAccountSetupStep(CONST.BANK_ACCOUNT.STEP.COUNTRY);
            setReimbursementAccountOptionPressed(CONST.BANK_ACCOUNT.SETUP_TYPE.NONE);
        } else if (reimbursementAccountOptionPressed === CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID) {
            removeExistingBankAccountDetails();
            openPlaidView();
            setBankAccountSubStep(CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID);
            goToWithdrawalAccountSetupStep(CONST.BANK_ACCOUNT.STEP.COUNTRY);
            setReimbursementAccountOptionPressed(CONST.BANK_ACCOUNT.SETUP_TYPE.NONE);
        }
    }, [isAccountValidated, isNonUSDWorkspace, reimbursementAccountOptionPressed, isComingFromExpensifyCard, removeExistingBankAccountDetails]);

    const handleConnectManually = () => {
        if (!isAccountValidated) {
            setReimbursementAccountOptionPressed(CONST.BANK_ACCOUNT.SETUP_TYPE.MANUAL);
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.BANK_ACCOUNT_VERIFY_ACCOUNT.getRoute(CONST.BANK_ACCOUNT.SETUP_TYPE.MANUAL, isNonUSDWorkspace)));
            return;
        }

        removeExistingBankAccountDetails();

        if (isNonUSDWorkspace) {
            if (isComingFromExpensifyCard) {
                setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {isComingFromExpensifyCard});
            }
            Navigation.navigate(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: CONST.NON_USD_BANK_ACCOUNT.PAGE_NAME.CURRENCY_AND_COUNTRY, backTo}));
            return;
        }

        prepareNextStep(CONST.BANK_ACCOUNT.SETUP_TYPE.MANUAL);
    };

    const handleConnectPlaid = () => {
        if (isPlaidDisabled) {
            return;
        }

        if (!isAccountValidated) {
            setReimbursementAccountOptionPressed(CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID);
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.BANK_ACCOUNT_VERIFY_ACCOUNT.getRoute(CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID)));
            return;
        }

        removeExistingBankAccountDetails();
        prepareNextStep(CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID);
    };

    const navigateAfterReset = () => {
        // we want to navigate after reset if the user comes from settings/wallet or settings/wallet/bank-account-purpose
        if (!backTo.includes(ROUTES.SETTINGS_WALLET)) {
            return;
        }
        Navigation.goBack(isCurrentUserPolicyAdmin ? ROUTES.SETTINGS_BANK_ACCOUNT_PURPOSE : ROUTES.SETTINGS_WALLET);
    };

    useResetBankAccountModal({
        reimbursementAccount,
        isNonUSDWorkspace,
        setShouldShowContinueSetupButton,
        navigateAfterReset,
        backTo,
    });

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom={false}
            testID="VerifiedBankAccountFlowEntryPoint"
            shouldShowOfflineIndicatorInWideScreen
        >
            <HeaderWithBackButtonAndTitle
                title={translate('bankAccount.addBankAccount')}
                subtitle={policyName}
                onBackButtonPress={() => Navigation.goBack(backTo)}
            />

            <ScrollView style={styles.flex1}>
                <Section
                    title={translate(shouldShowContinueSetupButton === true ? 'workspace.bankAccount.almostDone' : 'workspace.bankAccount.streamlinePayments')}
                    titleStyles={styles.textHeadline}
                    subtitle={translate(shouldShowContinueSetupButton === true ? 'workspace.bankAccount.youAreAlmostDone' : 'bankAccount.toGetStarted')}
                    subtitleStyles={styles.textSupporting}
                    subtitleMuted
                    illustration={LottieAnimations.FastMoney}
                    illustrationBackgroundColor={theme.fallbackIconColor}
                    isCentralPane
                >
                    {!!personalBankAccounts.length && (
                        <View style={[styles.flexRow, styles.mt4, styles.alignItemsCenter, styles.pb1, styles.pt1]}>
                            <Icon
                                src={expensifyIcons.Lightbulb}
                                fill={theme.icon}
                                additionalStyles={styles.mr2}
                                size={CONST.ICON_SIZE.MEDIUM}
                            />
                            <Text
                                style={[styles.textLabelSupportingNormal, styles.flex1]}
                                suppressHighlighting
                            >
                                {translate('workspace.bankAccount.connectBankAccountNote')}
                            </Text>
                        </View>
                    )}
                    <View style={styles.mt4}>
                        {shouldShowContinueSetupButton === true ? (
                            <OfflineWithFeedback
                                errors={
                                    reimbursementAccount?.maxAttemptsReached ? getMicroSecondOnyxErrorWithTranslationKey('connectBankAccountStep.maxAttemptsReached') : getLatestError(errors)
                                }
                                errorRowStyles={styles.mt2}
                                shouldShowErrorMessages
                                onClose={reimbursementAccount?.maxAttemptsReached ? undefined : resetReimbursementAccount}
                            >
                                <MenuItemSectionRoot
                                    sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.ENTRY_POINT_CONTINUE_WITH_SETUP}
                                    onPress={callIfAuthenticated(onContinuePress, authTokenType)}
                                    isDisabled={!!pendingAction || (!isEmptyObject(errors) && !reimbursementAccount?.maxAttemptsReached)}
                                >
                                    <MenuItem.Row>
                                        <MenuItem.Leading>
                                            <MenuItem.Icon src={expensifyIcons.Connect} />
                                        </MenuItem.Leading>
                                        <MenuItem.Content>
                                            <MenuItem.Title>{translate('workspace.bankAccount.continueWithSetup')}</MenuItem.Title>
                                        </MenuItem.Content>
                                        <MenuItem.Trailing>
                                            <MenuItem.Chevron />
                                        </MenuItem.Trailing>
                                    </MenuItem.Row>
                                </MenuItemSectionRoot>
                                {shouldShowChangeBankAccount && (
                                    <MenuItemSectionRoot
                                        sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.ENTRY_POINT_CHANGE_BANK_ACCOUNT}
                                        onPress={callIfAuthenticated(handleChangeBankAccount, authTokenType)}
                                        isDisabled={!!pendingAction || (!isEmptyObject(errors) && !reimbursementAccount?.maxAttemptsReached)}
                                    >
                                        <MenuItem.Row>
                                            <MenuItem.Leading>
                                                <MenuItem.Icon src={expensifyIcons.Bank} />
                                            </MenuItem.Leading>
                                            <MenuItem.Content>
                                                <MenuItem.Title>{translate('workspace.bankAccount.changeBankAccount')}</MenuItem.Title>
                                            </MenuItem.Content>
                                            <MenuItem.Trailing>
                                                <MenuItem.Chevron />
                                            </MenuItem.Trailing>
                                        </MenuItem.Row>
                                    </MenuItemSectionRoot>
                                )}
                                <MenuItemSectionRoot
                                    sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.ENTRY_POINT_START_OVER}
                                    onPress={callIfAuthenticated(requestResetBankAccount, authTokenType)}
                                    isDisabled={!!pendingAction || (!isEmptyObject(errors) && !reimbursementAccount?.maxAttemptsReached)}
                                >
                                    <MenuItem.Row>
                                        <MenuItem.Leading>
                                            <MenuItem.Icon src={expensifyIcons.RotateLeft} />
                                        </MenuItem.Leading>
                                        <MenuItem.Content>
                                            <MenuItem.Title>{translate('workspace.bankAccount.startOver')}</MenuItem.Title>
                                        </MenuItem.Content>
                                        <MenuItem.Trailing>
                                            <MenuItem.Chevron />
                                        </MenuItem.Trailing>
                                    </MenuItem.Row>
                                </MenuItemSectionRoot>
                            </OfflineWithFeedback>
                        ) : (
                            <>
                                {!isNonUSDWorkspace && !shouldShowContinueSetupButton && (
                                    <MenuItemSectionRoot
                                        sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.ENTRY_POINT_CONNECT_WITH_PLAID}
                                        onPress={callIfAuthenticated(handleConnectPlaid, authTokenType)}
                                        isDisabled={!!isPlaidDisabled}
                                    >
                                        <MenuItem.Row>
                                            <MenuItem.Leading>
                                                <MenuItem.Icon src={expensifyIcons.Bank} />
                                            </MenuItem.Leading>
                                            <MenuItem.Content>
                                                <MenuItem.Title>{translate('bankAccount.connectOnlineWithPlaid')}</MenuItem.Title>
                                            </MenuItem.Content>
                                            <MenuItem.Trailing>
                                                <MenuItem.Chevron />
                                            </MenuItem.Trailing>
                                        </MenuItem.Row>
                                    </MenuItemSectionRoot>
                                )}
                                <MenuItemSectionRoot
                                    sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.ENTRY_POINT_CONNECT_MANUALLY}
                                    onPress={callIfAuthenticated(handleConnectManually, authTokenType)}
                                >
                                    <MenuItem.Row>
                                        <MenuItem.Leading>
                                            <MenuItem.Icon src={expensifyIcons.Connect} />
                                        </MenuItem.Leading>
                                        <MenuItem.Content>
                                            <MenuItem.Title>{translate('bankAccount.connectManually')}</MenuItem.Title>
                                        </MenuItem.Content>
                                        <MenuItem.Trailing>
                                            <MenuItem.Chevron />
                                        </MenuItem.Trailing>
                                    </MenuItem.Row>
                                </MenuItemSectionRoot>
                            </>
                        )}
                    </View>
                </Section>
                <View style={[styles.mv0, styles.mh5, styles.flexRow, styles.justifyContentBetween]}>
                    <TextLink
                        sentryLabel={CONST.SENTRY_LABEL.BANK_ACCOUNT.PRIVACY_LINK}
                        href={CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}
                    >
                        {translate('common.privacy')}
                    </TextLink>
                    <PressableWithoutFeedback
                        onPress={() => openExternalLink(CONST.ENCRYPTION_AND_SECURITY_HELP_URL)}
                        style={[styles.flexRow, styles.alignItemsCenter]}
                        accessibilityLabel={translate('bankAccount.yourDataIsSecure')}
                        sentryLabel={CONST.SENTRY_LABEL.BANK_ACCOUNT.DATA_SECURE_LINK}
                    >
                        <TextLink
                            sentryLabel={CONST.SENTRY_LABEL.BANK_ACCOUNT.DATA_SECURE_LINK}
                            href={CONST.ENCRYPTION_AND_SECURITY_HELP_URL}
                        >
                            {translate('bankAccount.yourDataIsSecure')}
                        </TextLink>
                        <View style={styles.ml1}>
                            <Icon
                                src={expensifyIcons.Lock}
                                fill={theme.link}
                            />
                        </View>
                    </PressableWithoutFeedback>
                </View>
            </ScrollView>
        </ScreenWrapper>
    );
}

export default VerifiedBankAccountFlowEntryPoint;
