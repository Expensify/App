/** Runs the pay option picked for the selected Search rows, or shows what has to be done first. */
import type {ContinueActionParams, PaymentMethodType} from '@components/KYCWall/types';
import type {PopoverMenuItem} from '@components/PopoverMenu';

import {isStandardIOUPaymentType} from '@libs/actions/Search';
import deferModalPresentationAfterPopoverDismiss from '@libs/deferModalPresentationAfterPopoverDismiss';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import {canPayOffline, getActivePaymentType, selectPartiallySetupBankAccount} from '@libs/PaymentUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {BankAccountList, BillingGraceEndPeriod, Policy} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import type {BankAccountMenuItem, BulkPaySelectionData} from './types';

/**
 * Checks if current menu item is a valid bulk pay option
 */
function isValidBulkPayOption(item: PopoverMenuItem) {
    if (!item.key) {
        return false;
    }
    return Object.values(CONST.PAYMENT_METHODS).some((paymentMethod) => paymentMethod === item.key) || isStandardIOUPaymentType(item.key);
}

/**
 * Handles the click event when user selects bulk pay action.
 * When triggering KYC for VBBA with a specific bank account selected, call setPendingPaymentAdditionalData
 * so that onSuccessfulKYC can pass the selected account methodID to confirmPayment.
 */
function handleBulkPayItemSelected(params: {
    item: PopoverMenuItem;
    triggerKYCFlow: (params: ContinueActionParams) => void;
    isAccountLocked: boolean;
    showLockedAccountModal: () => void;
    policy: OnyxEntry<Policy>;
    businessBankAccountOptions: BankAccountMenuItem[] | undefined;
    bankAccountList: OnyxEntry<BankAccountList>;
    activeAdminPolicies: Policy[];
    isUserValidated: boolean | undefined;
    isDelegateAccessRestricted: boolean;
    userBillingGracePeriodEnds: OnyxCollection<BillingGraceEndPeriod>;
    showDelegateNoAccessModal: () => void;
    amountOwed: OnyxEntry<number>;
    ownerBillingGracePeriodEnd: OnyxEntry<number>;
    confirmPayment?: (paymentType: PaymentMethodType | undefined, additionalData?: BulkPaySelectionData) => void;
    setPendingPaymentAdditionalData?: (data: BulkPaySelectionData | undefined) => void;
    currentUserAccountID: number;
    isOffline: boolean;
    showOfflineModal: () => void;
    areAllMatchingItemsSelected: boolean;
    verifyAccountAndResume: (retry?: () => void) => void;
    isBankPayBlockedForSelection?: boolean;
}) {
    const {
        item,
        triggerKYCFlow,
        isAccountLocked,
        showLockedAccountModal,
        policy,
        businessBankAccountOptions,
        bankAccountList,
        activeAdminPolicies,
        isUserValidated,
        isDelegateAccessRestricted,
        userBillingGracePeriodEnds,
        showDelegateNoAccessModal,
        confirmPayment,
        amountOwed,
        ownerBillingGracePeriodEnd,
        setPendingPaymentAdditionalData,
        currentUserAccountID,
        isOffline,
        showOfflineModal,
        areAllMatchingItemsSelected,
        verifyAccountAndResume,
        isBankPayBlockedForSelection,
    } = params;
    const {paymentType, policyFromPaymentMethod, policyFromContext, shouldSelectPaymentMethod} = getActivePaymentType(item.key, activeAdminPolicies, businessBankAccountOptions, policy?.id);
    // Early return if item is not a valid payment method and not a policy-based payment option
    if (!isValidBulkPayOption(item) && !policyFromPaymentMethod) {
        Log.info('[BulkPay] Dropping bulk pay: selected item is not a valid payment option', false, {itemKey: item.key});
        return;
    }

    // Check the menu key, not paymentType, because getActivePaymentType maps workspace and invoice keys to ELSEWHERE.
    if (isOffline && !canPayOffline(item.key, areAllMatchingItemsSelected)) {
        Log.info('[BulkPay] Blocking bulk pay: offline');
        deferModalPresentationAfterPopoverDismiss(showOfflineModal);
        return;
    }

    if (isDelegateAccessRestricted) {
        Log.info('[BulkPay] Blocking bulk pay: delegate access is restricted');
        deferModalPresentationAfterPopoverDismiss(showDelegateNoAccessModal);
        return;
    }

    if (isAccountLocked) {
        Log.info('[BulkPay] Blocking bulk pay: account is locked');
        deferModalPresentationAfterPopoverDismiss(showLockedAccountModal);
        return;
    }

    if (policy && shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)) {
        Log.info('[BulkPay] Blocking bulk pay: billable actions are restricted', false, {policyID: policy.id});
        Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policy?.id));
        return;
    }

    // A bank payment of this selection pays none of it, so explain why instead of asking for account validation or bank setup it would never use
    if (isBankPayBlockedForSelection && item.key !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE) {
        Log.info('[BulkPay] Skipping account validation and bank setup: nothing is owed on the selected reports');
        confirmPayment?.(paymentType, item?.additionalData);
        return;
    }

    if (!isUserValidated && item.key !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE) {
        Log.info('[BulkPay] Blocking bulk pay: user is not validated, redirecting to account verification');
        // Store the pending bulk pay so it resumes after the user validates, instead of being dropped on the way to the magic-code screen.
        verifyAccountAndResume(() => handleBulkPayItemSelected({...params, isUserValidated: true}));
        return;
    }

    // The pay menu can offer any open business bank account the admin has access to, not only the one linked to
    // the policy, so when a specific open account is selected we pay with it directly instead of gating on the
    // KYC wall, which only accepts the policy-linked account and would bounce the user to the bank account setup.
    const selectedBankAccountID = (item?.additionalData as BulkPaySelectionData | undefined)?.bankAccountID;
    const selectedBankAccountData = selectedBankAccountID ? bankAccountList?.[selectedBankAccountID]?.accountData : undefined;

    if (
        item.key === CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT &&
        selectPartiallySetupBankAccount({accountData: selectedBankAccountData, methodID: selectedBankAccountID, policy: policyFromPaymentMethod ?? policyFromContext})
    ) {
        return;
    }

    const isPayingWithSelectedOpenBusinessBankAccount =
        item.key === CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT &&
        selectedBankAccountData?.type === CONST.BANK_ACCOUNT.TYPE.BUSINESS &&
        selectedBankAccountData?.state === CONST.BANK_ACCOUNT.STATE.OPEN;

    if ((!!policyFromPaymentMethod || shouldSelectPaymentMethod) && item.key !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE && !isPayingWithSelectedOpenBusinessBankAccount) {
        Log.info('[BulkPay] Routing bulk pay through the KYC wall', false, {
            itemKey: item.key,
            policyID: (policyFromPaymentMethod ?? policyFromContext)?.id,
            selectedBankAccountID,
            selectedBankAccountState: selectedBankAccountData?.state,
        });
        setPendingPaymentAdditionalData?.(item?.additionalData);
        triggerKYCFlow({
            event: undefined,
            iouPaymentType: paymentType,
            paymentMethod: item.key,
            policy: policyFromPaymentMethod ?? policyFromContext,
            personalBankAccountOnSuccessFallbackRoute: paymentType === CONST.IOU.PAYMENT_TYPE.EXPENSIFY || paymentType === CONST.IOU.PAYMENT_TYPE.VBBA ? ROUTES.ENABLE_PAYMENTS : undefined,
        });

        return;
    }

    confirmPayment?.(paymentType, item?.additionalData);
}

export default handleBulkPayItemSelected;
