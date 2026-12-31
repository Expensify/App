import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import type {PreferredCurrency} from '@hooks/usePreferredCurrency';

import type {PersonalPolicyTypeExcludedProps} from '@pages/settings/Subscription/SubscriptionPlan/SubscriptionPlanCard';

import type {SubscriptionType} from '@src/CONST';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BillingGraceEndPeriod, BillingStatus, Fund, FundList, IntroSelected, Policy, PrivateSubscription, StripeCustomerID} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type IconAsset from '@src/types/utils/IconAsset';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {addMonths, differenceInSeconds, fromUnixTime, isAfter, isBefore} from 'date-fns';
import {fromZonedTime} from 'date-fns-tz';

import {convertToShortDisplayString} from './CurrencyUtils';
import {getOwnedPaidPolicies, isArchivedOrPendingDeletePolicy, isPolicyOwner} from './PolicyUtils';

const PAYMENT_STATUS = {
    POLICY_OWNER_WITH_AMOUNT_OWED: 'policy_owner_with_amount_owed',
    POLICY_OWNER_WITH_AMOUNT_OWED_OVERDUE: 'policy_owner_with_amount_owed_overdue',
    OWNER_OF_POLICY_UNDER_INVOICING: 'owner_of_policy_under_invoicing',
    OWNER_OF_POLICY_UNDER_INVOICING_OVERDUE: 'owner_of_policy_under_invoicing_overdue',
    OWNER_OF_POLICY_WITH_OVERDUE_TRAVEL_INVOICE: 'owner_of_policy_with_overdue_travel_invoice',
    OWNER_OF_POLICY_WITH_OVERDUE_TRAVEL_INVOICE_LOCKED: 'owner_of_policy_with_overdue_travel_invoice_locked',
    BILLING_DISPUTE_PENDING: 'billing_dispute_pending',
    CARD_AUTHENTICATION_REQUIRED: 'authentication_required',
    INSUFFICIENT_FUNDS: 'insufficient_funds',
    CARD_EXPIRED: 'expired_card',
    CARD_EXPIRE_SOON: 'card_expire_soon',
    RETRY_BILLING_SUCCESS: 'retry_billing_success',
    RETRY_BILLING_ERROR: 'retry_billing_error',
    GENERIC_API_ERROR: 'generic_api_error',
} as const;

/** How much earlier than its trial a workspace can be stamped, because the server may read its clock separately for each of the two */
const TRIAL_START_TOLERANCE_MS = CONST.DATE.SECONDS_PER_MINUTE * CONST.MILLISECONDS_PER_SECOND;

type DiscountInfo = {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    discountType: number;
};

type SubscriptionPlanInfo = {
    title: string;
    subtitle: string;
    note: string | undefined;
    benefits: string[];
    src: IconAsset;
    description: string;
};

/**
 * @returns Whether the workspace owner's grace period is overdue.
 */
function hasGracePeriodOverdue(gracePeriodEndUnixSeconds: OnyxEntry<number>): boolean {
    return !!gracePeriodEndUnixSeconds && isAfter(new Date(), fromUnixTime(gracePeriodEndUnixSeconds));
}

/**
 * @returns Whether there is a card authentication error.
 */
function hasCardAuthenticatedError(stripeCustomerId: OnyxEntry<StripeCustomerID>, amountOwed: number) {
    return stripeCustomerId?.status === 'authentication_required' && amountOwed === 0;
}

/**
 * @returns Whether there is a billing dispute pending.
 */
function hasBillingDisputePending(billingDisputePending: number | undefined) {
    return !!billingDisputePending;
}

/**
 * @returns Whether there is a card expired error.
 */
function hasCardExpiredError(billingStatus: OnyxEntry<BillingStatus>, amountOwed: number) {
    return billingStatus?.declineReason === 'expired_card' && amountOwed !== 0;
}

/**
 * @returns Whether there is an insufficient funds error.
 */
function hasInsufficientFundsError(billingStatus: OnyxEntry<BillingStatus>, amountOwed: OnyxEntry<number>) {
    return billingStatus?.declineReason === 'insufficient_funds' && amountOwed !== 0;
}

