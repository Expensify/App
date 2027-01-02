/** Search's bulk Unapprove action. */
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import {useSearchSelectionActions} from '@components/Search/SearchContext';
import type {SearchQueryJSON, SelectedReports, SelectedTransactions} from '@components/Search/types';

import {canQueueBulkAction} from '@libs/actions/BulkAction';
import {unapproveExpenseReport} from '@libs/actions/IOU/ReportWorkflow';
import {
    getPolicyFromSearchSnapshot,
    getReportActionsFromSearchSnapshot,
    getReportFromSearchSnapshot,
    getSearchUnapproveOnyxData,
    queueBulkUnapproveReports,
    queueBulkUnapproveSelectedReports,
} from '@libs/actions/Search';
import {isBillReport} from '@libs/BillUtils';
import Log from '@libs/Log';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {hasAccountingConnections} from '@libs/PolicyUtils';
import {isUnapproveAction} from '@libs/ReportSecondaryActionUtils';
import {hasViolations as hasViolationsReportUtils, isExported} from '@libs/ReportUtils';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {getAllMatchingReportQuery, serializeQueryJSONForBackend} from '@libs/SearchQueryUtils';
import showConfirmModalAfterMoreMenuDismiss from '@libs/showConfirmModalAfterMoreMenuDismiss';
import playSound, {SOUNDS} from '@libs/Sound';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportActions} from '@src/types/onyx';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

import type {OnyxCollection} from 'react-native-onyx';

import {isActingAsDelegateSelector} from '@selectors/Account';
import {isTrackIntentUserSelector} from '@selectors/Onboarding';

import useConfirmModal from './useConfirmModal';
import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import usePaymentContext from './usePaymentContext';
import usePermissions from './usePermissions';

type UseBulkUnapproveActionParams = {
    queryJSON: SearchQueryJSON | undefined;
    selectedReports: SelectedReports[];
    areAllMatchingItemsSelected: boolean;
    /** True when the search response says more reports match than are loaded, so their export status is unknown */
    hasUnloadedMatchingReports: boolean;
    excludedTransactions: SelectedTransactions;
    searchData: SearchResultDataType | undefined;
    currentSearchKey: SearchKey | undefined;
    allReports: OnyxCollection<Report>;
    allReportActions: OnyxCollection<ReportActions>;
    policies: OnyxCollection<Policy>;
};

/**
 * Unapprove bulk action for Search. Decides which selected reports the user can unapprove and unapproves them,
 * in one request for the selected reports or for every report matching the search when "Select all" is checked. A single
 * report, a selection with a bill, an offline selection, or one a copilot unapproves goes report by report, so it changes right away.
 */
