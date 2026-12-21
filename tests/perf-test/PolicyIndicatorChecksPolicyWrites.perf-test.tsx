import {render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useActiveAdminPolicies from '@hooks/useActiveAdminPolicies';
import useCanSendInvoice from '@hooks/useCanSendInvoice';
import useCardFeedsForActivePolicies from '@hooks/useCardFeedsForActivePolicies';
import useHasActiveAdminPolicies from '@hooks/useHasActiveAdminPolicies';
import usePolicyIndicatorChecks from '@hooks/usePolicyIndicatorChecks';
import useSubscriptionPlan from '@hooks/useSubscriptionPlan';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';
import type CollectionDataSet from '@src/types/utils/CollectionDataSet';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';
import {measureAsyncFunction, measureRenders} from 'reassure';

import createMock from '../utils/createMock';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

jest.mock('@libs/Permissions');

const CURRENT_USER_ACCOUNT_ID = 1;
const CURRENT_USER_EMAIL = 'email1@test.com';
const CONSUMER_COUNT = 5;
const SMALL_POLICY_COUNT = 50;
const LARGE_POLICY_COUNT = 3000;
const WRITES_PER_SCENARIO = 10;
const RENAMED_POLICY_ID = 'policy_0';

function createPolicy(index: number): Policy {
    return createMock<Policy>({
        id: `policy_${index}`,
        name: `Workspace ${index}`,
        type: CONST.POLICY.TYPE.TEAM,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: CURRENT_USER_EMAIL,
        outputCurrency: CONST.CURRENCY.USD,
        errors: index % 10 === 9 ? {[`error_${index}`]: 'Something went wrong'} : undefined,
    });
}

function buildPolicies(count: number): CollectionDataSet<typeof ONYXKEYS.COLLECTION.POLICY> {
    const policies: CollectionDataSet<typeof ONYXKEYS.COLLECTION.POLICY> = {};
    for (let index = 0; index < count; index++) {
        policies[`${ONYXKEYS.COLLECTION.POLICY}policy_${index}`] = createPolicy(index);
    }
    return policies;
}

const smallPolicies = buildPolicies(SMALL_POLICY_COUNT);
const largePolicies = buildPolicies(LARGE_POLICY_COUNT);

function IndicatorConsumer() {
    usePolicyIndicatorChecks();
    return <View testID="indicator-consumer" />;
}

function IndicatorConsumers() {
    return (
        <OnyxListItemProvider>
            {Array.from({length: CONSUMER_COUNT}, (value, index) => (
                <IndicatorConsumer key={index} />
            ))}
        </OnyxListItemProvider>
    );
}

function WorkspaceListConsumer() {
    useHasActiveAdminPolicies();
    useActiveAdminPolicies();
    useCanSendInvoice();
    useSubscriptionPlan();
    useCardFeedsForActivePolicies();
    return <View testID="workspace-list-consumer" />;
}

function WorkspaceListConsumers() {
    return (
        <OnyxListItemProvider>
            {Array.from({length: CONSUMER_COUNT}, (value, index) => (
                <React.Fragment key={index}>
                    <IndicatorConsumer />
                    <WorkspaceListConsumer />
                </React.Fragment>
            ))}
        </OnyxListItemProvider>
    );
}

async function seed(policies: CollectionDataSet<typeof ONYXKEYS.COLLECTION.POLICY>) {
    await Onyx.multiSet(policies);
    await waitForBatchedUpdates();
}

async function writeRenames(label: string) {
    for (let index = 0; index < WRITES_PER_SCENARIO; index++) {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${RENAMED_POLICY_ID}`, {name: `Renamed ${label}-${index}`});
        await waitForBatchedUpdates();
    }
}

describe('Workspace indicator consumers on policy writes', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access -- required lazily so the jest mocks above are registered before the engine's imports load it
        require('@userActions/OnyxDerived').default();
    });

    beforeEach(async () => {
        global.fetch = TestHelper.getGlobalFetchMock();
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        await TestHelper.signInWithTestUser(CURRENT_USER_ACCOUNT_ID, CURRENT_USER_EMAIL, undefined, undefined, 'One');
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    test('[PolicyIndicatorChecks] should re-render indicators when a workspace is renamed', async () => {
        // Given five indicator consumers over a small workspace collection
        await seed(smallPolicies);

        // Reassure runs the scenario several times against one seeded Onyx, so every run writes a name that doesn't exist yet
        let run = 0;
        const scenario = async () => {
            await screen.findAllByTestId('indicator-consumer');

            // When one workspace is renamed repeatedly
            await writeRenames(`small ${run}`);
            run++;
        };

        // Then reassure measures what the renames cost the indicators
        await measureRenders(<IndicatorConsumers />, {scenario});
    });

    test('[PolicyIndicatorChecks] should re-render indicators when a workspace is renamed in a large collection', async () => {
        // Given the same consumers over 3000 workspaces
        await seed(largePolicies);

        let run = 0;
        const scenario = async () => {
            await screen.findAllByTestId('indicator-consumer');

            // When one workspace is renamed repeatedly, which gives the collection a new snapshot on every write
            await writeRenames(`large ${run}`);
            run++;
        };

        // Then reassure measures the render cost, which grows if the checks run again for every workspace
        await measureRenders(<IndicatorConsumers />, {scenario});
    });

    test('[PolicyIndicatorChecks] should process workspace renames in a large collection', async () => {
        // Given the consumers mounted over 3000 workspaces
        await seed(largePolicies);
        render(<IndicatorConsumers />);
        await screen.findAllByTestId('indicator-consumer');

        // When one workspace is renamed repeatedly
        let run = 0;
        const renameRepeatedly = async () => {
            await writeRenames(`timed ${run}`);
            run++;
        };

        // Then reassure times the whole write loop, including the selector work that runs outside React renders
        await measureAsyncFunction(renameRepeatedly);
    });

    test('[PolicyWorkspaceLists] should re-render workspace lists when a workspace is renamed in a large collection', async () => {
        // Given indicators and workspace list hooks over 3000 workspaces
        await seed(largePolicies);

        let run = 0;
        const scenario = async () => {
            await screen.findAllByTestId('workspace-list-consumer');

            // When one workspace is renamed repeatedly
            await writeRenames(`lists ${run}`);
            run++;
        };

        // Then reassure measures the render cost, which grows if each list is rebuilt from every workspace
        await measureRenders(<WorkspaceListConsumers />, {scenario});
    });

    test('[PolicyWorkspaceLists] should process workspace renames in a large collection', async () => {
        // Given indicators and workspace list hooks mounted over 3000 workspaces
        await seed(largePolicies);
        render(<WorkspaceListConsumers />);
        await screen.findAllByTestId('workspace-list-consumer');

        // When one workspace is renamed repeatedly
        let run = 0;
        const renameRepeatedly = async () => {
            await writeRenames(`lists timed ${run}`);
            run++;
        };

        // Then reassure times the whole write loop, including the selector work that runs outside React renders
        await measureAsyncFunction(renameRepeatedly);
    });
});