function shouldShowPreTrialBillingBanner(
    introSelected: OnyxEntry<IntroSelected>,
    firstDayFreeTrial: string | undefined,
    lastDayFreeTrial: string | undefined,
    hasServerReachedTrialStart: boolean,
): boolean {
    // We don't want to show the Pre Trial banner if the user was a Test Drive Receiver that created their workspace
    // with the promo code.
    const wasUserTestDriveReceiver = introSelected?.previousChoices?.some((choice) => choice === CONST.ONBOARDING_CHOICES.TEST_DRIVE_RECEIVER);

    return !isUserOnFreeTrial(firstDayFreeTrial, lastDayFreeTrial, hasServerReachedTrialStart) && !hasUserFreeTrialEnded(lastDayFreeTrial) && !wasUserTestDriveReceiver;
}
/**
 * @returns The card to be used for subscription billing.
 */
function getCardForSubscriptionBilling(fundList: OnyxEntry<FundList>): Fund | undefined {
    return Object.values(fundList ?? {}).find((card) => card?.accountData?.additionalData?.isBillingCard);
}

/**
 * @returns Whether the card is due to expire soon.
 */
function hasCardExpiringSoon(fundList: OnyxEntry<FundList>, billingStatus: OnyxEntry<BillingStatus>): boolean {
    if (!isEmptyObject(billingStatus)) {
        return false;
    }

    const card = getCardForSubscriptionBilling(fundList);

    if (!card) {
        return false;
    }

    const cardYear = card?.accountData?.cardYear;
    const cardMonth = card?.accountData?.cardMonth;
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth();

    const isExpiringThisMonth = cardYear === currentYear && cardMonth === currentMonth;
    const isExpiringNextMonth = cardYear === (currentMonth === 12 ? currentYear + 1 : currentYear) && cardMonth === (currentMonth === 12 ? 1 : currentMonth + 1);

    return isExpiringThisMonth || isExpiringNextMonth;
}

/**
 * @param hasOwnedPaidPolicy Whether the current user owns a paid policy.
 */
function shouldShowDiscountBanner(
    hasOwnedPaidPolicy: boolean,
    hasTeam2025Pricing: boolean,
    subscriptionPlan: ValueOf<typeof CONST.POLICY.TYPE> | null,
    firstDayFreeTrial: string | undefined,
    lastDayFreeTrial: string | undefined,
    userBillingFundID: number | undefined,
    hasServerReachedTrialStart: boolean,
): boolean {
    if (!hasOwnedPaidPolicy) {
        return false;
    }

    if (!isUserOnFreeTrial(firstDayFreeTrial, lastDayFreeTrial, hasServerReachedTrialStart)) {
        return false;
    }

    if (doesUserHavePaymentCardAdded(userBillingFundID)) {
        return false;
    }

    if (hasTeam2025Pricing && subscriptionPlan === CONST.POLICY.TYPE.TEAM) {
        return false;
    }

    const dateNow = Math.floor(Date.now() / 1000);
    const firstDayTimestamp = fromZonedTime(`${firstDayFreeTrial}`, 'UTC').getTime() / 1000;
    const lastDayTimestamp = fromZonedTime(`${lastDayFreeTrial}`, 'UTC').getTime() / 1000;
    if (dateNow > lastDayTimestamp) {
        return false;
    }

    return dateNow <= firstDayTimestamp + CONST.TRIAL_DURATION_DAYS * CONST.DATE.SECONDS_PER_DAY;
}

function getEarlyDiscountInfo(firstDayFreeTrial: string | undefined): DiscountInfo | null {
    if (!firstDayFreeTrial) {
        return null;
    }
    const dateNow = Math.floor(Date.now() / 1000);
    const firstDayTimestamp = fromZonedTime(`${firstDayFreeTrial}`, 'UTC').getTime() / 1000;

    let timeLeftInSeconds;
    // Home shows only the hours, minutes and seconds, so the time left has to stay under a day when the device clock is behind
    const timeLeft24 = Math.min(CONST.DATE.SECONDS_PER_DAY - (dateNow - firstDayTimestamp), CONST.DATE.SECONDS_PER_DAY - 1);
    if (timeLeft24 > 0) {
        timeLeftInSeconds = timeLeft24;
    } else {
        timeLeftInSeconds = firstDayTimestamp + CONST.TRIAL_DURATION_DAYS * CONST.DATE.SECONDS_PER_DAY - dateNow;
    }

    if (timeLeftInSeconds <= 0) {
        return null;
    }

    return {
        days: Math.floor(timeLeftInSeconds / CONST.DATE.SECONDS_PER_DAY),
        hours: Math.floor((timeLeftInSeconds % CONST.DATE.SECONDS_PER_DAY) / 3600),
        minutes: Math.floor((timeLeftInSeconds % 3600) / 60),
        seconds: Math.floor(timeLeftInSeconds % 60),
        discountType: timeLeft24 > 0 ? 50 : 25,
    };
}

