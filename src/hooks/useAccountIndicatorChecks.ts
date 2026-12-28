import {hasPersonalAgentErrors} from '@libs/AgentUtils';
import {hasPartiallySetupBankAccount, hasPersonalBankAccountMissingInfo, hasValidationFailedBankAccount} from '@libs/BankAccountUtils';
import {hasCardPendingDigitalWalletApproval, hasPendingExpensifyCardAction} from '@libs/CardUtils';
import {hasGmailConnectionErrorSelector} from '@libs/OAuthConnectionUtils';
import {hasSubscriptionGreenDotInfo, hasSubscriptionRedDotError} from '@libs/SubscriptionUtils';
import {expensifyLoginsSelector, hasDeviceManagementError, hasIntegrationServerLoginError, hasLoginListError, hasLoginListInfo, hasMissingDisplayName} from '@libs/UserUtils';

import useTimeSensitiveHomeAddress from '@pages/home/TimeSensitiveSection/hooks/useTimeSensitiveHomeAddress';
import useTimeSensitiveWiseMoreInfoNeeded from '@pages/home/TimeSensitiveSection/hooks/useTimeSensitiveWiseMoreInfoNeeded';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type IndicatorStatus from '@src/types/utils/IndicatorStatus';

import useCardFeedErrors from './useCardFeedErrors';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useHasPaymentMethodError from './useHasPaymentMethodError';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import usePoliciesWithCardFeedErrors from './usePoliciesWithCardFeedErrors';

type AccountIndicatorChecksResult = {
    accountStatus: IndicatorStatus | undefined;
    infoStatus: IndicatorStatus | undefined;
};

/** Returns the status of the first check that matches, so the order of the checks sets their priority. */
function getFirstMatchingStatus(checks: Array<[IndicatorStatus, boolean | undefined]>): IndicatorStatus | undefined {
    return checks.find(([, value]) => value)?.[0];
}

