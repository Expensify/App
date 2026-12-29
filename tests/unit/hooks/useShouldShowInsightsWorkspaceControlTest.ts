import {act, renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useShouldShowInsightsWorkspaceControl from '@pages/Insights/controls/useShouldShowInsightsWorkspaceControl';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

async function setPolicies(policies: Policy[]) {
    for (const policy of policies) {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
    }
    await waitForBatchedUpdatesWithAct();
}

describe('useShouldShowInsightsWorkspaceControl', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    afterEach(async () => {
        await act(async () => Onyx.clear());
    });

    it('leaves out Workspace when the account has only one group workspace to pick from', async () => {
        // Given an account with a single group workspace next to its personal one, which the workspace selector never lists
        await setPolicies([
            {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), id: 'A1'},
            {...createRandomPolicy(2, CONST.POLICY.TYPE.PERSONAL), id: 'P1'},
        ]);

        // When Insights checks whether to show the workspace control
        const {result} = renderHook(() => useShouldShowInsightsWorkspaceControl(), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then it leaves the control out, since picking the only workspace can't narrow the dashboard any further
        expect(result.current).toBe(false);
    });

    it('shows Workspace when the account has more than one group workspace to pick from', async () => {
        // Given an account with two group workspaces
        await setPolicies([
            {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), id: 'A1'},
            {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), id: 'B2'},
        ]);

        // When Insights checks whether to show the workspace control
        const {result} = renderHook(() => useShouldShowInsightsWorkspaceControl(), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then it shows the control, since picking one of them narrows the dashboard
        expect(result.current).toBe(true);
    });

    it('counts only the workspaces the dashboard reports on', async () => {
        // Given two group workspaces, only one of which the dashboard reports on
        await setPolicies([
            {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), id: 'A1'},
            {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), id: 'B2'},
        ]);

        // When Insights checks whether to show the workspace control for that dashboard
        const {result} = renderHook(() => useShouldShowInsightsWorkspaceControl((policy) => policy.id === 'A1'), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then it leaves the control out, since there's nothing else on that dashboard to pick
        expect(result.current).toBe(false);
    });
});
