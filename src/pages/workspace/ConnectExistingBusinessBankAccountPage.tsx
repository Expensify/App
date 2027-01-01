import ActivityIndicator from '@components/ActivityIndicator';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import {canUseMismatchedCurrencyBankAccount, isBankAccountPartiallySetup} from '@libs/BankAccountUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import {REIMBURSEMENT_ACCOUNT_ROUTE_NAMES} from '@libs/ReimbursementAccountUtils';
import {appendParam} from '@libs/Url';

import Navigation from '@navigation/Navigation';
import type {PlatformStackScreenProps} from '@navigation/PlatformStackNavigation/types';
import type {ConnectExistingBankAccountNavigatorParamList} from '@navigation/types';

import PaymentMethodList from '@pages/settings/Wallet/PaymentMethodList';
import type {PaymentMethodPressHandlerParams} from '@pages/settings/Wallet/WalletPage/types';

import {setReimbursementAccountLoading} from '@userActions/BankAccounts';
import {setWorkspaceCurrencyConversionFeesPreference, setWorkspaceReimbursement} from '@userActions/Policy/Policy';
import {navigateToBankAccountRoute, prepareNewBankAccountSetup} from '@userActions/ReimbursementAccount';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {connectedBankAccountIDSelector} from '@selectors/BankAccount';
import React, {useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

type ConnectExistingBusinessBankAccountPageProps = PlatformStackScreenProps<ConnectExistingBankAccountNavigatorParamList, typeof SCREENS.CONNECT_EXISTING_BUSINESS_BANK_ACCOUNT_ROOT>;

function ConnectExistingBusinessBankAccountPage({route}: ConnectExistingBusinessBankAccountPageProps) {
    const icons = useMemoizedLazyExpensifyIcons(['ArrowRight']);
    const policyID = route.params?.policyID;
    const backTo = route.params?.backTo;
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const {isBetaEnabled} = usePermissions();
    const [connectedBankAccountID] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST, {selector: connectedBankAccountIDSelector(policyID)});
    const isMismatchedReimbursementCurrencyBetaEnabled = isBetaEnabled(CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY);
    const policyName = policy?.name ?? '';
    const policyCurrency = policy?.outputCurrency ?? '';
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const isChangingBankAccount = route.params?.source === CONST.BANK_ACCOUNT.CONNECT_EXISTING_SOURCE.CHANGE_BANK_ACCOUNT;
    const isBankAccountFullySetup = !!policy?.achAccount && (policy.achAccount.state === CONST.BANK_ACCOUNT.STATE.OPEN || policy.achAccount.state === CONST.BANK_ACCOUNT.STATE.LOCKED);
    const connectedAccountBankAccountID = (isBankAccountFullySetup ? policy?.achAccount?.bankAccountID : connectedBankAccountID) ?? CONST.DEFAULT_NUMBER_ID;

    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const [isSelectingBankAccount, setIsSelectingBankAccount] = useState(false);

    const addBankAccount = async () => {
        // When changing the bank account we prepare a fresh setup (clearing the current account without disconnecting it).
        // We keep the policyID in the route so the newly connected account still links to the workspace's Workflows > Payments.
        // We must not set the loading flag here: during the change flow the page skips fetchData, so nothing would reset it.
        if (isChangingBankAccount) {
            const reimbursementAccount = await Onyx.get(ONYXKEYS.REIMBURSEMENT_ACCOUNT);
            prepareNewBankAccountSetup(policyCurrency, reimbursementAccount);
        } else {
            setReimbursementAccountLoading(true);
        }

        Navigation.setNavigationActionToMicrotaskQueue(() => {
            Navigation.navigate(appendParam(ROUTES.BANK_ACCOUNT_WITH_STEP_TO_OPEN.getRoute({policyID, backTo, isChangingBankAccount}), 'stepToOpen', REIMBURSEMENT_ACCOUNT_ROUTE_NAMES.NEW));
        });
    };

    const selectBankAccount = async ({methodID, accountData}: PaymentMethodPressHandlerParams) => {
        if (policyID === undefined) {
            return;
        }

        if (methodID && accountData?.state === CONST.BANK_ACCOUNT.STATE.VALIDATION_FAILED) {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.FIX_BANK_ACCOUNT.getRoute(methodID.toString())));
            return;
        }

        const newReimburserEmail = policy?.achAccount?.reimburser ?? policy?.owner ?? '';

        const [lastPaymentMethod, bankAccountList] = await Onyx.multiGet([ONYXKEYS.NVP_LAST_PAYMENT_METHOD, ONYXKEYS.BANK_ACCOUNT_LIST]);
        if (bankAccountList && methodID && methodID !== connectedAccountBankAccountID && methodID !== policy?.achAccount?.bankAccountID) {
            setIsSelectingBankAccount(true);
            const selectedBankAccount = bankAccountList[methodID];
            const isMismatchedCurrencyAccount =
                !!selectedBankAccount &&
                selectedBankAccount.bankCurrency !== policyCurrency &&
                canUseMismatchedCurrencyBankAccount(selectedBankAccount, isBetaEnabled(CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY));
            if (isMismatchedCurrencyAccount && !policy?.globalReimbursementFXPreferCompany) {
                setWorkspaceCurrencyConversionFeesPreference(policyID, true, policy?.globalReimbursementFXPreferCompany);
            }
            setWorkspaceReimbursement({
                policyID,
                currentAchAccount: policy?.achAccount,
                currentReimbursementChoice: policy?.reimbursementChoice,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                bankAccountID: methodID ?? CONST.DEFAULT_NUMBER_ID,
                reimburserEmail: newReimburserEmail,
                accountNumber: accountData?.accountNumber,
                addressName: accountData?.addressName,
                bankName: accountData?.additionalData?.bankName,
                state: accountData?.state,
                bankCurrency: bankAccountList[methodID]?.bankCurrency,
                lastPaymentMethod: lastPaymentMethod?.[policyID],
                shouldUpdateLastPaymentMethod: accountData?.state === CONST.BANK_ACCOUNT.STATE.OPEN,
                bankAccountList,
            });
            setReimbursementAccountLoading(true);
        }

        Navigation.setNavigationActionToMicrotaskQueue(() => {
            if (!isBankAccountPartiallySetup(accountData?.state)) {
                setReimbursementAccountLoading(false);
                Navigation.closeRHPFlow();
                return;
            }

            if (isChangingBankAccount) {
                Navigation.goBack(backTo);
                return;
            }

            navigateToBankAccountRoute({policyID, backTo, navigationOptions: {forceReplace: true}});
        });
    };

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom={false}
            testID={ConnectExistingBusinessBankAccountPage.displayName}
        >
            <HeaderWithBackButtonAndTitle
                title={translate('bankAccount.addBankAccount')}
                subtitle={policyName}
            />
            {isSelectingBankAccount ? (
                <View style={[styles.flex1, styles.justifyContentCenter, styles.alignItemsCenter]}>
                    <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                </View>
            ) : (
                <ScrollView style={[styles.w100, styles.ph5, shouldUseNarrowLayout ? styles.pt3 : styles.pt5, styles.pb5]}>
                    <Text>{translate('workspace.bankAccount.chooseAnExisting')}</Text>
                    <PaymentMethodList
                        onPress={selectBankAccount}
                        onAddBankAccountPress={addBankAccount}
                        style={[styles.mt5, styles.mhn5]}
                        listItemStyle={styles.ph5}
                        itemIconRight={icons.ArrowRight}
                        filterType={CONST.BANK_ACCOUNT.TYPE.BUSINESS}
                        filterCurrency={policyCurrency}
                        shouldIncludeMismatchedCurrencyBankAccounts={isMismatchedReimbursementCurrencyBetaEnabled}
                        excludeStates={[CONST.BANK_ACCOUNT.STATE.LOCKED]}
                        excludeBankAccountID={isChangingBankAccount ? connectedAccountBankAccountID : undefined}
                        shouldHideDefaultBadge
                        // The workspace bank account flow asks for the magic code itself and keeps the policyID after validation
                        shouldSkipDefaultAccountValidation
                    />
                </ScrollView>
            )}
        </ScreenWrapper>
    );
}

ConnectExistingBusinessBankAccountPage.displayName = 'ConnectExistingBusinessBankAccountPage';

export default ConnectExistingBusinessBankAccountPage;