/**
 * @returns Whether there is a retry billing error.
 */
function hasRetryBillingError(retryBillingFailed: boolean | undefined): boolean {
    return !!retryBillingFailed;
}

/**
 * @returns Whether the retry billing was successful.
 */
function isRetryBillingSuccessful(retryBillingSuccessful: boolean | undefined): boolean {
    return !!retryBillingSuccessful;
}

type SubscriptionStatus = {
    status: string;
    isError?: boolean;
};

/**
 * @returns The subscription status.
 */
function getSubscriptionStatus(
    stripeCustomerId: OnyxEntry<StripeCustomerID>,
    retryBillingSuccessful: boolean | undefined,
    billingDisputePending: number | undefined,
    retryBillingFailed: boolean | undefined,
    fundList: OnyxEntry<FundList>,
    billingStatus: OnyxEntry<BillingStatus>,
    amountOwed: number,
    ownerBillingGracePeriodEnd: OnyxEntry<number>,
    ownerTravelBillingGracePeriodEnd: OnyxEntry<number>,
): SubscriptionStatus | undefined {
    // An overdue travel invoice is independent of the subscription balance, and it locks the workspace on its own,
    // so it outranks every subscription status below
    if (ownerTravelBillingGracePeriodEnd) {
        return {
            status: hasGracePeriodOverdue(ownerTravelBillingGracePeriodEnd)
                ? PAYMENT_STATUS.OWNER_OF_POLICY_WITH_OVERDUE_TRAVEL_INVOICE_LOCKED
                : PAYMENT_STATUS.OWNER_OF_POLICY_WITH_OVERDUE_TRAVEL_INVOICE,
            isError: true,
        };
    }

    if (ownerBillingGracePeriodEnd) {
        if (amountOwed !== 0) {
            // 1. Policy owner with amount owed, within grace period
            if (!hasGracePeriodOverdue(ownerBillingGracePeriodEnd)) {
                return {
                    status: PAYMENT_STATUS.POLICY_OWNER_WITH_AMOUNT_OWED,
                    isError: true,
                };
            }

            // 2. Policy owner with amount owed, overdue (past grace period)
            if (hasGracePeriodOverdue(ownerBillingGracePeriodEnd)) {
                return {
                    isError: true,
                    status: PAYMENT_STATUS.POLICY_OWNER_WITH_AMOUNT_OWED_OVERDUE,
                };
            }
        } else {
            // 3. Owner of policy under invoicing, within grace period
            if (!hasGracePeriodOverdue(ownerBillingGracePeriodEnd)) {
                return {
                    status: PAYMENT_STATUS.OWNER_OF_POLICY_UNDER_INVOICING,
                    isError: true,
                };
            }

            // 4. Owner of policy under invoicing, overdue (past grace period)
            if (hasGracePeriodOverdue(ownerBillingGracePeriodEnd)) {
                return {
                    status: PAYMENT_STATUS.OWNER_OF_POLICY_UNDER_INVOICING_OVERDUE,
                    isError: true,
                };
            }
        }
    }
    // 5. Billing disputed by cardholder
    if (hasBillingDisputePending(billingDisputePending)) {
        return {
            status: PAYMENT_STATUS.BILLING_DISPUTE_PENDING,
            isError: true,
        };
    }

    // 6. Card not authenticated
    if (hasCardAuthenticatedError(stripeCustomerId, amountOwed)) {
        return {
            status: PAYMENT_STATUS.CARD_AUTHENTICATION_REQUIRED,
            isError: true,
        };
    }

    // 7. Insufficient funds
    if (hasInsufficientFundsError(billingStatus, amountOwed)) {
        return {
            status: PAYMENT_STATUS.INSUFFICIENT_FUNDS,
            isError: true,
        };
    }

    // 8. Card expired
    if (hasCardExpiredError(billingStatus, amountOwed)) {
        return {
            status: PAYMENT_STATUS.CARD_EXPIRED,
            isError: true,
        };
    }

    // 9. Card due to expire soon
    if (hasCardExpiringSoon(fundList, billingStatus)) {
        return {
            status: PAYMENT_STATUS.CARD_EXPIRE_SOON,
        };
    }

    // 10. Retry billing success
    if (isRetryBillingSuccessful(retryBillingSuccessful)) {
        return {
            status: PAYMENT_STATUS.RETRY_BILLING_SUCCESS,
            isError: false,
        };
    }

    // 11. Retry billing error
    if (hasRetryBillingError(retryBillingFailed)) {
        return {
            status: PAYMENT_STATUS.RETRY_BILLING_ERROR,
            isError: true,
        };
    }

    return undefined;
}

