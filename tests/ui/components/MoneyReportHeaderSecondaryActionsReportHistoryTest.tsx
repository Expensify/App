/** The report More menu offers Report history for expense and bill reports on group policies, the same reports whose Next steps bar opens it. */
import {render} from '@testing-library/react-native';

import MoneyReportHeaderSecondaryActions from '@components/MoneyReportHeaderActions/MoneyReportHeaderSecondaryActions';
import MoneyReportHeaderKYCDropdown from '@components/MoneyReportHeaderKYCDropdown';

import CONST from '@src/CONST';
import type ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report} from '@src/types/onyx';

import React from 'react';

const REPORT_ID = '5001';
const POLICY_ID = 'policy5001';

let mockReport: Partial<Report> | undefined;
let mockPolicy: Partial<Policy> | undefined;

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
jest.mock('@libs/ReportSecondaryActionUtils', () => ({getSecondaryReportActions: () => []}));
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
jest.mock('@hooks/usePersonalDetails', () => ({usePersonalDetail: () => [undefined]}));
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
jest.mock('@hooks/useIsInSidePanel', () => () => false);
jest.mock('@hooks/useTheme', () => () => ({}));
jest.mock('@hooks/useThemeStyles', () => () => new Proxy({}, {get: () => ({})}));
jest.mock('@hooks/useStyleUtils', () => () => new Proxy({}, {get: () => () => ({})}));

/** Renders the More menu and returns the actions it offered. */
function getOfferedActionValues(): string[] {
    render(
        <MoneyReportHeaderSecondaryActions
            reportID={REPORT_ID}
            primaryAction=""
        />,
    );
    const dropdownProps = jest.mocked(MoneyReportHeaderKYCDropdown).mock.calls.at(-1)?.[0];
    return (dropdownProps?.applicableSecondaryActions ?? []).map((action) => action.value);
}

describe('MoneyReportHeaderSecondaryActions Report history', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockReport = {reportID: REPORT_ID, policyID: POLICY_ID, type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: 1, total: 100, currency: 'USD'};
        mockPolicy = {id: POLICY_ID, type: CONST.POLICY.TYPE.TEAM};
    });

    it('offers Report history on an expense report of a group policy', () => {
        // Given an expense report on a group policy, the same reports whose Next steps bar opens the history
        // When the report More menu renders
        const offered = getOfferedActionValues();

        // Then the menu also offers Report history, next to the rest of the report actions
        expect(offered).toContain(CONST.REPORT.SECONDARY_ACTIONS.REPORT_HISTORY);
    });

    it('does not offer Report history on a report of a policy that has no history page', () => {
        // Given an expense report on a free Submit-plan workspace, whose Next steps bar has no history to open
        mockPolicy = {id: POLICY_ID, type: CONST.POLICY.TYPE.PERSONAL};

        // When the report More menu renders
        const offered = getOfferedActionValues();

        // Then the menu leaves Report history out
        expect(offered).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.REPORT_HISTORY);
    });
});
