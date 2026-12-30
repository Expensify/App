/** Verifies report bulk actions on a Submit workspace. */
import {act, render, waitFor} from '@testing-library/react-native';

import BulkActionBar from '@components/BulkActionBar';
import type {BulkActionBarProps} from '@components/BulkActionBar/types';
import SelectionToolbar from '@components/MoneyRequestReportView/SelectionToolbar';

import useOnyx from '@hooks/useOnyx';
import type {ReportSubmitToPopoverOpenOptions} from '@hooks/useReportSubmitToPopover';
import useSelectedTransactionsActions from '@hooks/useSelectedTransactionsActions';

import {submitReport} from '@libs/actions/IOU/ReportWorkflow';
import {queueExportSearchWithTemplate} from '@libs/actions/Search';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, Transaction} from '@src/types/onyx';

import type {RefObject} from 'react';
import type {View} from 'react-native';

import React, {createRef} from 'react';

import createRandomPolicy from '../../utils/collections/policies';

const mockOpenPopover = jest.fn<void, [ReportSubmitToPopoverOpenOptions | undefined]>();
const mockClearSelection = jest.fn();
const mockSubmitToAnchorRef = createRef<View>();
const mockKYCButtonRef = createRef<View>();
const mockTransaction: Transaction = {transactionID: 'transaction1', reportID: 'report1', amount: -10000, currency: CONST.CURRENCY.USD, created: '2026-12-01', merchant: 'Merchant'};
const report: Report = {reportID: 'report1', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1', chatReportID: 'chat1', ownerAccountID: 1};
const policy: Policy = {...createRandomPolicy(1), id: 'policy1', type: CONST.POLICY.TYPE.SUBMIT};

jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@hooks/useReportSubmitToPopover', () => () => ({
    anchorRef: mockSubmitToAnchorRef,
    openReportSubmitToPopover: mockOpenPopover,
    reportSubmitToPopover: null,
}));
jest.mock('@components/BulkActionBar', () => {
    const ReactModule = jest.requireActual<typeof React>('react');
    const Native = jest.requireActual<{View: typeof View}>('react-native');
    return jest.fn(({barRef}: BulkActionBarProps<string>) => ReactModule.createElement(Native.View, {ref: barRef}));
});
jest.mock(
    '@components/KYCWall',
    () =>
        ({children}: {children: (trigger: () => void, anchor: RefObject<View | null>) => React.ReactNode}) =>
            children(jest.fn(), mockKYCButtonRef),
);
jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: () => ({isDelegateAccessRestricted: false}),
    useDelegateNoAccessActions: () => ({}),
}));
jest.mock('@components/LockedAccountModalProvider', () => ({useLockedAccountState: () => ({isAccountLocked: false}), useLockedAccountActions: () => ({})}));
jest.mock('@components/Search/SearchContext', () => ({
    useSearchSelectionContext: () => ({selectedTransactionIDs: ['transaction1'], currentSelectedTransactionReportID: 'report1'}),
    useSearchSelectionActions: () => ({clearSelectedTransactions: mockClearSelection, setSelectedTransactions: jest.fn(), setCurrentSelectedTransactionReportID: jest.fn()}),
    useSearchQueryContext: () => ({}),
    useSearchResultsContext: () => ({}),
}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useRoute: () => ({name: 'Report', params: {}}),
    useFocusEffect: () => {},
}));
jest.mock('@pages/inbox/ActionListContext', () => ({useActionListContext: () => ({collapsedHeaderHeightSV: {get: () => 0}})}));
jest.mock('@components/MoneyRequestReportView/useShouldShowReportBulkActionBar', () => () => true);
jest.mock('@hooks/useResponsiveLayoutOnWideRHP', () => () => ({shouldUseNarrowLayout: false}));
jest.mock('@hooks/useMobileSelectionMode', () => () => false);
jest.mock('@hooks/useFilterSelectedTransactions', () => () => {});
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/useNetworkWithOfflineStatus', () => () => ({isOffline: false}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: () => ({convertToDisplayString: () => '100', getCurrencyDecimals: () => 2})}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1, login: 'test@example.com'}));
jest.mock('@hooks/usePersonalDetails', () => ({usePersonalDetail: () => [undefined]}));
jest.mock('@hooks/usePersonalDetailByLogin', () => ({useGetPersonalDetailsByLogin: () => jest.fn()}));
jest.mock('@hooks/useDelegateAccountID', () => () => undefined);
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => false}));
jest.mock('@hooks/useStrictPolicyRules', () => () => ({areStrictPolicyRulesEnabled: false}));
jest.mock('@hooks/useReportIsArchived', () => () => false);
jest.mock('@hooks/useSearchShouldCalculateTotals', () => () => false);
jest.mock('@hooks/useShouldReturnTripRooms', () => () => false);
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useConfirmModal', () => () => ({}));
jest.mock('@hooks/useDecisionModal', () => () => ({}));
jest.mock('@hooks/useHoldRejectEducationalModal', () => () => ({}));
jest.mock('@hooks/useHoldMenuModal', () => () => ({}));
jest.mock('@hooks/useConfirmSubmitReportViolations', () => () => (callback: (shouldResolve: boolean) => void) => callback(false));
jest.mock('@hooks/useConfirmApproveReportViolations', () => () => jest.fn());
jest.mock('@hooks/usePaginatedReportActions', () => () => ({reportActions: []}));
jest.mock('@hooks/useTransactionsAndViolationsForReport', () => () => ({transactions: {transaction1: mockTransaction}, violations: {}}));
jest.mock('@hooks/useSelectedTransactionsActions', () => jest.fn(() => ({options: []})));
jest.mock('@libs/actions/Search', () => ({queueExportSearchWithTemplate: jest.fn()}));
jest.mock('@hooks/useSelectionModePayment', () => () => ({hasPayInSelectionMode: false, kycWallRef: {current: null}, paymentSubMenuItems: []}));
jest.mock('@libs/ReportPrimaryActionUtils', () => ({getReportPrimaryAction: () => 'submit'}));
jest.mock('@libs/ReportSecondaryActionUtils', () => ({getSecondaryReportActions: () => []}));
jest.mock('@libs/ReportUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/ReportUtils'),
    canIOUBePaid: () => false,
    hasHeldExpensesFromTransactions: () => false,
    hasOnlyHeldExpenses: () => false,
    shouldBlockSubmitDueToDeletedWorkspace: () => false,
    shouldBlockSubmitDueToPreventSelfApproval: () => false,
    shouldBlockSubmitDueToStrictPolicyRules: () => false,
    shouldShowMarkAsDone: () => false,
}));
jest.mock('@libs/actions/IOU/ReportWorkflow', () => ({submitReport: jest.fn()}));