function useBulkUnapproveAction({
    queryJSON,
    selectedReports,
    areAllMatchingItemsSelected,
    hasUnloadedMatchingReports,
    excludedTransactions,
    searchData,
    currentSearchKey,
    allReports,
    allReportActions,
    policies,
}: UseBulkUnapproveActionParams) {
    const {translate} = useLocalize();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const {showConfirmModal} = useConfirmModal();
    const {accountID, email, login: currentUserLogin} = useCurrentUserPersonalDetails();
    const {delegateAccountID} = usePaymentContext();
    const [isActingAsDelegate = false] = useOnyx(ONYXKEYS.ACCOUNT, {selector: isActingAsDelegateSelector});
    const {isBetaEnabled} = usePermissions();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    // Search rows carry no unapprove action, so each selected report is checked with the rule the report's More menu uses.
    const canUnapproveSelectedReport = (selectedReport: SelectedReports) => {
        const report = getReportFromSearchSnapshot(selectedReport.reportID, searchData, allReports);
        if (!report) {
            return false;
        }
        const policy = getPolicyFromSearchSnapshot(report.policyID, searchData, policies);
        return isUnapproveAction(currentUserLogin ?? '', accountID, report, policy);
    };

    const unapproveSelectedReports = async () => {
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return;
        }

        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }

        if (!queryJSON?.hash) {
            return;
        }
        const {hash} = queryJSON;

        const uniqueReportIDs = [...new Set(selectedReports.map((report) => report.reportID).filter((reportID): reportID is string => !!reportID))];

        // Unapproving an exported report can leave it out of sync with the accounting integration, so ask first.
        // "Select all" also covers reports that are not loaded, so their export status is unknown. Warn whenever any workspace could have exported them.
        const mayIncludeUnloadedExportedReports =
            areAllMatchingItemsSelected && hasUnloadedMatchingReports && Object.values(policies ?? {}).some((policy) => hasAccountingConnections(policy));
        const exportedReportCount = mayIncludeUnloadedExportedReports
            ? 0
            : uniqueReportIDs.filter((reportID) =>
                  isExported(getReportActionsFromSearchSnapshot(reportID, searchData, allReportActions), getReportFromSearchSnapshot(reportID, searchData, allReports)),
              ).length;
        if (exportedReportCount > 0 || mayIncludeUnloadedExportedReports) {
            const result = await showConfirmModalAfterMoreMenuDismiss(showConfirmModal, {
                title: translate('search.bulkActions.unapprove'),
                prompt: mayIncludeUnloadedExportedReports
                    ? translate('search.bulkActions.unapproveMayIncludeExportedReportsWarning')
                    : translate('search.bulkActions.unapproveExportedReportsWarning', {count: exportedReportCount}),
                confirmText: translate('search.bulkActions.unapprove'),
                cancelText: translate('common.cancel'),
                buttonVariant: CONST.BUTTON_VARIANT.DANGER,
            });
            if (result.action !== ModalActions.CONFIRM) {
                return;
            }
        }

        // "Select all" can cover more reports than are loaded, so hand the search query to the backend to unapprove every match.
        if (areAllMatchingItemsSelected) {
            const allMatchingQuery = getAllMatchingReportQuery(queryJSON, excludedTransactions);
            if (!allMatchingQuery) {
                Log.info('[BulkUnapprove] Dropping bulk unapprove: report exclusion has no reportID');
                return;
            }
            queueBulkUnapproveReports(serializeQueryJSONForBackend(allMatchingQuery));
            playSound(SOUNDS.SUCCESS);
            clearSelectedTransactions();
            return;
        }

        // The backend's bulk unapprove doesn't cover bills, so a selection with one is unapproved report by report.
        const hasSelectedBill = uniqueReportIDs.some((reportID) => isBillReport(getReportFromSearchSnapshot(reportID, searchData, allReports)));
        if (!hasSelectedBill && canQueueBulkAction(uniqueReportIDs.length, isActingAsDelegate)) {
            queueBulkUnapproveSelectedReports(uniqueReportIDs);
            playSound(SOUNDS.SUCCESS);
            clearSelectedTransactions();
            return;
        }

        const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);

        let unapprovedReportCount = 0;
        for (const reportID of uniqueReportIDs) {
            const expenseReport = getReportFromSearchSnapshot(reportID, searchData, allReports);
            if (!expenseReport) {
                Log.info('[BulkUnapprove] Skipping report: expense report not found in the search snapshot or Onyx', false, {reportID});
                continue;
            }

            const reportPolicy = getPolicyFromSearchSnapshot(expenseReport.policyID, searchData, policies);
            const hasViolations = hasViolationsReportUtils(reportID, allTransactionViolations, accountID, email ?? '');
            unapproveExpenseReport({
                expenseReport,
                policy: reportPolicy,
                currentUserAccountIDParam: accountID,
                currentUserEmailParam: email ?? '',
                hasViolations,
                isASAPSubmitBetaEnabled,
                delegateAccountID,
                isTrackIntentUser,
                getCurrencyDecimals,
                rules,
                additionalOnyxData: getSearchUnapproveOnyxData(hash, reportID, searchData?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`], currentSearchKey),
            });
            unapprovedReportCount += 1;
        }

        if (unapprovedReportCount > 0) {
            playSound(SOUNDS.SUCCESS);
            TransitionTracker.runAfterTransitions({
                callback: () => {
                    clearSelectedTransactions();
                },
            });
        }
    };

    return {canUnapproveSelectedReport, unapproveSelectedReports};
}

export default useBulkUnapproveAction;