function useAccountIndicatorChecks(): AccountIndicatorChecksResult {
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [fundList] = useOnyx(ONYXKEYS.FUND_LIST);
    const [userWallet] = useOnyx(ONYXKEYS.USER_WALLET);
    const [walletTerms] = useOnyx(ONYXKEYS.WALLET_TERMS);
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {selector: expensifyLoginsSelector});
    const [privatePersonalDetails] = useOnyx(ONYXKEYS.PRIVATE_PERSONAL_DETAILS);
    const [allCards] = useOnyx(`${ONYXKEYS.CARD_LIST}`);
    const [stripeCustomerId] = useOnyx(ONYXKEYS.NVP_PRIVATE_STRIPE_CUSTOMER_ID);
    const [retryBillingSuccessful] = useOnyx(ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_SUCCESSFUL);
    const [billingDisputePending] = useOnyx(ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING);
    const [retryBillingFailed] = useOnyx(ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_FAILED);
    const [billingStatus] = useOnyx(ONYXKEYS.NVP_PRIVATE_BILLING_STATUS);
    const [amountOwed = 0] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const [ownerBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END);
    const [ownerTravelBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_TRAVEL_BILLING_GRACE_PERIOD_END);
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [reimbursementAccount] = useOnyx(ONYXKEYS.REIMBURSEMENT_ACCOUNT);
    const hasPaymentMethodErrorValue = useHasPaymentMethodError(bankAccountList, fundList, allCards, session?.email);
    const [hasDeviceManagementErrorValue] = useOnyx(ONYXKEYS.LOGINS, {selector: hasDeviceManagementError});
    const [hasIntegrationServerError] = useOnyx(ONYXKEYS.LOGINS, {selector: hasIntegrationServerLoginError});
    const [hasAgentError] = useOnyx(ONYXKEYS.COLLECTION.AGENT, {selector: (agents) => hasPersonalAgentErrors(agents, session?.accountID)});
    const [hasGmailConnectionError] = useOnyx(ONYXKEYS.NVP_PRIVATE_OAUTH_CONNECTIONS, {selector: hasGmailConnectionErrorSelector});
    const {isBetaEnabled} = usePermissions();

    const {
        companyCards: {shouldShowRBR: hasCompanyCardFeedErrors},
    } = useCardFeedErrors();
    const {isPolicyAdmin} = usePoliciesWithCardFeedErrors();
    const {shouldShowAddHomeAddress} = useTimeSensitiveHomeAddress();
    const {wiseMoreInfoNeededBankAccounts} = useTimeSensitiveWiseMoreInfoNeeded();

    const accountChecks: Array<[IndicatorStatus, boolean | undefined]> = [
        [CONST.INDICATOR_STATUS.HAS_USER_WALLET_ERRORS, Object.keys(userWallet?.errors ?? {}).length > 0],
        [CONST.INDICATOR_STATUS.HAS_PAYMENT_METHOD_ERROR, hasPaymentMethodErrorValue],
        [
            CONST.INDICATOR_STATUS.HAS_SUBSCRIPTION_ERRORS,
            hasSubscriptionRedDotError(
                stripeCustomerId,
                retryBillingSuccessful,
                billingDisputePending,
                retryBillingFailed,
                fundList,
                billingStatus,
                amountOwed,
                ownerBillingGracePeriodEnd,
                ownerTravelBillingGracePeriodEnd,
            ),
        ],
        [CONST.INDICATOR_STATUS.HAS_REIMBURSEMENT_ACCOUNT_ERRORS, Object.keys(reimbursementAccount?.errors ?? {}).length > 0],
        [CONST.INDICATOR_STATUS.HAS_LOGIN_LIST_ERROR, hasIntegrationServerError || (!!loginList && hasLoginListError(loginList))],
        // Wallet term errors that are not caused by an IOU (we show the red brick indicator for those in the LHN instead)
        [CONST.INDICATOR_STATUS.HAS_WALLET_TERMS_ERRORS, Object.keys(walletTerms?.errors ?? {}).length > 0 && !walletTerms?.chatReportID],
        [CONST.INDICATOR_STATUS.HAS_PHONE_NUMBER_ERROR, !!privatePersonalDetails?.errorFields?.phoneNumber],
        [CONST.INDICATOR_STATUS.HAS_EMPLOYEE_CARD_FEED_ERRORS, !isPolicyAdmin ? hasCompanyCardFeedErrors : false],
        [CONST.INDICATOR_STATUS.HAS_LOCKED_BANK_ACCOUNT, Object.values(bankAccountList ?? {}).some((bankAccount) => bankAccount?.accountData?.state === CONST.BANK_ACCOUNT.STATE.LOCKED)],
        [CONST.INDICATOR_STATUS.HAS_DEVICE_MANAGEMENT_ERROR, hasDeviceManagementErrorValue],
        [CONST.INDICATOR_STATUS.HAS_AGENT_ERRORS, !!hasAgentError],
        [CONST.INDICATOR_STATUS.HAS_VALIDATION_FAILED_BANK_ACCOUNT, hasValidationFailedBankAccount(bankAccountList)],
        [CONST.INDICATOR_STATUS.HAS_GMAIL_CONNECTION_ERRORS, isBetaEnabled(CONST.BETAS.RECEIPT_SYNC) && !!hasGmailConnectionError],
    ];

    const infoChecks: Array<[IndicatorStatus, boolean]> = [
        [CONST.INDICATOR_STATUS.HAS_LOGIN_LIST_INFO, !!loginList && hasLoginListInfo(loginList, session?.email)],
        [CONST.INDICATOR_STATUS.HAS_HOME_ADDRESS_INFO, shouldShowAddHomeAddress],
        [CONST.INDICATOR_STATUS.HAS_MISSING_DISPLAY_NAME_INFO, hasMissingDisplayName(currentUserPersonalDetails)],
        [CONST.INDICATOR_STATUS.HAS_PENDING_CARD_INFO, hasPendingExpensifyCardAction(allCards, privatePersonalDetails) || hasCardPendingDigitalWalletApproval(allCards)],
        [
            CONST.INDICATOR_STATUS.HAS_SUBSCRIPTION_INFO,
            hasSubscriptionGreenDotInfo(
                stripeCustomerId,
                retryBillingSuccessful,
                billingDisputePending,
                retryBillingFailed,
                fundList,
                billingStatus,
                amountOwed,
                ownerBillingGracePeriodEnd,
                ownerTravelBillingGracePeriodEnd,
            ),
        ],
        [CONST.INDICATOR_STATUS.HAS_PARTIALLY_SETUP_BANK_ACCOUNT_INFO, hasPartiallySetupBankAccount(bankAccountList) || hasPersonalBankAccountMissingInfo(bankAccountList)],
        [CONST.INDICATOR_STATUS.HAS_WISE_MORE_INFO_NEEDED_INFO, wiseMoreInfoNeededBankAccounts.length > 0],
    ];

    const accountStatus = getFirstMatchingStatus(accountChecks);
    const infoStatus = getFirstMatchingStatus(infoChecks);

    return {
        accountStatus,
        infoStatus,
    };
}

export default useAccountIndicatorChecks;
