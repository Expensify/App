import {renderHook} from '@testing-library/react-native';

import useHasTeam2025Pricing from '@hooks/useHasTeam2025Pricing';
import useSubscriptionPlan from '@hooks/useSubscriptionPlan';

import {getOwnedPaidPolicies} from '@libs/PolicyUtils';
import {calculateRemainingFreeTrialDays, doesUserHavePaymentCardAdded, getEarlyDiscountInfo, isUserOnFreeTrial, shouldShowDiscountBanner} from '@libs/SubscriptionUtils';

import useFreeTrial from '@pages/home/FreeTrialSection/useFreeTrial';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@hooks/useHasTeam2025Pricing', () => ({
    __esModule: true,
    default: jest.fn(() => false),
}));

jest.mock('@hooks/useSubscriptionPlan', () => ({
    __esModule: true,
    default: jest.fn(() => 'corporate'),
}));

jest.mock('@hooks/useHasServerReachedTrialStart', () => () => true);

jest.mock('@libs/PolicyUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils'),
    getOwnedPaidPolicies: jest.fn(() => [{id: 'policyID'}]),
}));

jest.mock('@libs/SubscriptionUtils', () => ({
    shouldShowDiscountBanner: jest.fn(() => false),
    getEarlyDiscountInfo: jest.fn(() => null),
    isUserOnFreeTrial: jest.fn(() => false),
    doesUserHavePaymentCardAdded: jest.fn(() => true),
    calculateRemainingFreeTrialDays: jest.fn(() => 0),
}));

const mockedUseHasTeam2025Pricing = jest.mocked(useHasTeam2025Pricing);
const mockedUseSubscriptionPlan = jest.mocked(useSubscriptionPlan);
const mockedGetOwnedPaidPolicies = jest.mocked(getOwnedPaidPolicies);
const mockedShouldShowDiscountBanner = jest.mocked(shouldShowDiscountBanner);
const mockedGetEarlyDiscountInfo = jest.mocked(getEarlyDiscountInfo);
const mockedIsUserOnFreeTrial = jest.mocked(isUserOnFreeTrial);
const mockedDoesUserHavePaymentCardAdded = jest.mocked(doesUserHavePaymentCardAdded);
const mockedCalculateRemainingFreeTrialDays = jest.mocked(calculateRemainingFreeTrialDays);