/**
 * @returns Whether there is a subscription red dot error.
 */
function hasSubscriptionRedDotError(
    stripeCustomerId: OnyxEntry<StripeCustomerID>,
    retryBillingSuccessful: boolean | undefined,
    billingDisputePending: number | undefined,
    retryBillingFailed: boolean | undefined,
    fundList: OnyxEntry<FundList>,
    billingStatus: OnyxEntry<BillingStatus>,
    amountOwed: number,
    ownerBillingGracePeriodEnd: OnyxEntry<number>,
    ownerTravelBillingGracePeriodEnd: OnyxEntry<number>,
): boolean {
    return (
        getSubscriptionStatus(
            stripeCustomerId,
            retryBillingSuccessful,
            billingDisputePending,
            retryBillingFailed,
            fundList,
            billingStatus,
            amountOwed,
            ownerBillingGracePeriodEnd,
            ownerTravelBillingGracePeriodEnd,
        )?.isError ?? false
    );
}

/**
 * @returns Whether there is a subscription green dot info.
 */
function hasSubscriptionGreenDotInfo(
    stripeCustomerId: OnyxEntry<StripeCustomerID>,
    retryBillingSuccessful: boolean | undefined,
    billingDisputePending: number | undefined,
    retryBillingFailed: boolean | undefined,
    fundList: OnyxEntry<FundList>,
    billingStatus: OnyxEntry<BillingStatus>,
    amountOwed: number,
    ownerBillingGracePeriodEnd: OnyxEntry<number>,
    ownerTravelBillingGracePeriodEnd: OnyxEntry<number>,
): boolean {
    return (
        getSubscriptionStatus(
            stripeCustomerId,
            retryBillingSuccessful,
            billingDisputePending,
            retryBillingFailed,
            fundList,
            billingStatus,
            amountOwed,
            ownerBillingGracePeriodEnd,
            ownerTravelBillingGracePeriodEnd,
        )?.isError === false
    );
}

/**
 * Calculates the remaining number of days of the workspace owner's free trial before it ends.
 */
function calculateRemainingFreeTrialDays(firstDayFreeTrial: string | undefined, lastDayFreeTrial: string | undefined): number {
    if (!firstDayFreeTrial || !lastDayFreeTrial) {
        return 0;
    }

    const currentDate = new Date();
    const firstDayFreeTrialDate = new Date(`${firstDayFreeTrial}Z`);
    // A device clock behind the trial start would otherwise count a day more than the trial has
    const countFrom = isBefore(currentDate, firstDayFreeTrialDate) ? firstDayFreeTrialDate : currentDate;
    const lastDayFreeTrialDate = new Date(`${lastDayFreeTrial}Z`);
    const diffInSeconds = differenceInSeconds(lastDayFreeTrialDate, countFrom);
    const diffInDays = Math.ceil(diffInSeconds / 86400);

    return diffInDays < 0 ? 0 : diffInDays;
}

/**
 * @param hasOwnedPaidPolicy - Whether the current user owns a paid workspace. Only owners see the badge.
 * @returns The free trial badge text .
 */
