import {act, renderHook} from '@testing-library/react-native';

import useHasServerReachedTrialStart from '@hooks/useHasServerReachedTrialStart';
import type useOnyxState from '@hooks/useOnyxState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxStateView} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const mockOnSelectorRun = jest.fn();

jest.mock('@hooks/useOnyxState', () => {
    const {default: actualUseOnyxState} = jest.requireActual<{default: typeof useOnyxState}>('@hooks/useOnyxState');
    return {
        __esModule: true,
        default: (selector: (state: OnyxStateView) => boolean, options: {shouldUseLiveData?: boolean}) =>
            actualUseOnyxState((state) => {
                mockOnSelectorRun();
                return selector(state);
            }, options),
    };
});

const ACCOUNT_ID = 5;
const POLICY_KEY = `${ONYXKEYS.COLLECTION.POLICY}1` as const;
const TRIAL_START = '2026-12-31 13:05:00';
const BEFORE_TRIAL_START = '2026-12-31 13:00:00';
const toMicroseconds = (utcTime: string) => new Date(utcTime).getTime() * CONST.MICROSECONDS_PER_MS;

describe('useHasServerReachedTrialStart', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID},
            [POLICY_KEY]: {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                ownerAccountID: ACCOUNT_ID,
                created: BEFORE_TRIAL_START,
                lastModified: toMicroseconds('2026-12-31T13:00:00Z'),
            },
        });
        await waitForBatchedUpdates();
    });

    it.each([
        {description: 'there is no trial', firstDayFreeTrial: null, expected: false},
        {description: 'the first workspace started the trial', firstDayFreeTrial: TRIAL_START, expected: true},
    ])('should not run again on a workspace edit when $description', async ({firstDayFreeTrial, expected}) => {
        // Given a user whose trial and first workspace dates are enough to tell whether the server has reached the trial start
        await Onyx.multiSet({[ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: firstDayFreeTrial, [ONYXKEYS.NVP_PRIVATE_FIRST_POLICY_CREATED_DATE]: TRIAL_START});
        const {result} = renderHook(() => useHasServerReachedTrialStart());
        await waitForBatchedUpdates();
        mockOnSelectorRun.mockClear();

        // When a workspace is edited
        await act(async () => {
            await Onyx.merge(POLICY_KEY, {name: 'New name'});
            await waitForBatchedUpdates();
        });

        // Then the selector doesn't run, because the chat header and the payment reminder would otherwise do this work on every edit of any workspace
        expect(mockOnSelectorRun).not.toHaveBeenCalled();
        expect(result.current).toBe(expected);
    });

    it('should return true once a workspace older than the trial is upgraded', async () => {
        // Given a user whose first workspace is older than the trial, so its date can't tell whether the trial has started
        await Onyx.multiSet({[ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: TRIAL_START, [ONYXKEYS.NVP_PRIVATE_FIRST_POLICY_CREATED_DATE]: BEFORE_TRIAL_START});
        const {result} = renderHook(() => useHasServerReachedTrialStart());
        await waitForBatchedUpdates();
        expect(result.current).toBe(false);

        // When the server changes the workspace at the trial start
        await act(async () => {
            await Onyx.merge(POLICY_KEY, {lastModified: toMicroseconds('2026-12-31T13:05:00Z')});
            await waitForBatchedUpdates();
        });

        // Then the hook picks it up, because the workspaces are the only server times left to compare with
        expect(result.current).toBe(true);
    });

    it('should return true when a trial starts while the hook is mounted', async () => {
        // Given a user with no trial, for whom the hook doesn't watch the workspaces
        const {result} = renderHook(() => useHasServerReachedTrialStart());
        await waitForBatchedUpdates();
        expect(result.current).toBe(false);

        // When an upgrade starts the trial and changes the workspace in the same update
        await act(async () => {
            await Onyx.update([
                {onyxMethod: Onyx.METHOD.MERGE, key: POLICY_KEY, value: {lastModified: toMicroseconds('2026-12-31T13:05:00Z')}},
                {onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, value: TRIAL_START},
            ]);
            await waitForBatchedUpdates();
        });

        // Then the hook sees both, because it starts watching the workspaces as soon as there is a trial to compare them with
        expect(result.current).toBe(true);
    });
});
