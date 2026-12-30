/** Selecting Report history in the report More menu opens the history of the report the menu belongs to. */
import {render} from '@testing-library/react-native';

import MoneyReportHeaderSecondaryActions from '@components/MoneyReportHeaderActions/MoneyReportHeaderSecondaryActions';
import MoneyReportHeaderKYCDropdown from '@components/MoneyReportHeaderKYCDropdown';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import type ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report} from '@src/types/onyx';

import React from 'react';

const REPORT_ID = '5001';
const POLICY_ID = 'policy5001';

let mockReport: Partial<Report> | undefined;
let mockPolicy: Partial<Policy> | undefined;
let mockIsInSidePanel = false;
let mockSecondaryActions: string[] = [];
let mockActiveRoute = '';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useRoute: () => ({params: {}}),
    useIsFocused: () => true,
}));
jest.mock('@components/MoneyReportHeaderKYCDropdown', () => jest.fn(() => null));
jest.mock(
    '@components/NavigationDeferredMount',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/ReportSubmitToPopoverAnchor', () => ({ReportSubmitToPopoverAnchor: ({children}: {children: React.ReactNode}) => children}));
jest.mock('@libs/ReportSecondaryActionUtils', () => ({getSecondaryReportActions: () => mockSecondaryActions}));
jest.mock('@libs/Navigation/Navigation');
jest.mock('@libs/Navigation/helpers/getActiveRoute', () => () => mockActiveRoute);
jest.mock('@components/DelegateNoAccessModalProvider', () => ({useDelegateNoAccessState: () => ({}), useDelegateNoAccessActions: () => ({})}));
jest.mock('@components/KYCWall/KYCWallContext', () => ({KYCWallContext: {}}));
jest.mock('@components/MoneyReportHeaderModalsContext', () => ({useMoneyReportHeaderModals: () => ({})}));
jest.mock('@components/PaymentAnimationsContext', () => ({usePaymentAnimationsContext: () => ({})}));
jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({}),
    useSearchResultsContext: () => ({}),
    useSearchSelectionContext: () => ({selectedTransactionIDs: []}),
    useSearchSelectionActions: () => ({clearSelectedTransactions: jest.fn()}),
}));
jest.mock('@components/MoneyReportTransactionThreadContext', () => ({useMoneyReportTransactionThread: () => ({})}));
jest.mock('@hooks/useOnyx', () => (key: string) => {
    const {default: ONYX_KEYS} = jest.requireActual<{default: typeof ONYXKEYS}>('@src/ONYXKEYS');
    if (key === `${ONYX_KEYS.COLLECTION.REPORT}${mockReport?.reportID}`) {
        return [mockReport];
    }
    if (key === `${ONYX_KEYS.COLLECTION.POLICY}${mockPolicy?.id}`) {
        return [mockPolicy];
    }
    return [undefined];
});
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, localeCompare: () => 0}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1, login: 'member@test.com', email: 'member@test.com', displayName: 'Member'}));
jest.mock('@hooks/useStrictPolicyRules', () => () => ({areStrictPolicyRulesEnabled: false}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/useTransactionsAndViolationsForReport', () => () => ({transactions: {}, violations: {}}));
jest.mock('@hooks/usePaginatedReportActions', () => () => ({reportActions: []}));
jest.mock('@hooks/usePersonalDetails', () => ({usePersonalDetail: () => [undefined], usePersonalDetailsByIDs: () => []}));
jest.mock('@hooks/useExpenseActions', () => () => ({actions: {}, handleOptionsMenuHide: jest.fn(), isDuplicateReportActive: false, wasDuplicateReportTriggeredRef: {current: false}}));
jest.mock('@hooks/useExportActions', () => () => ({exportActionEntries: {}}));
jest.mock('@hooks/useHoldRejectActions', () => () => ({}));
jest.mock('@hooks/useLifecycleActions', () => () => ({actions: {}, confirmApproval: jest.fn()}));
jest.mock('@hooks/useShareActions', () => () => ({}));
jest.mock('@hooks/usePolicy', () => () => undefined);
jest.mock('@hooks/usePolicyApprovalRules', () => () => ({}));
jest.mock('@hooks/useReportBankPaySkippedModal', () => () => ({isBankPayBlocked: false, showReportBankPaySkippedModal: jest.fn()}));
jest.mock('@hooks/useParticipantsInvoiceReport', () => () => undefined);
jest.mock('@hooks/usePayChatReportActions', () => () => jest.fn());
jest.mock('@hooks/usePaymentOptions', () => () => []);
jest.mock('@hooks/useOutstandingReportsByPolicyID', () => () => ({}));
jest.mock('@hooks/useReportIsArchived', () => () => false);
jest.mock('@hooks/useVerifyAccountAndResume', () => () => ({isUserValidated: true, verifyAccountAndResume: jest.fn()}));
jest.mock('@hooks/useActiveAdminPolicies', () => () => []);
jest.mock('@hooks/useDelegateAccountID', () => () => undefined);
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => false}));
jest.mock('@hooks/useSingleExpenseReportView', () => () => ({singleExpenseReportView: undefined, isSingleExpenseTableViewEnabled: false, shouldUseSingleExpenseTableView: false}));
jest.mock('@hooks/useResponsiveLayout', () => () => ({isMediumScreenWidth: false, shouldUseNarrowLayout: false}));
jest.mock('@hooks/useShouldDisplayButtonsInSeparateLine', () => () => false);
jest.mock('@hooks/useSearchShouldCalculateTotals', () => () => false);
jest.mock('@hooks/useShouldReturnTripRooms', () => () => false);
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: () => ({getCurrencyDecimals: () => 2, convertToDisplayString: () => '0'})}));
jest.mock('@hooks/useLastWorkspaceNumber', () => () => 1);
jest.mock('@hooks/usePersonalDetailByLogin', () => ({useGetPersonalDetailsByLogin: () => () => undefined}));
jest.mock('@hooks/useIsInSidePanel', () => () => mockIsInSidePanel);
jest.mock('@hooks/useTheme', () => () => ({}));
jest.mock('@hooks/useThemeStyles', () => () => new Proxy({}, {get: () => ({})}));
jest.mock('@hooks/useStyleUtils', () => () => new Proxy({}, {get: () => () => ({})}));