function getFreeTrialText(
    hasOwnedPaidPolicy: boolean,
    translate: LocalizedTranslate,
    introSelected: OnyxEntry<IntroSelected>,
    firstDayFreeTrial: string | undefined,
    lastDayFreeTrial: string | undefined,
    privateSubscription: OnyxEntry<PrivateSubscription>,
    hasServerReachedTrialStart: boolean,
): string | undefined {
    if (!hasOwnedPaidPolicy) {
        return undefined;
    }

    // The expiring-soon warning takes precedence over the trial banners on the Subscription page, so the badge must not show trial copy alongside it.
    if (shouldShowSubscriptionExpiringSoonUI(privateSubscription)) {
        return undefined;
    }

    if (shouldShowPreTrialBillingBanner(introSelected, firstDayFreeTrial, lastDayFreeTrial, hasServerReachedTrialStart)) {
        return translate('subscription.billingBanner.preTrial.title');
    }
    if (isUserOnFreeTrial(firstDayFreeTrial, lastDayFreeTrial, hasServerReachedTrialStart)) {
        // Badges have less room than the billing banner, so they drop the "Trial:" prefix and show only the remaining days.
        return translate('subscription.billingBanner.trialStarted.badgeTitle', {count: calculateRemainingFreeTrialDays(firstDayFreeTrial, lastDayFreeTrial)});
    }

    return undefined;
}

/** The earliest server time that shows that the trial has started. */
function getEarliestTrialStartMs(firstDayFreeTrial: string): number {
    return fromZonedTime(firstDayFreeTrial, 'UTC').getTime() - TRIAL_START_TOLERANCE_MS;
}

/**
 * Whether the server created the user's first workspace since the trial start. The server uses its own clock for both times, so if it did,
 * the trial has started, even if the device clock is behind. The server keeps this date after the workspace is deleted.
 */
function wasFirstPolicyCreatedSinceTrialStart(firstDayFreeTrial: string, firstPolicyCreatedDate: string | undefined): boolean {
    return !!firstPolicyCreatedDate && fromZonedTime(firstPolicyCreatedDate, 'UTC').getTime() >= getEarliestTrialStartMs(firstDayFreeTrial);
}

/**
 * Whether the server created or changed one of the user's own paid workspaces since the trial start, which also shows that the trial has
 * started. This covers a workspace upgraded from Submit, because the user's first workspace can be older than the trial.
 */
function hasPaidPolicyUpdateSinceTrialStart(firstDayFreeTrial: string, policies: OnyxCollection<Policy>, currentUserAccountID: number | undefined): boolean {
    const earliestUpdateMs = getEarliestTrialStartMs(firstDayFreeTrial);
    return getOwnedPaidPolicies(policies, currentUserAccountID).some(
        // The reply to creating a workspace has no `lastModified`, and a workspace upgraded from Submit was created before its trial
        ({created, lastModified}) =>
            (!!created && fromZonedTime(created, 'UTC').getTime() >= earliestUpdateMs) || (!!lastModified && lastModified / CONST.MICROSECONDS_PER_MS >= earliestUpdateMs),
    );
}

/**
 * Whether the free trial has started. The device clock can be behind the server's, so the trial also counts as started when the
 * server's own times show that it has.
 *
 * @param hasServerReachedTrialStart - The result of `useHasServerReachedTrialStart`.
 */
function hasTrialStarted(firstDayFreeTrial: string | undefined, hasServerReachedTrialStart: boolean): boolean {
    if (!firstDayFreeTrial) {
        return false;
    }

    return hasServerReachedTrialStart || Date.now() >= fromZonedTime(firstDayFreeTrial, 'UTC').getTime();
}

/**
 * Whether the workspace's owner is on its free trial period.
 */
function isUserOnFreeTrial(firstDayFreeTrial: string | undefined, lastDayFreeTrial: string | undefined, hasServerReachedTrialStart: boolean): boolean {
    if (!lastDayFreeTrial) {
        return false;
    }

    // Free Trials are stored in UTC so the below code will convert the provided UTC datetime to local time
    const lastDayFreeTrialDate = new Date(`${lastDayFreeTrial}Z`);

    return hasTrialStarted(firstDayFreeTrial, hasServerReachedTrialStart) && isBefore(new Date(), lastDayFreeTrialDate);
}