describe('SelectionToolbar bulk actions on a Submit workspace', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(useOnyx).mockImplementation((key) => {
            if (key === `${ONYXKEYS.COLLECTION.REPORT}report1`) {
                return [report, {status: 'loaded'}];
            }
            if (key === `${ONYXKEYS.COLLECTION.POLICY}policy1`) {
                return [policy, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });
    });

    it.each([undefined, policy.id])('exports selected expenses with the template policy ID %s', (policyID) => {
        // Given an expense selected on a workspace report
        render(
            <SelectionToolbar
                reportID="report1"
                transactions={[mockTransaction]}
                reportActions={[]}
            />,
        );
        const actions = jest.mocked(useSelectedTransactionsActions).mock.calls.at(-1)?.[0];

        // When the user picks a personal or workspace layout from the bulk export menu
        act(() => actions?.beginExportWithTemplate('layout', CONST.EXPORT_TEMPLATE_TYPES.IN_APP, [mockTransaction.transactionID], 'Tax ledger', policyID));

        // Then only workspace layouts should be looked up under the policy
        expect(queueExportSearchWithTemplate).toHaveBeenCalledWith(
            expect.objectContaining({templateName: 'layout', reportIDList: [report.reportID], transactionIDList: [mockTransaction.transactionID], policyID}),
            true,
        );
    });

    it('opens the submit-to popover against the bulk bar and clears selection only after success', async () => {
        // Given the only expense is selected on a Submit workspace and the real toolbar owns the popover scope
        render(
            <SelectionToolbar
                reportID="report1"
                transactions={[mockTransaction]}
                reportActions={[]}
            />,
        );
        const submitOption = jest
            .mocked(BulkActionBar)
            .mock.calls.at(-1)?.[0]
            .options.find((option) => option.value === CONST.REPORT.PRIMARY_ACTIONS.SUBMIT);
        expect(submitOption).toBeDefined();

        // When bulk Submit goes through the real report-action and lifecycle hooks
        act(() => submitOption?.onSelected?.());

        // Then, once the menu it was picked from has hidden, it reaches the provider's opener, with the same anchor as the KYC wall, rather than submitting silently
        await waitFor(() => expect(mockOpenPopover).toHaveBeenCalledTimes(1));
        expect(mockSubmitToAnchorRef.current).not.toBeNull();
        expect(mockSubmitToAnchorRef.current === mockKYCButtonRef.current).toBe(true);
        expect(submitReport).not.toHaveBeenCalled();
        expect(mockClearSelection).not.toHaveBeenCalled();

        // When choosing a submit-to recipient completes the submission
        act(() => mockOpenPopover.mock.calls.at(-1)?.[0]?.onSubmitSuccess?.());

        // Then selection is cleared only after that successful submission
        expect(mockClearSelection).toHaveBeenCalledWith(true);
    });
});
