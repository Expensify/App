import {act} from '@testing-library/react-native';

import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import {
    calculateRemainingFreeTrialDays,
    calculateRemainingTrialSeconds,
    calculateTrialDayNumber,
    canCancelSubscription,
    doesUserHavePaymentCardAdded,
    getEarlyDiscountInfo,
    getFreeTrialText,
    getSubscriptionStatus,
    hasCardAuthenticatedError,
    hasGracePeriodOverdue,
    hasSubscriptionGreenDotInfo,
    hasSubscriptionRedDotError,
    hasPaidPolicyUpdateSinceTrialStart,
    hasTrialStarted,
    hasUserFreeTrialEnded,
    isUserOnFreeTrial,
    PAYMENT_STATUS,
    shouldRestrictUserBillableActions,
    shouldShowDiscountBanner,
    shouldShowPreTrialBillingBanner,
    shouldShowSubscriptionExpiringSoonUI,
    shouldShowTrialEndedUI,
    shouldUseSimplifiedCollectSubscriptionUI,
    wasFirstPolicyCreatedSinceTrialStart,
} from '@libs/SubscriptionUtils';

import {getPrivatePromoDiscountInfo} from '@pages/settings/Subscription/utils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BillingGraceEndPeriod, BillingStatus, FundList, IntroSelected, Policy, PrivateSubscription, StripeCustomerID} from '@src/types/onyx';
import type PrivatePromoDiscount from '@src/types/onyx/PrivatePromoDiscount';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {addDays, addMinutes, addMonths, format as formatDate, getUnixTime, subDays, subSeconds} from 'date-fns';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {STRIPE_CUSTOMER_ID} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const billingGraceEndPeriod: BillingGraceEndPeriod = {
    value: 0,
};

// The grace period NVPs hold unix seconds, matching what the backend writes
const GRACE_PERIOD_DATE = getUnixTime(new Date()) + 3600;
const GRACE_PERIOD_DATE_OVERDUE = getUnixTime(new Date()) - 1;

const AMOUNT_OWED = 100;
const stripeCustomerId = STRIPE_CUSTOMER_ID;

const BILLING_STATUS_INSUFFICIENT_FUNDS: BillingStatus = {
    action: 'action',
    periodMonth: 'periodMonth',
    periodYear: 'periodYear',
    declineReason: 'insufficient_funds',
};
const BILLING_STATUS_EXPIRED_CARD: BillingStatus = {
    ...BILLING_STATUS_INSUFFICIENT_FUNDS,
    declineReason: 'expired_card',
};
const FUND_LIST: FundList = {
    defaultCard: {
        isDefault: true,
        accountData: {
            cardYear: new Date().getFullYear(),
            cardMonth: new Date().getMonth() + 1,
            additionalData: {
                isBillingCard: true,
            },
        },
    },
};

Onyx.init({keys: ONYXKEYS});