/**
 * Whether the workspace owner's free trial period has ended.
 */
function hasUserFreeTrialEnded(lastDayFreeTrial: string | undefined): boolean {
    if (!lastDayFreeTrial) {
        return false;
    }

    const currentDate = new Date();
    const lastDayFreeTrialDate = new Date(`${lastDayFreeTrial}Z`);

    return isAfter(currentDate, lastDayFreeTrialDate);
}

/**
 * Whether the user has a payment card added to its account.
 */
function doesUserHavePaymentCardAdded(userBillingFundID: number | undefined): boolean {
    return userBillingFundID !== undefined;
}

/**
 * Whether the user is eligible to cancel their subscription.
 * Annual subscribers who have committed to a subscription can cancel.
 * Excludes: non-annual users, active trial users, pre-trial users, and expired trial users who never subscribed.
 */
function canCancelSubscription(
    subscriptionType: SubscriptionType | undefined,
    firstDayFreeTrial: string | undefined,
    lastDayFreeTrial: string | undefined,
    userBillingFundID: number | undefined,
    hasPurchases: boolean | undefined,
): boolean {
    if (subscriptionType !== CONST.SUBSCRIPTION.TYPE.ANNUAL) {
        return false;
    }

    // User is on a free trial, or has trial dates for one that hasn't started yet
    if (firstDayFreeTrial && !hasUserFreeTrialEnded(lastDayFreeTrial)) {
        return false;
    }

    // User's trial ended — only allow cancellation if they have a card or have been billed before
    if (hasUserFreeTrialEnded(lastDayFreeTrial) && !doesUserHavePaymentCardAdded(userBillingFundID) && !hasPurchases) {
        return false;
    }

    return true;
}

/**
 * The only policy fields the billing restriction depends on: `ownerAccountID` for the check itself and `id` for the
 * restricted-action route. Callers can pass this fixed-size projection instead of a whole `Policy`, so a `useOnyx`
 * selector carrying a policy to the gate does not drag `employeeList`/`customUnits` through its output deep-compare.
 */
type BillingRestrictionPolicy = Pick<Policy, 'id' | 'ownerAccountID'>;

/**
 * Whether the user's billable actions should be restricted.
 */
function shouldRestrictUserBillableActions(
    policy: OnyxEntry<Pick<Policy, 'ownerAccountID'>>,
    ownerBillingGracePeriodEnd: OnyxEntry<number>,
    userBillingGracePeriodEnds: OnyxCollection<BillingGraceEndPeriod>,
    amountOwed: OnyxEntry<number>,
    currentUserAccountID: number,
): boolean {
    const currentDate = new Date();

    // This logic will be executed if the user is a workspace's non-owner (normal user or admin).
    // We should restrict the workspace's non-owner actions if it's member of a workspace where the owner is
    // past due and is past its grace period end.
    for (const userBillingGraceEndPeriodEntry of Object.entries(userBillingGracePeriodEnds ?? {})) {
        const [entryKey, userBillingGracePeriodEnd] = userBillingGraceEndPeriodEntry;

        if (userBillingGracePeriodEnd && isAfter(currentDate, fromUnixTime(userBillingGracePeriodEnd.value))) {
            // Extracts the owner account ID from the collection member key.
            const ownerAccountID = Number(entryKey.slice(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END.length));

            if (isPolicyOwner(policy, ownerAccountID)) {
                return true;
            }
        }
    }

    // If it reached here it means that the user is actually the workspace's owner.
    // We should restrict the workspace's owner actions if it's past its grace period end date and it's owing some amount.
    if (
        isPolicyOwner(policy, currentUserAccountID) &&
        ownerBillingGracePeriodEnd &&
        amountOwed !== undefined &&
        amountOwed > 0 &&
        isAfter(currentDate, fromUnixTime(ownerBillingGracePeriodEnd))
    ) {
        return true;
    }

    return false;
}