describe('useFreeTrial', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
        jest.clearAllMocks();
        mockedGetOwnedPaidPolicies.mockReturnValue([createMock<ReturnType<typeof getOwnedPaidPolicies>[number]>({id: 'policyID'})]);
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    describe('section visibility', () => {
        it('should not show section when user is not on free trial', () => {
            mockedIsUserOnFreeTrial.mockReturnValue(false);
            mockedDoesUserHavePaymentCardAdded.mockReturnValue(false);

            const {result} = renderHook(() => useFreeTrial());

            expect(result.current.shouldShowFreeTrialSection).toBe(false);
        });

        it('should not show section when user already has a billing card', () => {
            mockedIsUserOnFreeTrial.mockReturnValue(true);
            mockedDoesUserHavePaymentCardAdded.mockReturnValue(true);

            const {result} = renderHook(() => useFreeTrial());

            expect(result.current.shouldShowFreeTrialSection).toBe(false);
        });

        it('should show section when user is on free trial and has no billing card', () => {
            mockedIsUserOnFreeTrial.mockReturnValue(true);
            mockedDoesUserHavePaymentCardAdded.mockReturnValue(false);
            mockedCalculateRemainingFreeTrialDays.mockReturnValue(15);

            const {result} = renderHook(() => useFreeTrial());

            expect(result.current.shouldShowFreeTrialSection).toBe(true);
        });

        it("should not show section when user doesn't own any paid workspaces", () => {
            mockedIsUserOnFreeTrial.mockReturnValue(true);
            mockedDoesUserHavePaymentCardAdded.mockReturnValue(false);
            mockedGetOwnedPaidPolicies.mockReturnValue([]);

            const {result} = renderHook(() => useFreeTrial());

            expect(result.current.shouldShowFreeTrialSection).toBe(false);
        });

        it.each([
            {state: 'archived', change: {archivedDate: '2026-12-14 00:06:54'}},
            {state: 'pending delete', change: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
        ])('should not show section when all the owned paid workspaces are $state', ({change}) => {
            // Given a trial user with no billing card whose only owned paid workspace was archived or is being deleted
            mockedIsUserOnFreeTrial.mockReturnValue(true);
            mockedDoesUserHavePaymentCardAdded.mockReturnValue(false);
            mockedGetOwnedPaidPolicies.mockReturnValue([createMock<ReturnType<typeof getOwnedPaidPolicies>[number]>({id: 'policyID', ...change})]);

            // When the hook renders
            const {result} = renderHook(() => useFreeTrial());

            // Then the free trial section is hidden, since there is no workspace left to pay for
            expect(result.current.shouldShowFreeTrialSection).toBe(false);
        });
    });

    describe('discount state - 50% off (first 24 hours)', () => {
        it('should return discountType 50 when discount banner is active and within first 24 hours', () => {
            mockedIsUserOnFreeTrial.mockReturnValue(true);
            mockedDoesUserHavePaymentCardAdded.mockReturnValue(false);
            mockedShouldShowDiscountBanner.mockReturnValue(true);
            mockedGetEarlyDiscountInfo.mockReturnValue({discountType: 50, days: 0, hours: 20, minutes: 30, seconds: 15});
            mockedCalculateRemainingFreeTrialDays.mockReturnValue(30);

            const {result} = renderHook(() => useFreeTrial());

            expect(result.current.shouldShowFreeTrialSection).toBe(true);
            expect(result.current.discountType).toBe(50);
        });
    });

    describe('discount state - 25% off (days 2-7)', () => {
        it('should return discountType 25 when discount banner is active and past first 24 hours', () => {
            mockedIsUserOnFreeTrial.mockReturnValue(true);
            mockedDoesUserHavePaymentCardAdded.mockReturnValue(false);
            mockedShouldShowDiscountBanner.mockReturnValue(true);
            mockedGetEarlyDiscountInfo.mockReturnValue({discountType: 25, days: 5, hours: 12, minutes: 0, seconds: 0});
            mockedCalculateRemainingFreeTrialDays.mockReturnValue(25);

            const {result} = renderHook(() => useFreeTrial());

            expect(result.current.shouldShowFreeTrialSection).toBe(true);
            expect(result.current.discountType).toBe(25);
        });
    });

    describe('no discount (days 8-30)', () => {
        it('should return discountType null when no discount is available but trial is active', () => {
            mockedIsUserOnFreeTrial.mockReturnValue(true);
            mockedDoesUserHavePaymentCardAdded.mockReturnValue(false);
            mockedShouldShowDiscountBanner.mockReturnValue(false);
            mockedGetEarlyDiscountInfo.mockReturnValue(null);
            mockedCalculateRemainingFreeTrialDays.mockReturnValue(10);

            const {result} = renderHook(() => useFreeTrial());

            expect(result.current.shouldShowFreeTrialSection).toBe(true);
            expect(result.current.discountType).toBeNull();
        });
    });

    describe('daysLeft', () => {
        it('should return the remaining trial days from calculateRemainingFreeTrialDays', () => {
            mockedIsUserOnFreeTrial.mockReturnValue(true);
            mockedDoesUserHavePaymentCardAdded.mockReturnValue(false);
            mockedCalculateRemainingFreeTrialDays.mockReturnValue(12);

            const {result} = renderHook(() => useFreeTrial());

            expect(result.current.daysLeft).toBe(12);
        });
    });

    describe('discountInfo', () => {
        it('should return discount info from getEarlyDiscountInfo when on trial', () => {
            mockedIsUserOnFreeTrial.mockReturnValue(true);
            mockedDoesUserHavePaymentCardAdded.mockReturnValue(false);
            mockedShouldShowDiscountBanner.mockReturnValue(true);
            mockedCalculateRemainingFreeTrialDays.mockReturnValue(5);
            mockedGetEarlyDiscountInfo.mockReturnValue({discountType: 50, days: 0, hours: 23, minutes: 59, seconds: 30});

            const {result} = renderHook(() => useFreeTrial());

            expect(result.current.discountInfo).toEqual({discountType: 50, days: 0, hours: 23, minutes: 59, seconds: 30});
        });

        it('should return null for discountInfo when getEarlyDiscountInfo returns null', () => {
            mockedIsUserOnFreeTrial.mockReturnValue(true);
            mockedDoesUserHavePaymentCardAdded.mockReturnValue(false);
            mockedCalculateRemainingFreeTrialDays.mockReturnValue(5);
            mockedGetEarlyDiscountInfo.mockReturnValue(null);

            const {result} = renderHook(() => useFreeTrial());

            expect(result.current.discountInfo).toBeNull();
        });
    });

    describe('hook dependencies', () => {
        it('should call isUserOnFreeTrial with correct trial dates from Onyx and whether the server has reached the start', async () => {
            // Given a user on a free trial that the server has started
            const firstDayFreeTrial = '2026-03-01 00:00:00';
            const lastDayFreeTrial = '2026-03-31 00:00:00';

            await Onyx.merge(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, firstDayFreeTrial);
            await Onyx.merge(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL, lastDayFreeTrial);
            await waitForBatchedUpdates();

            mockedIsUserOnFreeTrial.mockReturnValue(true);
            mockedDoesUserHavePaymentCardAdded.mockReturnValue(false);
            mockedCalculateRemainingFreeTrialDays.mockReturnValue(20);

            // When the hook renders
            renderHook(() => useFreeTrial());

            // Then the server's answer is passed too, because the card would stay hidden on a device clock that is behind without it
            expect(mockedIsUserOnFreeTrial).toHaveBeenCalledWith(firstDayFreeTrial, lastDayFreeTrial, true);
        });

        it('should call doesUserHavePaymentCardAdded with billing fund ID from Onyx', async () => {
            const userBillingFundID = 12345;

            await Onyx.merge(ONYXKEYS.NVP_BILLING_FUND_ID, userBillingFundID);
            await waitForBatchedUpdates();

            mockedIsUserOnFreeTrial.mockReturnValue(true);
            mockedDoesUserHavePaymentCardAdded.mockReturnValue(true);

            renderHook(() => useFreeTrial());

            expect(mockedDoesUserHavePaymentCardAdded).toHaveBeenCalledWith(userBillingFundID);
        });

        it('should call shouldShowDiscountBanner with correct parameters', async () => {
            // Given a user with a billing fund ID and a free trial that the server has started
            const firstDayFreeTrial = '2026-03-01 00:00:00';
            const lastDayFreeTrial = '2026-03-31 00:00:00';
            const userBillingFundID = 12345;

            await Onyx.merge(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, firstDayFreeTrial);
            await Onyx.merge(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL, lastDayFreeTrial);
            await Onyx.merge(ONYXKEYS.NVP_BILLING_FUND_ID, userBillingFundID);
            await waitForBatchedUpdates();

            mockedUseHasTeam2025Pricing.mockReturnValue(true);
            mockedUseSubscriptionPlan.mockReturnValue('team');
            mockedIsUserOnFreeTrial.mockReturnValue(false);

            // When the hook renders
            renderHook(() => useFreeTrial());

            // Then the server's answer is passed too, because the discount depends on whether the trial has started
            expect(mockedShouldShowDiscountBanner).toHaveBeenCalledWith(true, true, 'team', firstDayFreeTrial, lastDayFreeTrial, userBillingFundID, true);
        });

        it('should call calculateRemainingFreeTrialDays with correct trial dates from Onyx', async () => {
            // Given a user on a free trial without a payment card
            const firstDayFreeTrial = '2026-03-01 00:00:00';
            const lastDayFreeTrial = '2026-03-31 00:00:00';

            await Onyx.merge(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, firstDayFreeTrial);
            await Onyx.merge(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL, lastDayFreeTrial);
            await waitForBatchedUpdates();

            mockedIsUserOnFreeTrial.mockReturnValue(true);
            mockedDoesUserHavePaymentCardAdded.mockReturnValue(false);
            mockedCalculateRemainingFreeTrialDays.mockReturnValue(20);

            // When the hook renders
            renderHook(() => useFreeTrial());

            // Then both dates are passed, because the days left can't be capped without the trial start
            expect(mockedCalculateRemainingFreeTrialDays).toHaveBeenCalledWith(firstDayFreeTrial, lastDayFreeTrial);
        });
    });

    describe('discount type exclusivity', () => {
        it('should return discountType 50 and not 25 when discountType is 50', () => {
            mockedIsUserOnFreeTrial.mockReturnValue(true);
            mockedDoesUserHavePaymentCardAdded.mockReturnValue(false);
            mockedShouldShowDiscountBanner.mockReturnValue(true);
            mockedGetEarlyDiscountInfo.mockReturnValue({discountType: 50, days: 0, hours: 20, minutes: 0, seconds: 0});
            mockedCalculateRemainingFreeTrialDays.mockReturnValue(30);

            const {result} = renderHook(() => useFreeTrial());

            expect(result.current.discountType).toBe(50);
        });

        it('should return discountType 25 and not 50 when discountType is 25', () => {
            mockedIsUserOnFreeTrial.mockReturnValue(true);
            mockedDoesUserHavePaymentCardAdded.mockReturnValue(false);
            mockedShouldShowDiscountBanner.mockReturnValue(true);
            mockedGetEarlyDiscountInfo.mockReturnValue({discountType: 25, days: 5, hours: 0, minutes: 0, seconds: 0});
            mockedCalculateRemainingFreeTrialDays.mockReturnValue(25);

            const {result} = renderHook(() => useFreeTrial());

            expect(result.current.discountType).toBe(25);
        });

        it('should return discountType null when discount banner should not be shown', () => {
            mockedIsUserOnFreeTrial.mockReturnValue(true);
            mockedDoesUserHavePaymentCardAdded.mockReturnValue(false);
            mockedShouldShowDiscountBanner.mockReturnValue(false);
            mockedGetEarlyDiscountInfo.mockReturnValue({discountType: 50, days: 0, hours: 20, minutes: 0, seconds: 0});
            mockedCalculateRemainingFreeTrialDays.mockReturnValue(30);

            const {result} = renderHook(() => useFreeTrial());

            expect(result.current.discountType).toBeNull();
        });
    });
});