describe('SubscriptionUtils', () => {
    describe('getPrivatePromoDiscountInfo', () => {
        it('returns number promo discount value for numeric private promo discount', () => {
            const result = getPrivatePromoDiscountInfo(3, false);

            expect(result).toEqual({
                isSecretPromoCode: false,
                promoDiscountValue: 3,
            });
        });

        it('returns empty promo discount info when private promo discount is undefined', () => {
            const result = getPrivatePromoDiscountInfo(undefined, true);

            expect(result).toEqual({
                isSecretPromoCode: false,
                promoDiscountValue: undefined,
            });
        });

        it('uses yearly subscription discount for annual subscriptions', () => {
            const privatePromoDiscount: PrivatePromoDiscount = {
                monthlySubscriptionDiscount: 1,
                yearlySubscriptionDiscount: 5,
                isSecretPromoCode: true,
            };

            const result = getPrivatePromoDiscountInfo(privatePromoDiscount, true);

            expect(result).toEqual({
                isSecretPromoCode: true,
                promoDiscountValue: 5,
            });
        });

        it('uses monthly subscription discount for non-annual subscriptions', () => {
            const privatePromoDiscount: PrivatePromoDiscount = {
                monthlySubscriptionDiscount: 2,
                yearlySubscriptionDiscount: 7,
                isSecretPromoCode: false,
            };

            const result = getPrivatePromoDiscountInfo(privatePromoDiscount, false);

            expect(result).toEqual({
                isSecretPromoCode: false,
                promoDiscountValue: 2,
            });
        });
    });

    describe('calculateRemainingFreeTrialDays', () => {
        afterEach(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: null,
            });
        });

        it('should return 0 if the Onyx key is not set', () => {
            // Given a user without trial dates
            // When the remaining days are calculated
            const daysLeft = calculateRemainingFreeTrialDays(undefined, undefined);

            // Then none are left, because there is no trial to count
            expect(daysLeft).toBe(0);
        });

        it('should return 0 if the current date is after the free trial end date', () => {
            // Given a 30-day trial that ended 8 days ago
            const firstDayFreeTrial = formatDate(subDays(new Date(), 38), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const lastDayFreeTrial = formatDate(subDays(new Date(), 8), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);

            // When the remaining days are calculated
            const daysLeft = calculateRemainingFreeTrialDays(firstDayFreeTrial, lastDayFreeTrial);

            // Then none are left, because the count must not go below zero once the trial is over
            expect(daysLeft).toBe(0);
        });

        it('should return 1 if the current date is on the same day of the free trial end date, but some minutes earlier', () => {
            // Given a trial that ends in half an hour
            const firstDayFreeTrial = formatDate(subDays(new Date(), 29), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const lastDayFreeTrial = formatDate(addMinutes(new Date(), 30), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);

            // When the remaining days are calculated
            const daysLeft = calculateRemainingFreeTrialDays(firstDayFreeTrial, lastDayFreeTrial);

            // Then it still counts as one day, because the user can use the trial until it ends
            expect(daysLeft).toBe(1);
        });

        it('should return the remaining days if the current date is before the free trial end date', () => {
            // Given a trial that is under way and ends in 5 days
            const firstDayFreeTrial = formatDate(subDays(new Date(), 25), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const lastDayFreeTrial = formatDate(addDays(new Date(), 5), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);

            // When the remaining days are calculated
            const daysLeft = calculateRemainingFreeTrialDays(firstDayFreeTrial, lastDayFreeTrial);

            // Then the days are counted from now, because the trial start no longer matters once it has passed
            expect(daysLeft).toBe(5);
        });

        it('should not count more days than the trial has when the device clock is behind the trial start', () => {
            // Given a 30-day trial the server has just started, seen from a device clock that is a minute behind
            const trialStart = addMinutes(new Date(), 1);
            const firstDayFreeTrial = formatDate(trialStart, CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const lastDayFreeTrial = formatDate(addDays(trialStart, 30), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);

            // When the remaining days are calculated
            const daysLeft = calculateRemainingFreeTrialDays(firstDayFreeTrial, lastDayFreeTrial);

            // Then they are counted from the trial start, because the extra minute on the device clock would round up to 31 days
            expect(daysLeft).toBe(30);
        });
    });

    describe('hasPaidPolicyUpdateSinceTrialStart', () => {
        const ownerAccountID = 1001;
        const trialStart = '2026-12-31 13:05:00';
        const toMicroseconds = (utcTime: string) => new Date(utcTime).getTime() * CONST.MICROSECONDS_PER_MS;

        it.each<{description: string; firstDayFreeTrial?: string; policy: Partial<Policy>; expected: boolean}>([
            {description: 'the workspace was created with the trial', policy: {created: '2026-12-31 13:05:00'}, expected: true},
            {description: 'the server stamped the trial a second after the workspace', policy: {created: '2026-12-31 13:04:59'}, expected: true},
            {description: 'the workspace was created 2 minutes before the trial', policy: {created: '2026-12-31 13:03:00'}, expected: false},
            {
                description: 'the workspace was created on Submit and upgraded when the trial started',
                policy: {created: '2026-12-31 13:00:00', lastModified: toMicroseconds('2026-12-31T13:05:00.724Z')},
                expected: true,
            },
            {
                description: 'the workspace was last changed before the trial',
                policy: {created: '2026-12-30 13:00:00', lastModified: toMicroseconds('2026-12-31T13:00:00Z')},
                expected: false,
            },
            {
                description: 'the trial is set to start years after the last change',
                firstDayFreeTrial: '2030-01-01T00:00:00',
                policy: {created: '2026-12-31 13:05:00', lastModified: toMicroseconds('2026-12-31T13:10:00Z')},
                expected: false,
            },
            {
                description: 'the workspace is on Submit, which has no trial',
                policy: {type: CONST.POLICY.TYPE.SUBMIT, created: '2026-12-31 13:05:00', lastModified: toMicroseconds('2026-12-31T13:10:00Z')},
                expected: false,
            },
            {
                description: 'the workspace belongs to someone else',
                policy: {ownerAccountID: ownerAccountID + 1, created: '2026-12-31 13:05:00', lastModified: toMicroseconds('2026-12-31T13:10:00Z')},
                expected: false,
            },
        ])('should return $expected when $description', ({firstDayFreeTrial = trialStart, policy, expected}) => {
            // Given a workspace with the times the server stamped on it
            const policies: OnyxCollection<Policy> = {
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), ownerAccountID, created: undefined, lastModified: undefined, ...policy},
            };

            // When they are compared with the trial start
            const hasUpdate = hasPaidPolicyUpdateSinceTrialStart(firstDayFreeTrial, policies, ownerAccountID);

            // Then only a time at the trial start or later counts, because it shows that the server's clock has already reached the start
            expect(hasUpdate).toBe(expected);
        });
    });

    describe('wasFirstPolicyCreatedSinceTrialStart', () => {
        const trialStart = '2026-12-31 13:05:00';

        it.each([
            {description: 'the first workspace was created with the trial', firstPolicyCreatedDate: '2026-12-31 13:05:00', expected: true},
            {description: 'the server stamped the trial a second after the first workspace', firstPolicyCreatedDate: '2026-12-31 13:04:59', expected: true},
            {description: 'the first workspace was created 2 minutes before the trial', firstPolicyCreatedDate: '2026-12-31 13:03:00', expected: false},
            {
                description: 'the trial is set to start years after the first workspace',
                firstDayFreeTrial: '2030-01-01T00:00:00',
                firstPolicyCreatedDate: '2026-12-31 13:05:00',
                expected: false,
            },
            {description: 'the user has never created a workspace', firstPolicyCreatedDate: undefined, expected: false},
        ])('should return $expected when $description', ({firstDayFreeTrial = trialStart, firstPolicyCreatedDate, expected}) => {
            // Given the date of the user's first workspace, which the server keeps even when no workspace is left
            // When it is compared with the trial start
            const wasCreatedSinceTrialStart = wasFirstPolicyCreatedSinceTrialStart(firstDayFreeTrial, firstPolicyCreatedDate);

            // Then it counts only from the trial start, because an older first workspace says nothing about a trial that came later
            expect(wasCreatedSinceTrialStart).toBe(expected);
        });
    });

    describe('hasTrialStarted', () => {
        beforeEach(() => {
            jest.spyOn(Date, 'now').mockReturnValue(new Date('2026-12-31T13:00:00Z').getTime());
        });

        afterEach(() => {
            jest.mocked(Date.now).mockRestore();
        });

        it.each([
            {description: 'the device clock has reached the start', firstDayFreeTrial: '2026-12-31 13:00:00', hasServerReachedTrialStart: false, expected: true},
            {description: 'the device clock is behind but the server has reached the start', firstDayFreeTrial: '2027-01-02 13:00:00', hasServerReachedTrialStart: true, expected: true},
            {description: 'neither the device clock nor the server has reached the start', firstDayFreeTrial: '2026-12-31 13:05:00', hasServerReachedTrialStart: false, expected: false},
            {description: 'there is no trial', firstDayFreeTrial: undefined, hasServerReachedTrialStart: false, expected: false},
        ])('should return $expected when $description', ({firstDayFreeTrial, hasServerReachedTrialStart, expected}) => {
            // Given a device clock at 13:00, a trial start, and whether the server's times show that the start has passed
            // When the trial start is checked
            const hasStarted = hasTrialStarted(firstDayFreeTrial, hasServerReachedTrialStart);

            // Then either clock is enough, because a device clock that is behind must not hide a trial the server has started
            expect(hasStarted).toBe(expected);
        });
    });

    describe('isUserOnFreeTrial', () => {
        afterEach(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: null,
                [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: null,
            });
        });

        it('should return false if the Onyx keys are not set', () => {
            expect(isUserOnFreeTrial(undefined, undefined, false)).toBeFalsy();
        });

        it('should return false if the current date is before the free trial start date', () => {
            // Given a trial that is planned to start 2 days after the user's workspace was created
            const firstDayFreeTrial = formatDate(addDays(new Date(), 2), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const lastDayFreeTrial = formatDate(addDays(new Date(), 4), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);

            // When the trial is checked
            const isOnFreeTrial = isUserOnFreeTrial(firstDayFreeTrial, lastDayFreeTrial, false);

            // Then the user isn't on it, because it hasn't started yet
            expect(isOnFreeTrial).toBe(false);
        });

        it('should return false if the current date is after the free trial end date', async () => {
            const firstDayFreeTrial = formatDate(subDays(new Date(), 4), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            await Onyx.multiSet({
                [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: firstDayFreeTrial,
                [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: formatDate(subDays(new Date(), 2), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING),
            });

            expect(isUserOnFreeTrial(firstDayFreeTrial, undefined, false)).toBeFalsy();
        });

        it('should return true if the current date is on the same date of free trial start date', async () => {
            // Subtract 1 second so firstDayFreeTrial is always in the past relative to when isUserOnFreeTrial reads new Date() internally,
            // avoiding a race condition where both timestamps land at the exact same millisecond and isAfter() returns false.
            const firstDayFreeTrial = formatDate(subSeconds(new Date(), 1), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const lastDayFreeTrial = formatDate(addDays(new Date(), 3), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            await Onyx.multiSet({
                [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: firstDayFreeTrial,
                [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: lastDayFreeTrial,
            });

            expect(isUserOnFreeTrial(firstDayFreeTrial, lastDayFreeTrial, false)).toBeTruthy();
        });

        it('should return true if the current date is on the same date of free trial end date, but some minutes earlier', async () => {
            const firstDayFreeTrial = formatDate(subDays(new Date(), 2), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const lastDayFreeTrial = formatDate(addMinutes(new Date(), 30), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            await Onyx.multiSet({
                [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: firstDayFreeTrial,
                [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: lastDayFreeTrial,
            });

            expect(isUserOnFreeTrial(firstDayFreeTrial, lastDayFreeTrial, false)).toBeTruthy();
        });

        it('should return true if the current date is between the free trial start and end dates', async () => {
            const firstDayFreeTrial = formatDate(subDays(new Date(), 1), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const lastDayFreeTrial = formatDate(addDays(new Date(), 3), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            await Onyx.multiSet({
                [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: firstDayFreeTrial,
                [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: lastDayFreeTrial,
            });

            expect(isUserOnFreeTrial(firstDayFreeTrial, lastDayFreeTrial, false)).toBeTruthy();
        });
    });

    describe('hasUserFreeTrialEnded', () => {
        afterEach(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: null,
                [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: null,
            });
        });

        it('should return false if the Onyx key is not set', () => {
            expect(hasUserFreeTrialEnded(undefined)).toBeFalsy();
        });

        it('should return false if the current date is before the free trial end date', async () => {
            await Onyx.set(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL, formatDate(addDays(new Date(), 1), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING));
            expect(hasUserFreeTrialEnded(undefined)).toBeFalsy();
        });

        it('should return true if the current date is after the free trial end date', async () => {
            const lastDayFreeTrial = formatDate(subDays(new Date(), 2), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            await Onyx.set(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL, lastDayFreeTrial);
            expect(hasUserFreeTrialEnded(lastDayFreeTrial)).toBeTruthy();
        });
    });

    describe('doesUserHavePaymentCardAdded', () => {
        afterEach(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.NVP_BILLING_FUND_ID]: null,
            });
        });

        it('should return false if the Onyx key is not set', () => {
            expect(doesUserHavePaymentCardAdded(undefined)).toBeFalsy();
        });

        it('should return true if the Onyx key is set', async () => {
            await Onyx.set(ONYXKEYS.NVP_BILLING_FUND_ID, 8010);
            expect(doesUserHavePaymentCardAdded(8010)).toBeTruthy();
        });
    });

    describe('canCancelSubscription', () => {
        const activeTrial = {
            firstDay: formatDate(subDays(new Date(), 1), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING),
            lastDay: formatDate(addDays(new Date(), 5), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING),
        };
        const expiredTrial = {
            firstDay: formatDate(subDays(new Date(), 10), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING),
            lastDay: formatDate(subDays(new Date(), 3), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING),
        };
        const BILLING_FUND_ID = 8010;

        it('should return true for an active annual subscriber with a payment card', () => {
            expect(canCancelSubscription(CONST.SUBSCRIPTION.TYPE.ANNUAL, undefined, undefined, BILLING_FUND_ID, true)).toBeTruthy();
        });

        it('should return true for an annual subscriber who never had a trial', () => {
            expect(canCancelSubscription(CONST.SUBSCRIPTION.TYPE.ANNUAL, undefined, undefined, undefined, undefined)).toBeTruthy();
        });

        it('should return true for an expired trial user who added a payment card', () => {
            expect(canCancelSubscription(CONST.SUBSCRIPTION.TYPE.ANNUAL, expiredTrial.firstDay, expiredTrial.lastDay, BILLING_FUND_ID, false)).toBeTruthy();
        });

        it('should return true for an expired trial user who lost their card but has purchase history', () => {
            expect(canCancelSubscription(CONST.SUBSCRIPTION.TYPE.ANNUAL, expiredTrial.firstDay, expiredTrial.lastDay, undefined, true)).toBeTruthy();
        });

        it('should return false for a pay-per-use subscriber', () => {
            expect(canCancelSubscription(CONST.SUBSCRIPTION.TYPE.PAY_PER_USE, undefined, undefined, BILLING_FUND_ID, true)).toBeFalsy();
        });

        it('should return false when subscription type is undefined', () => {
            expect(canCancelSubscription(undefined, undefined, undefined, undefined, undefined)).toBeFalsy();
        });

        it('should return false for a user on an active free trial', () => {
            expect(canCancelSubscription(CONST.SUBSCRIPTION.TYPE.ANNUAL, activeTrial.firstDay, activeTrial.lastDay, undefined, undefined)).toBeFalsy();
        });

        it('should return false for an expired trial user without a payment card or purchases', () => {
            expect(canCancelSubscription(CONST.SUBSCRIPTION.TYPE.ANNUAL, expiredTrial.firstDay, expiredTrial.lastDay, undefined, false)).toBeFalsy();
        });

        it('should return false for an invoicing subscriber', () => {
            expect(canCancelSubscription(CONST.SUBSCRIPTION.TYPE.INVOICING, undefined, undefined, BILLING_FUND_ID, true)).toBeFalsy();
        });

        it('should return false for a pre-trial user whose trial has not started yet', () => {
            const preTrial = {
                firstDay: formatDate(addDays(new Date(), 2), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING),
                lastDay: formatDate(addDays(new Date(), 9), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING),
            };
            expect(canCancelSubscription(CONST.SUBSCRIPTION.TYPE.ANNUAL, preTrial.firstDay, preTrial.lastDay, undefined, undefined)).toBeFalsy();
        });
    });

    describe('shouldRestrictUserBillableActions', () => {
        afterEach(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: null,
                [ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END]: null,
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: null,
            });
        });

        it("should return false if the user isn't a workspace's owner or isn't a member of any past due billing workspace", () => {
            expect(shouldRestrictUserBillableActions(undefined, undefined, undefined, undefined, CONST.DEFAULT_NUMBER_ID)).toBeFalsy();
        });

        it('should return false if the user is a non-owner of a workspace that is not in the shared NVP collection', () => {
            const policyID = '1001';
            const ownerAccountID = 2001;
            const policy = {...createRandomPolicy(Number(policyID)), ownerAccountID: 2002}; // owner not in the shared NVP collection

            expect(
                shouldRestrictUserBillableActions(
                    policy,
                    undefined,
                    {
                        [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}${ownerAccountID}`]: {
                            ...billingGraceEndPeriod,
                            value: getUnixTime(subDays(new Date(), 3)), // past due
                        },
                    },
                    undefined,
                    CONST.DEFAULT_NUMBER_ID,
                ),
            ).toBeFalsy();
        });

        it("should return false if the user is a workspace's non-owner that is not past due billing", () => {
            const policyID = '1001';
            const ownerAccountID = 2001;
            const policy = {...createRandomPolicy(Number(policyID)), ownerAccountID}; // owner in the shared NVP collection

            expect(
                shouldRestrictUserBillableActions(
                    policy,
                    undefined,
                    {
                        [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}${ownerAccountID}` as const]: {
                            ...billingGraceEndPeriod,
                            value: getUnixTime(addDays(new Date(), 3)), // not past due
                        },
                    },
                    undefined,
                    CONST.DEFAULT_NUMBER_ID,
                ),
            ).toBeFalsy();
        });

        it("should return true if the user is a workspace's non-owner that is past due billing", () => {
            const policyID = '1001';
            const ownerAccountID = 2001;
            const policy = {...createRandomPolicy(Number(policyID)), ownerAccountID}; // owner in the shared NVP collection

            expect(
                shouldRestrictUserBillableActions(
                    policy,
                    undefined,
                    {
                        [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}${ownerAccountID}` as const]: {
                            ...billingGraceEndPeriod,
                            value: getUnixTime(subDays(new Date(), 3)), // past due
                        },
                    },
                    undefined,
                    CONST.DEFAULT_NUMBER_ID,
                ),
            ).toBeTruthy();
        });

        it("should return false if the user is the workspace's owner but is not past due billing", async () => {
            const accountID = 1;
            const policyID = '1001';
            const policy = {...createRandomPolicy(Number(policyID)), ownerAccountID: accountID};

            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: '', accountID},
            });

            expect(shouldRestrictUserBillableActions(policy, getUnixTime(addDays(new Date(), 3)), undefined, undefined, accountID)).toBeFalsy();
        });

        it("should return false if the user is the workspace's owner that is past due billing but isn't owning any amount", async () => {
            const accountID = 1;
            const policyID = '1001';
            const policy = {...createRandomPolicy(Number(policyID)), ownerAccountID: accountID};

            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: '', accountID},
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 0,
            });

            expect(shouldRestrictUserBillableActions(policy, getUnixTime(subDays(new Date(), 3)), undefined, 0, accountID)).toBeFalsy();
        });

        it("should return true if the user is the workspace's owner that is past due billing and is owning some amount", async () => {
            const accountID = 1;
            const policyID = '1001';
            const policy = {...createRandomPolicy(Number(policyID)), ownerAccountID: accountID};

            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: '', accountID},
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 8010,
            });

            expect(shouldRestrictUserBillableActions(policy, getUnixTime(subDays(new Date(), 3)), undefined, 8010, accountID)).toBeTruthy();
        });

        it("should return false if the user is past due billing but is not the workspace's owner", async () => {
            const accountID = 1;
            const policyID = '1001';
            const policy = {...createRandomPolicy(Number(policyID)), ownerAccountID: 2}; // not the user

            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: '', accountID},
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 8010,
            });

            expect(shouldRestrictUserBillableActions(policy, getUnixTime(subDays(new Date(), 3)), undefined, 8010, accountID)).toBeFalsy();
        });

        it('should restrict when ownerBillingGracePeriodEnd is passed directly as 3rd param and is past due', async () => {
            const accountID = 1;
            const policyID = '1001';
            const policy = {...createRandomPolicy(Number(policyID)), ownerAccountID: accountID};

            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: '', accountID},
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 8010,
            });

            expect(shouldRestrictUserBillableActions(policy, getUnixTime(subDays(new Date(), 3)), undefined, 8010, accountID)).toBeTruthy();
        });

        it("should return false if the user is past due billing but is not the workspace's owner (2nd check)", async () => {
            const accountID = 1;
            const policyID = '1001';
            const policy = {...createRandomPolicy(Number(policyID)), ownerAccountID: 2}; // not the user

            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: '', accountID},
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 8010,
            });

            expect(shouldRestrictUserBillableActions(policy, getUnixTime(subDays(new Date(), 3)), undefined, 8010, accountID)).toBeFalsy();
        });

        it('should restrict when ownerBillingGracePeriodEnd is passed directly as 4th param and is past due', async () => {
            const accountID = 1;
            const policyID = '1001';
            const policy = {...createRandomPolicy(Number(policyID)), ownerAccountID: accountID};

            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: '', accountID},
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 8010,
            });

            expect(shouldRestrictUserBillableActions(policy, getUnixTime(subDays(new Date(), 3)), undefined, 8010, accountID)).toBeTruthy();
        });

        it('should not restrict when ownerBillingGracePeriodEnd is passed directly as 4th param but is not past due', async () => {
            const accountID = 1;
            const policyID = '1001';
            const policy = {...createRandomPolicy(Number(policyID)), ownerAccountID: accountID};

            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: '', accountID},
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 8010,
            });

            expect(shouldRestrictUserBillableActions(policy, getUnixTime(addDays(new Date(), 3)), undefined, 8010, accountID)).toBeFalsy();
        });

        it('should not restrict when ownerBillingGracePeriodEnd is passed directly as 4th param but amount owed is 0', async () => {
            const accountID = 1;
            const policyID = '1001';
            const policy = {...createRandomPolicy(Number(policyID)), ownerAccountID: accountID};

            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: '', accountID},
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 0,
            });

            expect(shouldRestrictUserBillableActions(policy, getUnixTime(subDays(new Date(), 3)), undefined, 0, accountID)).toBeFalsy();
        });

        it('should restrict when amountOwed is passed directly and is greater than 0', async () => {
            const accountID = 1;
            const policyID = '1001';
            const policy = {...createRandomPolicy(Number(policyID)), ownerAccountID: accountID};

            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: '', accountID},
            });

            expect(shouldRestrictUserBillableActions(policy, getUnixTime(subDays(new Date(), 3)), undefined, 500, accountID)).toBeTruthy();
        });

        it('should not restrict when amountOwed is passed directly as 0', async () => {
            const accountID = 1;
            const policyID = '1001';
            const policy = {...createRandomPolicy(Number(policyID)), ownerAccountID: accountID};

            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: '', accountID},
            });

            expect(shouldRestrictUserBillableActions(policy, getUnixTime(subDays(new Date(), 3)), undefined, 0, accountID)).toBeFalsy();
        });

        it('should not restrict when amountOwed is passed directly as undefined', async () => {
            const accountID = 1;
            const policyID = '1001';
            const policy = {...createRandomPolicy(Number(policyID)), ownerAccountID: accountID};

            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: '', accountID},
            });

            expect(shouldRestrictUserBillableActions(policy, getUnixTime(subDays(new Date(), 3)), undefined, undefined, accountID)).toBeFalsy();
        });
    });

    describe('shouldRestrictUserBillableActions - policy parameter', () => {
        afterEach(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: null,
                [ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END]: null,
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: null,
                [ONYXKEYS.COLLECTION.POLICY]: null,
            });
        });

        it('should restrict when policy is passed directly and owner is past due', async () => {
            const accountID = 1;
            const policyID = '2001';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                ownerAccountID: accountID,
            };

            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: '', accountID},
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 8010,
            });

            expect(shouldRestrictUserBillableActions(policy, getUnixTime(subDays(new Date(), 3)), undefined, 8010, accountID)).toBeTruthy();
        });

        it('should not restrict when policy is passed directly but owner is not past due', async () => {
            const accountID = 1;
            const policyID = '2001';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                ownerAccountID: accountID,
            };

            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: '', accountID},
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 8010,
            });

            expect(shouldRestrictUserBillableActions(policy, getUnixTime(addDays(new Date(), 3)), undefined, 8010, accountID)).toBeFalsy();
        });

        it('should not restrict when policy is passed as undefined', () => {
            expect(shouldRestrictUserBillableActions(undefined, getUnixTime(subDays(new Date(), 3)), undefined, 500, CONST.DEFAULT_NUMBER_ID)).toBeFalsy();
        });

        it('should restrict for non-owner when policy is passed directly and billing grace period is overdue', async () => {
            const policyID = '2001';
            const ownerAccountID = 2001;
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                ownerAccountID,
            };

            expect(
                shouldRestrictUserBillableActions(
                    policy,
                    undefined,
                    {
                        [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}${ownerAccountID}` as const]: {
                            ...billingGraceEndPeriod,
                            value: getUnixTime(subDays(new Date(), 3)),
                        },
                    },
                    undefined,
                    CONST.DEFAULT_NUMBER_ID,
                ),
            ).toBeTruthy();
        });

        it('should not restrict for non-owner when policy is passed directly but billing grace period is not overdue', async () => {
            const policyID = '2001';
            const ownerAccountID = 2001;
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                ownerAccountID,
            };

            expect(
                shouldRestrictUserBillableActions(
                    policy,
                    undefined,
                    {
                        [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}${ownerAccountID}` as const]: {
                            ...billingGraceEndPeriod,
                            value: getUnixTime(addDays(new Date(), 3)),
                        },
                    },
                    undefined,
                    CONST.DEFAULT_NUMBER_ID,
                ),
            ).toBeFalsy();
        });

        it('should use passed policy and ignore Onyx-stored policies', async () => {
            const accountID = 1;
            const policyID = '2001';
            const differentOwnerPolicy = {
                ...createRandomPolicy(Number(policyID)),
                ownerAccountID: 9999,
            };

            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: '', accountID},
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 8010,
                [`${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const]: {
                    ...createRandomPolicy(Number(policyID)),
                    ownerAccountID: accountID,
                },
            });

            expect(shouldRestrictUserBillableActions(differentOwnerPolicy, getUnixTime(subDays(new Date(), 3)), undefined, 8010, accountID)).toBeFalsy();
        });
    });

    describe('getSubscriptionStatus', () => {
        afterEach(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: null,
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: null,
                [ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING]: null,
                [ONYXKEYS.NVP_PRIVATE_STRIPE_CUSTOMER_ID]: null,
                [ONYXKEYS.NVP_PRIVATE_BILLING_STATUS]: null,
                [ONYXKEYS.FUND_LIST]: null,
                [ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_SUCCESSFUL]: null,
                [ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_FAILED]: null,
            });
        });

        it('should return undefined by default', () => {
            const stripeCustomerIdForDefault: Partial<OnyxEntry<StripeCustomerID>> = {};
            // @ts-expect-error - This is a test case
            expect(getSubscriptionStatus(stripeCustomerIdForDefault, false, undefined, undefined, undefined, undefined, 0, undefined, undefined)).toBeUndefined();
        });

        it('should return POLICY_OWNER_WITH_AMOUNT_OWED status', async () => {
            await Onyx.multiSet({
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: AMOUNT_OWED,
            });

            expect(getSubscriptionStatus(stripeCustomerId, false, undefined, undefined, undefined, undefined, AMOUNT_OWED, GRACE_PERIOD_DATE, undefined)).toEqual({
                status: PAYMENT_STATUS.POLICY_OWNER_WITH_AMOUNT_OWED,
                isError: true,
            });
        });

        it('should return POLICY_OWNER_WITH_AMOUNT_OWED_OVERDUE status', async () => {
            await Onyx.multiSet({
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: AMOUNT_OWED,
            });

            expect(getSubscriptionStatus(stripeCustomerId, false, undefined, undefined, undefined, undefined, AMOUNT_OWED, GRACE_PERIOD_DATE_OVERDUE, undefined)).toEqual({
                status: PAYMENT_STATUS.POLICY_OWNER_WITH_AMOUNT_OWED_OVERDUE,
                isError: true,
            });
        });

        it('should return OWNER_OF_POLICY_UNDER_INVOICING_OVERDUE status', async () => {
            await Onyx.multiSet({
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 0,
            });

            expect(getSubscriptionStatus(stripeCustomerId, false, undefined, undefined, undefined, undefined, 0, GRACE_PERIOD_DATE_OVERDUE, undefined)).toEqual({
                status: PAYMENT_STATUS.OWNER_OF_POLICY_UNDER_INVOICING_OVERDUE,
                isError: true,
            });
        });

        it('should return OWNER_OF_POLICY_UNDER_INVOICING status', async () => {
            await Onyx.multiSet({
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 0,
            });

            expect(getSubscriptionStatus(stripeCustomerId, false, undefined, undefined, undefined, undefined, 0, GRACE_PERIOD_DATE, undefined)).toEqual({
                status: PAYMENT_STATUS.OWNER_OF_POLICY_UNDER_INVOICING,
                isError: true,
            });
        });

        it('should return OWNER_OF_POLICY_WITH_OVERDUE_TRAVEL_INVOICE status while still inside the travel grace period', () => {
            expect(getSubscriptionStatus(stripeCustomerId, false, undefined, undefined, undefined, undefined, 0, undefined, GRACE_PERIOD_DATE)).toEqual({
                status: PAYMENT_STATUS.OWNER_OF_POLICY_WITH_OVERDUE_TRAVEL_INVOICE,
                isError: true,
            });
        });

        it('should return OWNER_OF_POLICY_WITH_OVERDUE_TRAVEL_INVOICE_LOCKED status once the travel grace period has passed', () => {
            expect(getSubscriptionStatus(stripeCustomerId, false, undefined, undefined, undefined, undefined, 0, undefined, GRACE_PERIOD_DATE_OVERDUE)).toEqual({
                status: PAYMENT_STATUS.OWNER_OF_POLICY_WITH_OVERDUE_TRAVEL_INVOICE_LOCKED,
                isError: true,
            });
        });

        it('should rank an overdue travel invoice above the subscription grace period status', () => {
            expect(getSubscriptionStatus(stripeCustomerId, false, undefined, undefined, undefined, undefined, AMOUNT_OWED, GRACE_PERIOD_DATE, GRACE_PERIOD_DATE)).toEqual({
                status: PAYMENT_STATUS.OWNER_OF_POLICY_WITH_OVERDUE_TRAVEL_INVOICE,
                isError: true,
            });
        });

        it('should return BILLING_DISPUTE_PENDING status', async () => {
            await Onyx.multiSet({
                [ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING]: 1,
            });

            expect(getSubscriptionStatus(stripeCustomerId, false, 1, undefined, undefined, undefined, 0, undefined, undefined)).toEqual({
                status: PAYMENT_STATUS.BILLING_DISPUTE_PENDING,
                isError: true,
            });
        });

        it('should return CARD_AUTHENTICATION_REQUIRED status', async () => {
            await Onyx.multiSet({
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 0,
                [ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING]: 0,
                [ONYXKEYS.NVP_PRIVATE_STRIPE_CUSTOMER_ID]: STRIPE_CUSTOMER_ID,
            });

            expect(getSubscriptionStatus(stripeCustomerId, false, 0, undefined, undefined, undefined, 0, undefined, undefined)).toEqual({
                status: PAYMENT_STATUS.CARD_AUTHENTICATION_REQUIRED,
                isError: true,
            });
        });

        it('should return INSUFFICIENT_FUNDS status', async () => {
            await Onyx.multiSet({
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: AMOUNT_OWED,
                [ONYXKEYS.NVP_PRIVATE_STRIPE_CUSTOMER_ID]: {},
                [ONYXKEYS.NVP_PRIVATE_BILLING_STATUS]: BILLING_STATUS_INSUFFICIENT_FUNDS,
            });

            expect(getSubscriptionStatus(stripeCustomerId, false, undefined, undefined, undefined, BILLING_STATUS_INSUFFICIENT_FUNDS, AMOUNT_OWED, undefined, undefined)).toEqual({
                status: PAYMENT_STATUS.INSUFFICIENT_FUNDS,
                isError: true,
            });
        });

        it('should return CARD_EXPIRED status', async () => {
            await Onyx.multiSet({
                [ONYXKEYS.NVP_PRIVATE_BILLING_STATUS]: BILLING_STATUS_EXPIRED_CARD,
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: AMOUNT_OWED,
            });

            const stripeCustomerIdForCardExpired: Partial<OnyxEntry<StripeCustomerID>> = {
                paymentMethodID: '1',
                intentsID: '2',
                currency: 'USD',
            };

            // @ts-expect-error - This is a test case
            expect(getSubscriptionStatus(stripeCustomerIdForCardExpired, false, undefined, undefined, undefined, BILLING_STATUS_EXPIRED_CARD, AMOUNT_OWED, undefined, undefined)).toEqual({
                status: PAYMENT_STATUS.CARD_EXPIRED,
                isError: true,
            });
        });

        it('should return CARD_EXPIRE_SOON status', async () => {
            await Onyx.multiSet({
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 0,
                [ONYXKEYS.NVP_PRIVATE_BILLING_STATUS]: {},
                [ONYXKEYS.FUND_LIST]: FUND_LIST,
            });

            const stripeCustomerIdForCardExpireSoon: Partial<OnyxEntry<StripeCustomerID>> = {
                paymentMethodID: '1',
                intentsID: '2',
                currency: 'USD',
            };

            // @ts-expect-error - This is a test case
            expect(getSubscriptionStatus(stripeCustomerIdForCardExpireSoon, false, undefined, undefined, FUND_LIST, {}, 0, undefined, undefined)).toEqual({
                status: PAYMENT_STATUS.CARD_EXPIRE_SOON,
            });
        });

        it('should return CARD_EXPIRE_SOON only when the billing card expires in the current month', () => {
            const getCardStatus = (cardMonth: number, cardYear: number) => {
                const fundList: FundList = {
                    defaultCard: {
                        isDefault: true,
                        accountData: {
                            cardYear,
                            cardMonth,
                            additionalData: {
                                isBillingCard: true,
                            },
                        },
                    },
                };

                return getSubscriptionStatus(undefined, false, undefined, undefined, fundList, undefined, 0, undefined, undefined);
            };

            jest.useFakeTimers();
            try {
                // Given December 2026, only 12/26 expires at the end of the month; 11/26 already expired and 01/27 is next year
                jest.setSystemTime(new Date(2026, 11, 15));
                expect(getCardStatus(11, 2026)).toBeUndefined();
                expect(getCardStatus(12, 2026)).toEqual({status: PAYMENT_STATUS.CARD_EXPIRE_SOON});
                expect(getCardStatus(1, 2027)).toBeUndefined();

                // Given January 2027, 12/26 already expired across the year boundary
                jest.setSystemTime(new Date(2027, 0, 15));
                expect(getCardStatus(12, 2026)).toBeUndefined();
                expect(getCardStatus(1, 2027)).toEqual({status: PAYMENT_STATUS.CARD_EXPIRE_SOON});
                expect(getCardStatus(2, 2027)).toBeUndefined();

                // Given June 2027, 05/27 already expired and 07/27 is next month
                jest.setSystemTime(new Date(2027, 5, 15));
                expect(getCardStatus(5, 2027)).toBeUndefined();
                expect(getCardStatus(6, 2027)).toEqual({status: PAYMENT_STATUS.CARD_EXPIRE_SOON});
                expect(getCardStatus(7, 2027)).toBeUndefined();
            } finally {
                jest.useRealTimers();
            }
        });

        it('should return RETRY_BILLING_SUCCESS status', async () => {
            await Onyx.multiSet({
                [ONYXKEYS.FUND_LIST]: {},
                [ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_SUCCESSFUL]: true,
            });

            const stripeCustomerIdForRetryBillingSuccess: Partial<OnyxEntry<StripeCustomerID>> = {
                paymentMethodID: '1',
                intentsID: '2',
                currency: 'USD',
            };
            // @ts-expect-error - This is a test case
            expect(getSubscriptionStatus(stripeCustomerIdForRetryBillingSuccess, true, undefined, undefined, {}, undefined, 0, undefined, undefined)).toEqual({
                status: PAYMENT_STATUS.RETRY_BILLING_SUCCESS,
                isError: false,
            });
        });

        it('should return RETRY_BILLING_ERROR status', async () => {
            await Onyx.multiSet({
                [ONYXKEYS.FUND_LIST]: {},
                [ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_SUCCESSFUL]: false,
                [ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_FAILED]: true,
            });

            const stripeCustomerIdForRetryBillingError: Partial<OnyxEntry<StripeCustomerID>> = {
                paymentMethodID: '1',
                intentsID: '2',
                currency: 'USD',
            };
            // @ts-expect-error - This is a test case
            expect(getSubscriptionStatus(stripeCustomerIdForRetryBillingError, false, undefined, true, {}, undefined, 0, undefined, undefined)).toEqual({
                status: PAYMENT_STATUS.RETRY_BILLING_ERROR,
                isError: true,
            });
        });
    });

    describe('hasCardAuthenticatedError', () => {
        it('should return true when status is authentication_required and amountOwed is 0', () => {
            expect(hasCardAuthenticatedError(stripeCustomerId, 0)).toBeTruthy();
        });

        it('should return false when status is authentication_required but amountOwed is not 0', () => {
            expect(hasCardAuthenticatedError(stripeCustomerId, AMOUNT_OWED)).toBeFalsy();
        });

        it('should return false when status is not authentication_required', () => {
            const stripeCustomerIdWithDifferentStatus: StripeCustomerID = {
                paymentMethodID: '1',
                intentsID: '2',
                currency: 'USD',
                status: 'succeeded',
            };
            expect(hasCardAuthenticatedError(stripeCustomerIdWithDifferentStatus, 0)).toBeFalsy();
        });

        it('should return false when stripeCustomerId is undefined', () => {
            expect(hasCardAuthenticatedError(undefined, 0)).toBeFalsy();
        });
    });

    describe('hasSubscriptionRedDotError', () => {
        afterEach(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: null,
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: null,
            });
        });

        it('should return true when there is a subscription status with isError true', async () => {
            await Onyx.multiSet({
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: AMOUNT_OWED,
            });

            expect(hasSubscriptionRedDotError(stripeCustomerId, false, undefined, undefined, undefined, undefined, AMOUNT_OWED, GRACE_PERIOD_DATE, undefined)).toBeTruthy();
        });

        it('should return false when there is no subscription status error', () => {
            const stripeCustomerIdWithNoError: StripeCustomerID = {
                paymentMethodID: '1',
                intentsID: '2',
                currency: 'USD',
                status: 'succeeded',
            };
            expect(hasSubscriptionRedDotError(stripeCustomerIdWithNoError, false, undefined, undefined, undefined, undefined, 0, undefined, undefined)).toBeFalsy();
        });
    });

    describe('hasSubscriptionGreenDotInfo', () => {
        afterEach(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_SUCCESSFUL]: null,
                [ONYXKEYS.FUND_LIST]: null,
            });
        });

        it('should return true when there is a subscription status with isError false', async () => {
            await Onyx.multiSet({
                [ONYXKEYS.FUND_LIST]: {},
                [ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_SUCCESSFUL]: true,
            });

            const stripeCustomerIdForRetryBillingSuccess: Partial<OnyxEntry<StripeCustomerID>> = {
                paymentMethodID: '1',
                intentsID: '2',
                currency: 'USD',
            };
            // @ts-expect-error - This is a test case
            expect(hasSubscriptionGreenDotInfo(stripeCustomerIdForRetryBillingSuccess, true, undefined, undefined, {}, undefined, 0, undefined, undefined)).toBeTruthy();
        });

        it('should return false when there is no subscription status or isError is true', () => {
            expect(hasSubscriptionGreenDotInfo(stripeCustomerId, false, undefined, undefined, undefined, undefined, 0, undefined, undefined)).toBeFalsy();
        });
    });

    describe('getSubscriptionStatus - pure function behavior', () => {
        beforeEach(async () => {
            // Clear all Onyx state to ensure we're testing pure function behavior
            await Onyx.clear();
        });

        it('should return POLICY_OWNER_WITH_AMOUNT_OWED status when ownerBillingGracePeriodEnd is passed as parameter', async () => {
            // Set only amount owed via Onyx, but pass grace period as parameter
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, AMOUNT_OWED);

            // Pass ownerBillingGracePeriodEnd as parameter instead of Onyx
            expect(getSubscriptionStatus(stripeCustomerId, false, undefined, undefined, undefined, undefined, AMOUNT_OWED, GRACE_PERIOD_DATE, undefined)).toEqual({
                status: PAYMENT_STATUS.POLICY_OWNER_WITH_AMOUNT_OWED,
                isError: true,
            });
        });

        it('should return POLICY_OWNER_WITH_AMOUNT_OWED_OVERDUE status when overdue grace period is passed as parameter', async () => {
            // Set only amount owed via Onyx, but pass grace period as parameter
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, AMOUNT_OWED);

            // Pass overdue ownerBillingGracePeriodEnd as parameter
            expect(getSubscriptionStatus(stripeCustomerId, false, undefined, undefined, undefined, undefined, AMOUNT_OWED, GRACE_PERIOD_DATE_OVERDUE, undefined)).toEqual({
                status: PAYMENT_STATUS.POLICY_OWNER_WITH_AMOUNT_OWED_OVERDUE,
                isError: true,
            });
        });

        it('should return OWNER_OF_POLICY_UNDER_INVOICING status when grace period is passed as parameter without amount owed', async () => {
            // No amount owed set
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, 0);

            // Pass ownerBillingGracePeriodEnd as parameter
            expect(getSubscriptionStatus(stripeCustomerId, false, undefined, undefined, undefined, undefined, 0, GRACE_PERIOD_DATE, undefined)).toEqual({
                status: PAYMENT_STATUS.OWNER_OF_POLICY_UNDER_INVOICING,
                isError: true,
            });
        });

        it('should return undefined when no grace period is passed and none is set in Onyx', () => {
            // No Onyx value set, no parameter passed
            const stripeCustomerIdForDefault: Partial<OnyxEntry<StripeCustomerID>> = {};
            // @ts-expect-error - This is a test case
            expect(getSubscriptionStatus(stripeCustomerIdForDefault, false, undefined, undefined, undefined, undefined, 0, undefined, undefined)).toBeUndefined();
        });
    });

    describe('hasSubscriptionRedDotError - pure function behavior', () => {
        beforeEach(async () => {
            // Clear all Onyx state to ensure we're testing pure function behavior
            await Onyx.clear();
        });

        it('should return true when ownerBillingGracePeriodEnd is passed as parameter with amount owed', async () => {
            // Set only amount owed via Onyx, pass grace period as parameter
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, AMOUNT_OWED);

            // Pass ownerBillingGracePeriodEnd as parameter - should return true (isError)
            expect(hasSubscriptionRedDotError(stripeCustomerId, false, undefined, undefined, undefined, undefined, AMOUNT_OWED, GRACE_PERIOD_DATE, undefined)).toBe(true);
        });

        it('should return true when overdue grace period is passed as parameter with amount owed', async () => {
            // Set only amount owed via Onyx, pass grace period as parameter
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, AMOUNT_OWED);

            // Pass overdue ownerBillingGracePeriodEnd as parameter - should return true (isError)
            expect(hasSubscriptionRedDotError(stripeCustomerId, false, undefined, undefined, undefined, undefined, AMOUNT_OWED, GRACE_PERIOD_DATE_OVERDUE, undefined)).toBe(true);
        });

        it('should return true when grace period is passed as parameter without amount owed (under invoicing)', async () => {
            // No amount owed
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, 0);

            // Pass ownerBillingGracePeriodEnd as parameter - should return true (isError for under invoicing)
            expect(hasSubscriptionRedDotError(stripeCustomerId, false, undefined, undefined, undefined, undefined, 0, GRACE_PERIOD_DATE, undefined)).toBe(true);
        });

        it('should return false when no grace period is passed and none is set in Onyx', () => {
            // No Onyx value set, no parameter passed
            const stripeCustomerIdForDefault: Partial<OnyxEntry<StripeCustomerID>> = {};
            // @ts-expect-error - This is a test case
            expect(hasSubscriptionRedDotError(stripeCustomerIdForDefault, false, undefined, undefined, undefined, undefined, 0, undefined, undefined)).toBe(false);
        });

        it('should return true when billing dispute is pending regardless of grace period', async () => {
            // Billing dispute pending should return error
            expect(hasSubscriptionRedDotError(stripeCustomerId, false, 1, undefined, undefined, undefined, 0, undefined, undefined)).toBe(true);
        });
    });

    describe('hasSubscriptionGreenDotInfo - pure function behavior', () => {
        beforeEach(async () => {
            // Clear all Onyx state to ensure we're testing pure function behavior
            await Onyx.clear();
        });

        it('should return false when ownerBillingGracePeriodEnd is passed as parameter with amount owed (error state)', async () => {
            // Set amount owed via Onyx, pass grace period as parameter
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, AMOUNT_OWED);

            // Pass ownerBillingGracePeriodEnd as parameter - should return false (isError=true means not green dot)
            expect(hasSubscriptionGreenDotInfo(stripeCustomerId, false, undefined, undefined, undefined, undefined, AMOUNT_OWED, GRACE_PERIOD_DATE, undefined)).toBe(false);
        });

        it('should return false when no subscription status is returned', () => {
            // No Onyx value set, no parameter passed - undefined status means not green dot
            const stripeCustomerIdForDefault: Partial<OnyxEntry<StripeCustomerID>> = {};
            // @ts-expect-error - This is a test case
            expect(hasSubscriptionGreenDotInfo(stripeCustomerIdForDefault, false, undefined, undefined, undefined, undefined, 0, undefined, undefined)).toBe(false);
        });

        it('should return true when retry billing is successful (non-error state)', async () => {
            // Retry billing success should return green dot (isError=false)
            await Onyx.multiSet({
                [ONYXKEYS.FUND_LIST]: {},
            });

            const stripeCustomerIdForSuccess: Partial<OnyxEntry<StripeCustomerID>> = {
                paymentMethodID: '1',
                intentsID: '2',
                currency: 'USD',
            };
            // @ts-expect-error - This is a test case
            expect(hasSubscriptionGreenDotInfo(stripeCustomerIdForSuccess, true, undefined, undefined, {}, undefined, 0, undefined, undefined)).toBe(true);
        });

        it('should return false when billing dispute is pending (error state)', async () => {
            // Billing dispute pending should return error, not green dot
            expect(hasSubscriptionGreenDotInfo(stripeCustomerId, false, 1, undefined, undefined, undefined, 0, undefined, undefined)).toBe(false);
        });
    });

    describe('hasGracePeriodOverdue - pure function behavior', () => {
        beforeEach(async () => {
            // Clear all Onyx state to ensure we're testing pure function behavior
            await Onyx.clear();
        });

        it('should return true when overdue grace period is passed as parameter', () => {
            // Pass overdue grace period as parameter - should return true (past due)
            expect(hasGracePeriodOverdue(GRACE_PERIOD_DATE_OVERDUE)).toBe(true);
        });

        it('should return false when future grace period is passed as parameter', () => {
            // Pass future grace period as parameter - should return false (not yet past due)
            expect(hasGracePeriodOverdue(GRACE_PERIOD_DATE)).toBe(false);
        });

        it('should return false when no grace period is passed and none is set in Onyx', () => {
            // No Onyx value set, no parameter passed
            expect(hasGracePeriodOverdue(undefined)).toBe(false);
        });

        it('should treat the grace period as unix seconds rather than milliseconds', () => {
            // Read as milliseconds this lands in 1970 and every future grace period looks overdue
            expect(hasGracePeriodOverdue(getUnixTime(addDays(new Date(), 30)))).toBe(false);
        });
    });

    describe('shouldShowDiscountBanner', () => {
        const ownerAccountID = 234;
        afterEach(async () => {
            await Onyx.clear();
        });

        it('should return false if the user is not on a free trial', async () => {
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: ownerAccountID},
                [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: null,
                [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: null,
            });
            expect(shouldShowDiscountBanner(true, true, 'corporate', undefined, undefined, undefined, false)).toBeFalsy();
        });

        it(`should return false if user has already added a payment method`, async () => {
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: ownerAccountID},
                [ONYXKEYS.NVP_BILLING_FUND_ID]: 8010,
            });
            expect(shouldShowDiscountBanner(true, true, 'corporate', undefined, undefined, 8010, false)).toBeFalsy();
        });

        it('should return false if the user is on Team plan', async () => {
            const firstDayFreeTrial = formatDate(subDays(new Date(), 1), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: ownerAccountID},
                [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: firstDayFreeTrial,
                [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: formatDate(addDays(new Date(), 10), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING),
            });
            expect(shouldShowDiscountBanner(true, true, 'team', firstDayFreeTrial, undefined, undefined, false)).toBeFalsy();
        });

        it('should return true if the date is before the free trial end date or within the 8 days from the trial start date', async () => {
            const firstDayFreeTrial = formatDate(subDays(new Date(), 1), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const lastDayFreeTrial = formatDate(addDays(new Date(), 10), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: ownerAccountID},
                [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: firstDayFreeTrial,
                [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: lastDayFreeTrial,
            });
            expect(shouldShowDiscountBanner(true, true, 'corporate', firstDayFreeTrial, lastDayFreeTrial, undefined, false)).toBeTruthy();
        });

        it("should return false if user's trial is during the discount period but has no workspaces", async () => {
            const firstDayFreeTrial = formatDate(subDays(new Date(), 1), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: ownerAccountID},
                [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: firstDayFreeTrial,
                [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: formatDate(addDays(new Date(), 10), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING),
            });
            expect(shouldShowDiscountBanner(false, true, 'corporate', firstDayFreeTrial, undefined, undefined, false)).toBeFalsy();
        });

        it.each([
            {plan: CONST.POLICY.TYPE.CORPORATE, hasTeam2025Pricing: true, expected: true},
            {plan: CONST.POLICY.TYPE.CORPORATE, hasTeam2025Pricing: false, expected: true},
            {plan: CONST.POLICY.TYPE.TEAM, hasTeam2025Pricing: true, expected: false},
            {plan: CONST.POLICY.TYPE.TEAM, hasTeam2025Pricing: false, expected: true},
            {plan: null, hasTeam2025Pricing: true, expected: true},
        ])('should return $expected for plan $plan when hasTeam2025Pricing is $hasTeam2025Pricing', ({plan, hasTeam2025Pricing, expected}) => {
            // Given a user who owns a paid workspace and is within the early discount window of the free trial
            const firstDayFreeTrial = formatDate(subDays(new Date(), 1), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const lastDayFreeTrial = formatDate(addDays(new Date(), 10), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);

            // When the banner check runs with the plan type and the owned paid workspace flag the callers pass in
            const result = shouldShowDiscountBanner(true, hasTeam2025Pricing, plan, firstDayFreeTrial, lastDayFreeTrial, undefined, false);

            // Then only a Team plan on the 2025 pricing hides the banner, because that plan has no early discount
            expect(result).toBe(expected);
        });

        it('should return true when the trial has just started and the device clock is behind', () => {
            // Given a workspace the server created together with its trial, seen from a device clock that is 2 days behind
            const firstDayFreeTrial = formatDate(addDays(new Date(), 2), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const lastDayFreeTrial = formatDate(addDays(new Date(), 32), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);

            // When the banner check runs, knowing that the server has reached the trial start
            const result = shouldShowDiscountBanner(true, true, CONST.POLICY.TYPE.CORPORATE, firstDayFreeTrial, lastDayFreeTrial, undefined, true);

            // Then the discount is offered, because the trial has started whatever the device clock says
            expect(result).toBe(true);
        });
    });

    describe('shouldUseSimplifiedCollectSubscriptionUI', () => {
        it('returns true for Team workspaces with Team 2025 pricing', () => {
            expect(shouldUseSimplifiedCollectSubscriptionUI(CONST.POLICY.TYPE.TEAM, true)).toBeTruthy();
        });

        it('returns false for Team workspaces without Team 2025 pricing', () => {
            expect(shouldUseSimplifiedCollectSubscriptionUI(CONST.POLICY.TYPE.TEAM, false)).toBeFalsy();
        });

        it('returns false for Corporate workspaces without Team 2025 pricing', () => {
            expect(shouldUseSimplifiedCollectSubscriptionUI(CONST.POLICY.TYPE.CORPORATE, false)).toBeFalsy();
        });

        it('returns false for Corporate workspaces with Team 2025 pricing', () => {
            expect(shouldUseSimplifiedCollectSubscriptionUI(CONST.POLICY.TYPE.CORPORATE, true)).toBeFalsy();
        });
    });

    describe('getEarlyDiscountInfo', () => {
        const TEST_DATE = new Date();

        beforeEach(() => {
            jest.spyOn(Date, 'now').mockImplementation(() => TEST_DATE.getTime());
        });

        afterEach(async () => {
            jest.spyOn(Date, 'now').mockRestore();
            await Onyx.clear();
        });
        it('should return the discount info if the user is on a free trial and trial was started less than 24 hours before', async () => {
            const firstDayFreeTrial = formatDate(addMinutes(subDays(new Date(TEST_DATE), 1), 12), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            await Onyx.multiSet({
                [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: firstDayFreeTrial,
                [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: formatDate(addDays(new Date(TEST_DATE), 10), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING),
            });

            expect(getEarlyDiscountInfo(firstDayFreeTrial)).toEqual({
                discountType: 50,
                days: 0,
                hours: 0,
                minutes: 12,
                seconds: 0,
            });
        });

        it('should return the discount info if the user is on a free trial and trial was started more than 24 hours before', async () => {
            const firstDayFreeTrial = formatDate(subDays(new Date(TEST_DATE), 2), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            await Onyx.multiSet({
                [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: firstDayFreeTrial,
                [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: formatDate(addDays(new Date(TEST_DATE), 10), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING),
            });

            expect(getEarlyDiscountInfo(firstDayFreeTrial)).toEqual({
                discountType: 25,
                days: 6,
                hours: 0,
                minutes: 0,
                seconds: 0,
            });
        });

        it('should start the countdown just under 24 hours when the device clock is behind the trial start', () => {
            // Given a trial the server has just started, seen from a device clock that is a minute behind
            const firstDayFreeTrial = formatDate(addMinutes(TEST_DATE, 1), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);

            // When the discount is calculated
            const discountInfo = getEarlyDiscountInfo(firstDayFreeTrial);

            // Then it stays under a full day, because Home leaves out the days and would show 0 hours left
            expect(discountInfo).toEqual({discountType: 50, days: 0, hours: 23, minutes: 59, seconds: 59});
        });

        it('should return null if the user is not on a free trial', async () => {
            await Onyx.multiSet({
                [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: null,
                [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: null,
            });

            expect(getEarlyDiscountInfo(undefined)).toBeNull();
        });
    });
    describe('shouldShowPreTrialBillingBanner', () => {
        it('should return true if the user is NOT on a free trial and trial has not ended', async () => {
            const firstDayFreeTrial = formatDate(addDays(new Date(), 5), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            // Free trial starts in the future → user is not currently on trial
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: firstDayFreeTrial,
                    [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: formatDate(addDays(new Date(), 10), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING),
                });
            });

            await waitForBatchedUpdatesWithAct();

            const introSelected: OnyxEntry<IntroSelected> = {
                choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
            };

            expect(shouldShowPreTrialBillingBanner(introSelected, firstDayFreeTrial, undefined, false)).toBeTruthy();
        });

        it('should return false if the free trial has ended', async () => {
            const firstDayFreeTrial = formatDate(subDays(new Date(), 20), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const lastDayFreeTrial = formatDate(subDays(new Date(), 5), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            await Onyx.multiSet({
                [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: firstDayFreeTrial,
                [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: lastDayFreeTrial,
            });

            const introSelected: OnyxEntry<IntroSelected> = {
                choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
            };

            expect(shouldShowPreTrialBillingBanner(introSelected, firstDayFreeTrial, lastDayFreeTrial, false)).toBeFalsy();
        });
    });

    describe('getFreeTrialText', () => {
        const translateImplementation: LocalizedTranslate = (key, ...parameters) => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const remainingDays = (parameters.at(0) as {count?: number} | undefined)?.count;
            if (key === 'subscription.billingBanner.trialStarted.badgeTitle' && typeof remainingDays === 'number') {
                return `trialStarted:${remainingDays}`;
            }
            if (key === 'subscription.billingBanner.preTrial.title') {
                return 'preTrial';
            }
            return key;
        };
        const translateMock = jest.fn();
        const translate: LocalizedTranslate = (key, ...parameters) => {
            translateMock(key, ...parameters);
            return translateImplementation(key, ...parameters);
        };

        beforeEach(() => {
            jest.clearAllMocks();
        });

        it('returns undefined when the user has no owned paid workspace', () => {
            expect(getFreeTrialText(false, translate, undefined, undefined, undefined, undefined, false)).toBeUndefined();
            expect(translateMock).not.toHaveBeenCalled();
        });

        it('returns pre-trial billing copy when the trial has not started and has not ended', () => {
            const firstDayFreeTrial = formatDate(addDays(new Date(), 5), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const lastDayFreeTrial = formatDate(addDays(new Date(), 15), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const introSelected: OnyxEntry<IntroSelected> = {
                choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
            };

            expect(getFreeTrialText(true, translate, introSelected, firstDayFreeTrial, lastDayFreeTrial, undefined, false)).toBe('preTrial');
            expect(translateMock).toHaveBeenCalledWith('subscription.billingBanner.preTrial.title');
        });

        it('returns trial-started copy with remaining days when the user is currently on a free trial', () => {
            const firstDayFreeTrial = formatDate(subDays(new Date(), 1), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const lastDayFreeTrial = formatDate(addDays(new Date(), 5), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const introSelected: OnyxEntry<IntroSelected> = {
                choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
            };

            const expectedRemainingDays = calculateRemainingFreeTrialDays(firstDayFreeTrial, lastDayFreeTrial);
            const result = getFreeTrialText(true, translate, introSelected, firstDayFreeTrial, lastDayFreeTrial, undefined, false);

            expect(translateMock).toHaveBeenCalledWith('subscription.billingBanner.trialStarted.badgeTitle', {count: expectedRemainingDays});
            expect(result).toBe(`trialStarted:${expectedRemainingDays}`);
        });

        it('returns trial-started copy when the trial has just started and the device clock is behind', () => {
            // Given a workspace the server created together with its 30-day trial, seen from a device clock that is 2 days behind
            const now = new Date();
            const firstDayFreeTrial = formatDate(addDays(now, 2), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const lastDayFreeTrial = formatDate(addDays(now, 32), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const introSelected: OnyxEntry<IntroSelected> = {
                choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
            };

            // When the badge text is computed, knowing that the server has reached the trial start
            const result = getFreeTrialText(true, translate, introSelected, firstDayFreeTrial, lastDayFreeTrial, undefined, true);

            // Then it shows the days left, because offering to start a trial that is already running would be wrong
            expect(result).toBe('trialStarted:30');
        });

        it('returns undefined when the free trial has ended', () => {
            const firstDayFreeTrial = formatDate(subDays(new Date(), 20), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const lastDayFreeTrial = formatDate(subDays(new Date(), 2), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);

            expect(getFreeTrialText(true, translate, undefined, firstDayFreeTrial, lastDayFreeTrial, undefined, false)).toBeUndefined();
            expect(translateMock).not.toHaveBeenCalled();
        });

        it('returns undefined when the annual subscription is expiring soon, even during a free trial', () => {
            // Given an owner on a free trial whose annual subscription ends within a month with auto-renew off
            const firstDayFreeTrial = formatDate(subDays(new Date(), 1), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const lastDayFreeTrial = formatDate(addDays(new Date(), 30), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
            const introSelected: OnyxEntry<IntroSelected> = {
                choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
            };
            const privateSubscription: OnyxEntry<PrivateSubscription> = {
                addNewUsersAutomatically: false,
                autoRenew: false,
                autoRenewLastChangedDate: '',
                endDate: formatDate(addDays(new Date(), 10), CONST.DATE.FNS_FORMAT_STRING),
                startDate: formatDate(subDays(new Date(), 355), CONST.DATE.FNS_FORMAT_STRING),
                type: CONST.SUBSCRIPTION.TYPE.ANNUAL,
            };

            // When the badge text is computed
            const result = getFreeTrialText(true, translate, introSelected, firstDayFreeTrial, lastDayFreeTrial, privateSubscription, false);

            // Then no trial badge is shown, so it matches the expiring-soon banner on the Subscription page
            expect(result).toBeUndefined();
            expect(translateMock).not.toHaveBeenCalled();
        });
    });

    // Helper to format a Date as UTC string in the format the functions expect (yyyy-MM-dd HH:mm:ss)
    function formatUTC(date: Date): string {
        return date
            .toISOString()
            .replace('T', ' ')
            .replace(/\.\d+Z$/, '');
    }

    describe('calculateTrialDayNumber', () => {
        it('should return 0 when firstDayFreeTrial is undefined', () => {
            expect(calculateTrialDayNumber(undefined)).toBe(0);
        });

        it('should return 0 when firstDayFreeTrial is in the future', () => {
            const futureDate = formatUTC(addDays(new Date(), 2));
            expect(calculateTrialDayNumber(futureDate)).toBe(0);
        });

        it('should return 1 on the first day of the trial', () => {
            const today = formatUTC(new Date());
            expect(calculateTrialDayNumber(today)).toBe(1);
        });

        it('should return the correct day number during the trial', () => {
            const fiveDaysAgo = formatUTC(subDays(new Date(), 4));
            expect(calculateTrialDayNumber(fiveDaysAgo)).toBe(5);
        });

        it('should return the correct day number for day 28', () => {
            const day28 = formatUTC(subDays(new Date(), 27));
            expect(calculateTrialDayNumber(day28)).toBe(28);
        });
    });

    describe('calculateRemainingTrialSeconds', () => {
        it('should return 0 when lastDayFreeTrial is undefined', () => {
            expect(calculateRemainingTrialSeconds(undefined)).toBe(0);
        });

        it('should return 0 when the trial has already ended', () => {
            const pastDate = formatUTC(subDays(new Date(), 1));
            expect(calculateRemainingTrialSeconds(pastDate)).toBe(0);
        });

        it('should return a positive number when the trial is still active', () => {
            const futureDate = formatUTC(addDays(new Date(), 1));
            expect(calculateRemainingTrialSeconds(futureDate)).toBeGreaterThan(0);
        });

        it('should return approximately 3600 seconds when trial ends in 1 hour', () => {
            const oneHourFromNow = formatUTC(new Date(Date.now() + 3600 * 1000));
            const remaining = calculateRemainingTrialSeconds(oneHourFromNow);
            // Allow 5 seconds tolerance for test execution time
            expect(remaining).toBeGreaterThanOrEqual(3595);
            expect(remaining).toBeLessThanOrEqual(3600);
        });

        it('should return approximately 86400 seconds when trial ends in 24 hours', () => {
            const oneDayFromNow = formatUTC(new Date(Date.now() + 86400 * 1000));
            const remaining = calculateRemainingTrialSeconds(oneDayFromNow);
            // Allow 5 seconds tolerance for test execution time
            expect(remaining).toBeGreaterThanOrEqual(86395);
            expect(remaining).toBeLessThanOrEqual(86400);
        });
    });

    describe('shouldShowTrialEndedUI', () => {
        const ownerAccountID = 345;
        const policyID = '200012';
        const lastDayFreeTrialEnded = formatDate(subDays(new Date(), 2), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
        const lastDayFreeTrialActive = formatDate(addDays(new Date(), 5), CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);

        let policies: Record<string, ReturnType<typeof createRandomPolicy>>;

        beforeEach(async () => {
            await Onyx.clear();
            policies = {
                [`${ONYXKEYS.COLLECTION.POLICY}${policyID}`]: {
                    ...createRandomPolicy(Number(policyID)),
                    ownerAccountID,
                    type: CONST.POLICY.TYPE.CORPORATE,
                },
            };
            await Onyx.set(ONYXKEYS.SESSION, {accountID: ownerAccountID});
        });

        it('should return true for a regular user whose trial ended, no card, with owned workspace', () => {
            expect(shouldShowTrialEndedUI(ownerAccountID, lastDayFreeTrialEnded, undefined, policies, undefined, undefined, undefined)).toBeTruthy();
        });

        it('should return false if the user has no owned paid policies', () => {
            expect(shouldShowTrialEndedUI(ownerAccountID, lastDayFreeTrialEnded, undefined, {}, undefined, undefined, undefined)).toBeFalsy();
        });

        it.each([
            {state: 'archived', change: {archivedDate: '2026-12-14 00:06:54'}},
            {state: 'pending delete', change: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
        ])('should return false if all the owned paid policies are $state', ({change}) => {
            // Given a user whose only owned paid workspace was archived or is being deleted
            const updatedPolicies = {
                [`${ONYXKEYS.COLLECTION.POLICY}${policyID}`]: {
                    ...policies[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`],
                    ...change,
                },
            };

            // When checking whether to show the trial ended UI
            const shouldShow = shouldShowTrialEndedUI(ownerAccountID, lastDayFreeTrialEnded, undefined, updatedPolicies, undefined, undefined, undefined);

            // Then the trial ended UI is not shown, since there is no workspace left to keep using
            expect(shouldShow).toBeFalsy();
        });

        it('should return false if the user is grandfathered free', () => {
            expect(shouldShowTrialEndedUI(ownerAccountID, lastDayFreeTrialEnded, undefined, policies, true, undefined, undefined)).toBeFalsy();
        });

        it('should return false if the user is from an internal domain', () => {
            expect(shouldShowTrialEndedUI(ownerAccountID, lastDayFreeTrialEnded, undefined, policies, undefined, true, undefined)).toBeFalsy();
        });

        it('should return false if the user is on invoiced billing', () => {
            expect(shouldShowTrialEndedUI(ownerAccountID, lastDayFreeTrialEnded, undefined, policies, undefined, undefined, CONST.SUBSCRIPTION.TYPE.INVOICING)).toBeFalsy();
        });

        it('should return false if the user has a payment card added', () => {
            expect(shouldShowTrialEndedUI(ownerAccountID, lastDayFreeTrialEnded, 8010, policies, undefined, undefined, undefined)).toBeFalsy();
        });

        it('should return false if the trial has not ended yet', () => {
            expect(shouldShowTrialEndedUI(ownerAccountID, lastDayFreeTrialActive, undefined, policies, undefined, undefined, undefined)).toBeFalsy();
        });

        it('should return false if lastDayFreeTrial is undefined', () => {
            expect(shouldShowTrialEndedUI(ownerAccountID, undefined, undefined, policies, undefined, undefined, undefined)).toBeFalsy();
        });
    });

    describe('shouldShowSubscriptionExpiringSoonUI', () => {
        // `endDate` is the date-only string the backend writes to nvp_private_subscription
        const toEndDate = (date: Date) => formatDate(date, CONST.DATE.FNS_FORMAT_STRING);

        const expiringSubscription: PrivateSubscription = {
            addNewUsersAutomatically: false,
            autoRenew: false,
            autoRenewLastChangedDate: '',
            endDate: toEndDate(addDays(new Date(), 20)),
            startDate: toEndDate(subDays(new Date(), 345)),
            type: CONST.SUBSCRIPTION.TYPE.ANNUAL,
        };

        it('should return true for an annual subscription with auto-renew off ending inside one month', () => {
            // Given an annual subscription ending in 20 days with auto-renew off, the exact state Expensify Classic warns about

            // When the shared predicate gates the three expiring-soon surfaces
            // Then it says yes, because the owner would otherwise roll onto the pay-per-use rate without ever being told
            expect(shouldShowSubscriptionExpiringSoonUI(expiringSubscription)).toBeTruthy();
        });

        it('should return false when the end date is more than one month away', () => {
            // Given the same subscription moved out to 40 days
            const expiringLater = {...expiringSubscription, endDate: toEndDate(addDays(new Date(), 40))};

            // When the shared predicate gates the three expiring-soon surfaces
            // Then it says no, because warning this early would nag owners who still have plenty of time to act
            expect(shouldShowSubscriptionExpiringSoonUI(expiringLater)).toBeFalsy();
        });

        it('should return false when the end date has already passed', () => {
            // Given a lapsed subscription that billing has not yet converted to pay-per-use, so `type` still reads annual
            const alreadyLapsed = {...expiringSubscription, endDate: toEndDate(subDays(new Date(), 1))};

            // When the shared predicate gates the three expiring-soon surfaces
            // Then it says no, because this is a pre-expiry warning and must never render a retroactive "your subscription expired on X"
            expect(shouldShowSubscriptionExpiringSoonUI(alreadyLapsed)).toBeFalsy();
        });

        it('should return false when auto-renew is on', () => {
            // Given the same end date but auto-renew left on
            const autoRenewing = {...expiringSubscription, autoRenew: true};

            // When the shared predicate gates the three expiring-soon surfaces
            // Then it says no, because the subscription renews rather than ending and there is nothing to warn about
            expect(shouldShowSubscriptionExpiringSoonUI(autoRenewing)).toBeFalsy();
        });

        it('should return false when auto-renew is missing', () => {
            // Given a partially loaded NVP with no `autoRenew` key, which is how the API represents a normally renewing subscription
            const withoutAutoRenew: PrivateSubscription = {...expiringSubscription};
            delete (withoutAutoRenew as Partial<PrivateSubscription>).autoRenew;

            // When the shared predicate gates the three expiring-soon surfaces
            // Then it says no, because an absent value is treated as on and must not flash a warning at someone who is renewing
            expect(shouldShowSubscriptionExpiringSoonUI(withoutAutoRenew)).toBeFalsy();
        });

        it('should return false for a pay-per-use subscription', () => {
            // Given a pay-per-use subscription, the type an account lands on once it switches away from annual
            const payPerUse = {...expiringSubscription, type: CONST.SUBSCRIPTION.TYPE.PAY_PER_USE};

            // When the shared predicate gates the three expiring-soon surfaces
            // Then it says no, because monthly accounts have no end date to lose and no annual pricing to keep
            expect(shouldShowSubscriptionExpiringSoonUI(payPerUse)).toBeFalsy();
        });

        it('should return false for an invoiced subscription', () => {
            // Given an invoiced subscription, which is billed against a separate contract end date
            const invoiced = {...expiringSubscription, type: CONST.SUBSCRIPTION.TYPE.INVOICING};

            // When the shared predicate gates the three expiring-soon surfaces
            // Then it says no, because the Subscription settings page these surfaces link to is not available to invoiced customers
            expect(shouldShowSubscriptionExpiringSoonUI(invoiced)).toBeFalsy();
        });

        it('should return false when there is no end date', () => {
            // Given an annual subscription whose `endDate` is empty
            const withoutEndDate = {...expiringSubscription, endDate: ''};

            // When the shared predicate gates the three expiring-soon surfaces
            // Then it says no, because there is no date to put in the copy and no way to know the warning window
            expect(shouldShowSubscriptionExpiringSoonUI(withoutEndDate)).toBeFalsy();
        });

        it('should return false when there is no subscription', () => {
            // Given an account whose nvp_private_subscription has not loaded yet

            // When the shared predicate gates the three expiring-soon surfaces
            // Then it says no, so the surfaces stay hidden rather than flashing on during app load
            expect(shouldShowSubscriptionExpiringSoonUI(undefined)).toBeFalsy();
        });

        it('should return true on the one-month boundary', () => {
            // Given an end date exactly one month out, the inclusive edge of the Classic trigger
            const onTheBoundary = {...expiringSubscription, endDate: toEndDate(addMonths(new Date(), 1))};

            // When the shared predicate gates the three expiring-soon surfaces
            // Then it says yes, pinning the boundary as inclusive so NewDot and Classic start warning on the same day
            expect(shouldShowSubscriptionExpiringSoonUI(onTheBoundary)).toBeTruthy();
        });
    });
});