function getSubscriptionPrice(
    plan: PersonalPolicyTypeExcludedProps | null,
    preferredCurrency: PreferredCurrency,
    privateSubscriptionType: SubscriptionType | undefined,
    hasTeam2025Pricing: boolean,
): number {
    // Submit is a free plan — no subscription price to look up.
    if (!privateSubscriptionType || !plan || plan === CONST.POLICY.TYPE.SUBMIT) {
        return 0;
    }

    if (hasTeam2025Pricing && plan === CONST.POLICY.TYPE.TEAM) {
        return CONST.SUBSCRIPTION_PRICES[preferredCurrency][plan][CONST.SUBSCRIPTION.PRICING_TYPE_2025];
    }

    return CONST.SUBSCRIPTION_PRICES[preferredCurrency][plan][privateSubscriptionType];
}

function shouldUseSimplifiedCollectSubscriptionUI(plan: PersonalPolicyTypeExcludedProps | null, hasTeam2025Pricing: boolean): boolean {
    return plan === CONST.POLICY.TYPE.TEAM && hasTeam2025Pricing;
}

function getSubscriptionPlanInfo(
    translate: LocalizedTranslate,
    subscriptionPlan: PersonalPolicyTypeExcludedProps | null,
    privateSubscriptionType: SubscriptionType | undefined,
    preferredCurrency: PreferredCurrency,
    isFromComparisonModal: boolean,
    hasTeam2025Pricing: boolean,
    illustrations: Record<'Mailbox' | 'ShieldYellow', IconAsset>,
): SubscriptionPlanInfo {
    const priceValue = getSubscriptionPrice(subscriptionPlan, preferredCurrency, privateSubscriptionType, hasTeam2025Pricing);
    const price = convertToShortDisplayString(priceValue, preferredCurrency);

    if (subscriptionPlan === CONST.POLICY.TYPE.TEAM) {
        let subtitle = translate('subscription.yourPlan.customPricing');
        let note: string | undefined = translate('subscription.yourPlan.asLowAs', price);

        if (hasTeam2025Pricing) {
            if (isFromComparisonModal) {
                subtitle = price;
                note = translate('subscription.yourPlan.perMemberMonth');
            } else {
                subtitle = translate('subscription.yourPlan.pricePerMemberMonth', price);
                note = undefined;
            }
        }

        return {
            title: translate('subscription.yourPlan.collect.title'),
            subtitle,
            note,
            benefits: [
                translate('subscription.yourPlan.collect.benefit1'),
                translate('subscription.yourPlan.collect.benefit2'),
                translate('subscription.yourPlan.collect.benefit3'),
                translate('subscription.yourPlan.collect.benefit4'),
                translate('subscription.yourPlan.collect.benefit5'),
                translate('subscription.yourPlan.collect.benefit6'),
                translate('subscription.yourPlan.collect.benefit7'),
                translate('subscription.yourPlan.collect.benefit8'),
            ],
            src: illustrations.Mailbox,
            description: translate('subscription.yourPlan.collect.description'),
        };
    }

    return {
        title: translate('subscription.yourPlan.control.title'),
        subtitle: translate('subscription.yourPlan.customPricing'),
        note: translate('subscription.yourPlan.asLowAs', price),
        benefits: [
            translate('subscription.yourPlan.control.benefit1'),
            translate('subscription.yourPlan.control.benefit2'),
            translate('subscription.yourPlan.control.benefit3'),
            translate('subscription.yourPlan.control.benefit4'),
            translate('subscription.yourPlan.control.benefit5'),
            translate('subscription.yourPlan.control.benefit6'),
            translate('subscription.yourPlan.control.benefit7'),
            translate('subscription.yourPlan.control.benefit8'),
        ],
        src: illustrations.ShieldYellow,
        description: translate('subscription.yourPlan.control.description'),
    };
}

function shouldShowTrialEndedUI(
    currentUserAccountID: number | undefined,
    lastDayFreeTrial: string | undefined,
    userBillingFundID: number | undefined,
    policies: OnyxCollection<Policy>,
    isGrandfatheredFree: boolean | undefined,
    isFromInternalDomain: boolean | undefined,
    privateSubscriptionType: SubscriptionType | undefined,
): boolean {
    if (!getOwnedPaidPolicies(policies, currentUserAccountID).some((policy) => !isArchivedOrPendingDeletePolicy(policy))) {
        return false;
    }
    if (isGrandfatheredFree || isFromInternalDomain) {
        return false;
    }
    if (isSubscriptionTypeOfInvoicing(privateSubscriptionType)) {
        return false;
    }
    if (doesUserHavePaymentCardAdded(userBillingFundID)) {
        return false;
    }
    return hasUserFreeTrialEnded(lastDayFreeTrial);
}