/** Renders the More menu and selects its Report history item. */
function selectReportHistory() {
    render(
        <MoneyReportHeaderSecondaryActions
            reportID={REPORT_ID}
            primaryAction=""
        />,
    );
    const dropdownProps = jest.mocked(MoneyReportHeaderKYCDropdown).mock.calls.at(-1)?.[0];
    dropdownProps?.applicableSecondaryActions.find((action) => action.value === CONST.REPORT.SECONDARY_ACTIONS.REPORT_HISTORY)?.onSelected?.();
}

describe('MoneyReportHeaderSecondaryActions Report history', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockReport = {reportID: REPORT_ID, policyID: POLICY_ID, type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: 1, total: 100, currency: 'USD'};
        mockPolicy = {id: POLICY_ID, type: CONST.POLICY.TYPE.TEAM};
        mockSecondaryActions = [CONST.REPORT.SECONDARY_ACTIONS.REPORT_HISTORY];
        mockIsInSidePanel = false;
        mockActiveRoute = `r/${REPORT_ID}`;
    });

    it('opens the history of the report that is on screen', () => {
        // Given the report is open on its own screen
        // When Report history is selected in the More menu
        selectReportHistory();

        // Then the history page opens on top of that report
        expect(Navigation.navigate).toHaveBeenCalledWith(`r/${REPORT_ID}/history`);
    });

    it('opens the history of the side panel report, not of the screen underneath it', () => {
        // Given the report is open in the Help side panel, over another report's screen
        mockIsInSidePanel = true;
        mockActiveRoute = 'r/9999';

        // When Report history is selected in the More menu
        selectReportHistory();

        // Then the history page opens for the side panel's report
        expect(Navigation.navigate).toHaveBeenCalledWith(`r/${REPORT_ID}/history`);
    });
});
