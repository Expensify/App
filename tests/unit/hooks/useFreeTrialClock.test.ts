import {act, renderHook} from '@testing-library/react-native';

import useHasOwnedPaidPolicy from '@hooks/useHasOwnedPaidPolicy';
import useHasTeam2025Pricing from '@hooks/useHasTeam2025Pricing';
import useSubscriptionPlan from '@hooks/useSubscriptionPlan';

import useFreeTrial from '@pages/home/FreeTrialSection/useFreeTrial';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@hooks/useHasOwnedPaidPolicy', () => jest.fn(() => true));
jest.mock('@hooks/useHasTeam2025Pricing', () => jest.fn(() => false));
jest.mock('@hooks/useSubscriptionPlan', () => jest.fn(() => 'corporate'));

const START = '2026-12-11 12:00:00';
const END = '2027-01-10 12:00:00';
const START_MS = new Date(`${START}Z`).getTime();
const END_MS = new Date(`${END}Z`).getTime();
const MINUTE_MS = CONST.MILLISECONDS_PER_SECOND * 60;

describe('useFreeTrial clock corrections', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.mocked(useHasOwnedPaidPolicy).mockReturnValue(true);
        jest.mocked(useHasTeam2025Pricing).mockReturnValue(false);
        jest.mocked(useSubscriptionPlan).mockReturnValue('corporate');
        await Onyx.clear();
        await Onyx.multiSet([
            [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, START],
            [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL, END],
        ]);
        await waitForBatchedUpdates();
        jest.useFakeTimers();
        jest.setSystemTime(START_MS - MINUTE_MS);
    });

    afterEach(async () => {
        jest.useRealTimers();
        await Onyx.clear();
    });

    it('shows immediately with a known server offset, including the matching discount countdown', async () => {
        // Given a client one minute behind an already-started server trial.
        await Onyx.merge(ONYXKEYS.NETWORK, {timeSkew: MINUTE_MS + CONST.MILLISECONDS_PER_SECOND});

        // When Home mounts without mocking any date predicates.
        const {result} = renderHook(() => useFreeTrial());

        // Then visibility and the countdown both use the corrected clock.
        expect(result.current.shouldShowFreeTrialSection).toBe(true);
        expect(result.current.daysLeft).toBe(30);
        expect(result.current.discountInfo).toMatchObject({discountType: 50, hours: 23, minutes: 59, seconds: 59});
    });

    it('becomes visible when the start passes without remounting or changing Onyx', () => {
        // Given Home mounted before the start with no server offset yet.
        const {result} = renderHook(() => useFreeTrial());
        expect(result.current.shouldShowFreeTrialSection).toBe(false);

        // When the start passes without user interaction or a forced rerender.
        act(() => jest.advanceTimersByTime(MINUTE_MS + 1));

        // Then the initially disabled discount timer did not prevent eligibility from updating.
        expect(result.current.shouldShowFreeTrialSection).toBe(true);
        expect(result.current.discountType).toBe(50);
        act(() => jest.advanceTimersByTime(CONST.MILLISECONDS_PER_SECOND));
        expect(result.current.discountInfo).toMatchObject({hours: 23, minutes: 59, seconds: 59});
    });

    it('responds to a server offset arriving after mount and to corrections in either direction', async () => {
        // Given Home hidden while the offset is unknown.
        const {result} = renderHook(() => useFreeTrial());
        expect(result.current.shouldShowFreeTrialSection).toBe(false);

        // When a positive offset arrives, without changing trial or workspace data.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {timeSkew: MINUTE_MS + 1});
        });

        // Then Home immediately reevaluates eligibility.
        expect(result.current.shouldShowFreeTrialSection).toBe(true);

        // When the clock estimate changes back before the trial start.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {timeSkew: -MINUTE_MS});
        });

        // Then a genuinely future trial remains hidden rather than latching visible forever.
        expect(result.current.shouldShowFreeTrialSection).toBe(false);
    });

    it('expires while mounted even when no discount countdown is active', () => {
        // Given an almost-expired trial past the discount window.
        jest.setSystemTime(END_MS - CONST.MILLISECONDS_PER_SECOND);
        const {result} = renderHook(() => useFreeTrial());
        expect(result.current.shouldShowFreeTrialSection).toBe(true);
        expect(result.current.discountType).toBeNull();

        // When the trial end passes without a workspace update.
        act(() => jest.advanceTimersByTime(CONST.MILLISECONDS_PER_SECOND));

        // Then the card hides on its own.
        expect(result.current.shouldShowFreeTrialSection).toBe(false);
    });
});
