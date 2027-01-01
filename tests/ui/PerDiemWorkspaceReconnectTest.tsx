/** Regression coverage for resolving a per diem workspace before its rates have loaded. */
import {act, render, screen} from '@testing-library/react-native';

import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import DestinationPicker from '@components/DestinationPicker';
import WorkspaceEmptyStateSection from '@components/WorkspaceEmptyStateSection';

import useNetwork from '@hooks/useNetwork';

import {fetchPerDiemRates} from '@libs/actions/Policy/PerDiem';

import DynamicIOURequestStepDestination from '@pages/iou/request/step/DynamicIOURequestStepDestination';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Report, Transaction} from '@src/types/onyx';

import type {ComponentProps} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/ActivityIndicator', () => 'ActivityIndicator');
jest.mock('@components/BlockingViews/FullPageOfflineBlockingView', () => 'OfflineView');
jest.mock('@components/Button', () => 'Button');
jest.mock('@components/DestinationPicker', () => 'DestinationPicker');
jest.mock('@components/FixedFooter', () => 'FixedFooter');
jest.mock('@components/ScreenWrapper', () => 'ScreenWrapper');
jest.mock('@components/WorkspaceEmptyStateSection', () => 'WorkspaceEmptyStateSection');
jest.mock('@pages/iou/request/step/StepScreenWrapper', () => 'StepScreenWrapper');
jest.mock('@pages/iou/request/step/withFullTransactionOrNotFound', () => (component: unknown) => component);
jest.mock('@pages/iou/request/step/withWritableReportOrNotFound', () => (component: unknown) => component);
jest.mock('@hooks/useNetwork', () => jest.fn());
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1}));
jest.mock('@hooks/useDefaultExpensePolicy', () => () => undefined);
jest.mock('@hooks/usePersonalPolicy', () => () => undefined);
jest.mock('@hooks/useContentHeaderHeight', () => () => ({contentHeaderHeight: 0}));
jest.mock('@hooks/useDynamicBackPath', () => () => '');
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({})}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useSafeAreaInsets', () => () => ({top: 0}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@libs/actions/Policy/PerDiem', () => ({fetchPerDiemRates: jest.fn()}));
jest.mock('@libs/IOUUtils', () => ({getSelectedWorkspacePolicyID: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));
jest.mock('@userActions/IOU/MoneyRequest', () => ({
    getIOURequestPolicyID: (transaction: Transaction, report?: {policyID?: string}) => report?.policyID,
    setCustomUnitRateID: jest.fn(),
    setMoneyRequestCurrency: jest.fn(),
}));
jest.mock('@userActions/IOU/PerDiem', () => ({clearSubrates: jest.fn()}));

type DestinationProps = ComponentProps<typeof DynamicIOURequestStepDestination> & {transaction: Transaction; report?: Report};

const transaction = createMock<Transaction>({
    transactionID: '1',
    iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
    comment: {customUnit: {customUnitID: CONST.CUSTOM_UNITS.FAKE_P2P_ID, customUnitPolicyID: 'workspace-1'}},
});

function renderDestination(reportPolicyID?: string, draft = transaction) {
    return render(
        <DynamicIOURequestStepDestination
            {...createMock<DestinationProps>({
                route: {
                    name: SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DESTINATION_EDIT,
                    params: {transactionID: '1', action: CONST.IOU.ACTION.CREATE, iouType: CONST.IOU.TYPE.TRACK, reportID: 'self-dm'},
                },
                transaction: draft,
                report: reportPolicyID ? {reportID: 'self-dm', policyID: reportPolicyID} : undefined,
            })}
        />,
    );
}

describe('Per diem workspace reconnect', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(useNetwork).mockReturnValue({isOffline: false});
        await act(async () => Onyx.clear());
    });

    it.each([CONST.POLICY.ID_FAKE, undefined])('resolves the selected workspace when report policy is %s', async (reportPolicyID) => {
        // Given the workspace exists, but its per diem custom unit is not cached yet
        await act(async () => Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}workspace-1`, {id: 'workspace-1'}));

        // When Destination mounts for a self DM or a missing report
        renderDestination(reportPolicyID);
        await waitForBatchedUpdatesWithAct();

        // Then it fetches the selected workspace instead of showing Not here
        expect(fetchPerDiemRates).toHaveBeenCalledWith('workspace-1');
        expect(screen.getByTestId('DynamicIOURequestStepDestination').props.shouldShowNotFoundPage).toBe(false);
    });

    it('prefers the report workspace to the fallback stored on the draft', async () => {
        // Given a report workspace and a different workspace stored as a fallback on the draft
        await act(async () => Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}report-workspace`, {id: 'report-workspace'}));

        // When the edit step opens
        renderDestination('report-workspace');
        await waitForBatchedUpdatesWithAct();

        // Then the report workspace's rates are requested
        expect(fetchPerDiemRates).toHaveBeenCalledWith('report-workspace');
        expect(fetchPerDiemRates).not.toHaveBeenCalledWith('workspace-1');
    });

    it('fetches rates when the resolved policy arrives after mounting', async () => {
        // Given Destination mounts before the selected workspace data is available
        renderDestination(CONST.POLICY.ID_FAKE);
        await waitForBatchedUpdatesWithAct();
        expect(fetchPerDiemRates).not.toHaveBeenCalled();

        // When the workspace hydrates without any network status change
        await act(async () => Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}workspace-1`, {id: 'workspace-1'}));
        await waitForBatchedUpdatesWithAct();

        // Then the newly resolved workspace is fetched and no longer renders Not here
        expect(fetchPerDiemRates).toHaveBeenCalledWith('workspace-1');
        expect(screen.getByTestId('DynamicIOURequestStepDestination').props.shouldShowNotFoundPage).toBe(false);
    });

    it('still resolves older drafts through their loaded custom unit', async () => {
        // Given a draft saved before workspace IDs were persisted
        const legacyDraft = createMock<Transaction>({
            ...transaction,
            comment: {customUnit: {customUnitID: 'legacyUnit'}},
        });
        await act(async () =>
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}legacy-workspace`, {
                id: 'legacy-workspace',
                arePerDiemRatesEnabled: true,
                customUnits: {legacyUnit: {customUnitID: 'legacyUnit', name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL, rates: {}}},
            }),
        );

        // When Destination mounts without a real report policy
        renderDestination(CONST.POLICY.ID_FAKE, legacyDraft);
        await waitForBatchedUpdatesWithAct();

        // Then the existing custom-unit lookup remains available, and its empty rates are still asked for
        expect(screen.UNSAFE_queryByType(WorkspaceEmptyStateSection)).toBeTruthy();
        expect(fetchPerDiemRates).toHaveBeenCalledWith('legacy-workspace');
        expect(screen.getByTestId('DynamicIOURequestStepDestination').props.shouldShowNotFoundPage).toBe(false);
    });

    it('resolves the workspace of the per diem unit for an unreported draft started in a chat of a workspace without per diem', async () => {
        // Given a draft started in a chat of a workspace without per diem, which Report > None left unreported, and
        // which the per diem form pointed at the unit of the only workspace that has per diem
        const unreportedDraft = createMock<Transaction>({
            ...transaction,
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            comment: {customUnit: {customUnitID: 'perDiemUnit'}},
        });
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}report-workspace`, {id: 'report-workspace'});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}per-diem-workspace`, {
                id: 'per-diem-workspace',
                arePerDiemRatesEnabled: true,
                customUnits: {perDiemUnit: {customUnitID: 'perDiemUnit', name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL, rates: {}}},
            });
        });

        // When the destination list opens
        renderDestination('report-workspace', unreportedDraft);
        await waitForBatchedUpdatesWithAct();

        // Then it asks for the rates of the per diem workspace, because the workspace of the chat has none and the
        // list would wait for them forever
        expect(fetchPerDiemRates).toHaveBeenCalledWith('per-diem-workspace');
        expect(fetchPerDiemRates).not.toHaveBeenCalledWith('report-workspace');
    });

    it('still shows Not here for a genuinely missing workspace after hydration', async () => {
        // Given the selected workspace is absent from Onyx
        renderDestination(CONST.POLICY.ID_FAKE);

        // When the policy subscriptions have finished loading
        await waitForBatchedUpdatesWithAct();

        // Then the missing workspace is not hidden behind an endless loader
        expect(screen.getByTestId('DynamicIOURequestStepDestination').props.shouldShowNotFoundPage).toBe(true);
    });

    it.each([false, true])('preserves unavailable-rate handling while offline is %s', async (isOffline) => {
        // Given the selected workspace's only destination is pending deletion
        jest.mocked(useNetwork).mockReturnValue({isOffline});
        await act(async () =>
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}workspace-1`, {
                id: 'workspace-1',
                arePerDiemRatesEnabled: true,
                customUnits: {
                    unit: {
                        customUnitID: 'unit',
                        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                        rates: {destination: {customUnitRateID: 'destination', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
                    },
                },
            }),
        );

        // When Destination resolves that workspace through the report
        renderDestination('workspace-1');
        await waitForBatchedUpdatesWithAct();

        // Then the pending destination stays unavailable, retaining main's online and offline empty states
        expect(screen.UNSAFE_queryByType(DestinationPicker)).toBeNull();
        expect(!!screen.UNSAFE_queryByType(FullPageOfflineBlockingView)).toBe(isOffline);
        expect(!!screen.UNSAFE_queryByType(WorkspaceEmptyStateSection)).toBe(!isOffline);
        expect(fetchPerDiemRates).not.toHaveBeenCalled();
    });
});