/**
 * Whether to warn the subscription owner that their annual subscription is about to lapse, matching the Expensify
 * Classic trigger: an annual subscription, auto-renew switched off, and an end date one month or less away.
 *
 * `endDate` is compared against now rather than trusting `type` alone: billing converts a lapsed subscription to
 * pay-per-use asynchronously, so the NVP can still read annual with an end date in the past. That makes this a
 * strictly pre-expiry warning. It never renders a retroactive "your subscription expired on X".
 */
function shouldShowSubscriptionExpiringSoonUI(privateSubscription: OnyxEntry<PrivateSubscription>): boolean {
    // An absent `autoRenew` means the subscription still renews, so only an explicit `false` qualifies.
    if (privateSubscription?.type !== CONST.SUBSCRIPTION.TYPE.ANNUAL || (privateSubscription?.autoRenew ?? true) || !privateSubscription?.endDate) {
        return false;
    }

    // `endDate` is a date-only string. Anchor it to midnight the way `formatSubscriptionEndDate` does.
    const endDate = new Date(`${privateSubscription.endDate}T00:00:00`);
    const now = new Date();

    return isAfter(endDate, now) && !isAfter(endDate, addMonths(now, 1));
}

function isSubscriptionTypeOfInvoicing(privateSubscriptionType: SubscriptionType | undefined) {
    return privateSubscriptionType === CONST.SUBSCRIPTION.TYPE.INVOICING;
}

/**
 * Calculates the current day number of the trial (1-indexed).
 * Returns 0 if firstDayFreeTrial is undefined or trial hasn't started yet.
 */
function calculateTrialDayNumber(firstDayFreeTrial: string | undefined): number {
    if (!firstDayFreeTrial) {
        return 0;
    }
    const currentDate = new Date();
    const firstDayDate = new Date(`${firstDayFreeTrial}Z`);
    const diffInMs = currentDate.getTime() - firstDayDate.getTime();
    if (diffInMs < 0) {
        return 0;
    }
    return Math.floor(diffInMs / (24 * 60 * 60 * 1000)) + 1;
}

/**
 * Calculates the remaining time in seconds until the trial ends.
 */
function calculateRemainingTrialSeconds(lastDayFreeTrial: string | undefined): number {
    if (!lastDayFreeTrial) {
        return 0;
    }
    const currentDate = new Date();
    const lastDayDate = new Date(`${lastDayFreeTrial}Z`);
    const diffInSeconds = differenceInSeconds(lastDayDate, currentDate);
    return diffInSeconds < 0 ? 0 : diffInSeconds;
}

export {
    calculateRemainingFreeTrialDays,
    canCancelSubscription,
    doesUserHavePaymentCardAdded,
    getCardForSubscriptionBilling,
    getFreeTrialText,
    getSubscriptionStatus,
    hasCardAuthenticatedError,
    hasCardExpiredError,
    hasGracePeriodOverdue,
    hasSubscriptionGreenDotInfo,
    hasSubscriptionRedDotError,
    hasPaidPolicyUpdateSinceTrialStart,
    wasFirstPolicyCreatedSinceTrialStart,
    hasTrialStarted,
    hasUserFreeTrialEnded,
    isUserOnFreeTrial,
    PAYMENT_STATUS,
    shouldRestrictUserBillableActions,
    shouldShowPreTrialBillingBanner,
    shouldShowDiscountBanner,
    getEarlyDiscountInfo,
    getSubscriptionPlanInfo,
    getSubscriptionPrice,
    shouldUseSimplifiedCollectSubscriptionUI,
    shouldShowTrialEndedUI,
    shouldShowSubscriptionExpiringSoonUI,
    isSubscriptionTypeOfInvoicing,
    calculateTrialDayNumber,
    calculateRemainingTrialSeconds,
    hasInsufficientFundsError,
};

export type {BillingRestrictionPolicy, DiscountInfo};
