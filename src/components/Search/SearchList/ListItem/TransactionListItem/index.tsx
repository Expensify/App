import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import {
    ReportSubmitToPopoverAnchor,
    SEARCH_REPORT_SUBMIT_TO_POPOVER_ANCHOR_ALIGNMENT,
    useOpenReportSubmitToPopover,
    useSearchSubmitPopoverGuard,
} from '@components/ReportSubmitToPopoverAnchor';
import useIsSearchRowFocused from '@components/Search/hooks/useIsSearchRowFocused';
import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';
import type {SearchListItem, TransactionListItemProps, TransactionListItemType} from '@components/Search/SearchList/ListItem/types';
import useLiveRowCapabilities from '@components/Search/SearchList/ListItem/useLiveRowCapabilities';

import useConfirmModal from '@hooks/useConfirmModal';
import useConfirmSubmitViolations from '@hooks/useConfirmSubmitViolations';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDistanceRateOriginalPolicy from '@hooks/useDistanceRateOriginalPolicy';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {useReportPaymentContext} from '@hooks/usePaymentContext';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSearchActionPress from '@hooks/useSearchActionPress';
import useStableReference from '@hooks/useStableReference';

import {handleActionButtonPress as handleActionButtonPressUtil} from '@libs/actions/Search';
import {syncMissingAttendeesViolation} from '@libs/AttendeeUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getDistanceRateCustomUnitRate, isAttendeeTrackingEnabled} from '@libs/PolicyUtils';
import {getOriginalMessage, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {isInvoiceReport, shouldShowMarkAsDone} from '@libs/ReportUtils';
import {isTransactionListItemType} from '@libs/SearchUIUtils';
import {
    getAttendees,
    isDeletedTransaction as isDeletedTransactionUtil,
    isDistanceRequest,
    isViolationDismissed,
    mergeProhibitedViolations,
    shouldShowAttendees,
    shouldShowViolation,
    showSubmitBlockModal,
} from '@libs/TransactionUtils';
import {syncCustomUnitOutOfPolicyViolation} from '@libs/Violations/ViolationsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {loginSelector} from '@src/selectors/PersonalDetails';
import {searchRowReportSelector} from '@src/selectors/Report';
import {isActionLoadingSelector} from '@src/selectors/ReportMetaData';
import type {Policy, Report, ReportAction, SearchResults, TransactionViolations} from '@src/types/onyx';
import type {TransactionViolation} from '@src/types/onyx/TransactionViolation';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {deepEqual} from 'fast-equals';
// NOTE: The narrow-layout rendering of this component has a static twin in
// SearchStaticList (src/components/Search/SearchStaticList.tsx) used for fast
// perceived performance. If you change the narrow-layout UI here, verify the
// static version still looks visually identical.
import React, {useEffect, useRef} from 'react';
// Use the original useOnyx hook to get the real-time data from Onyx and not from the snapshot
// eslint-disable-next-line no-restricted-imports
import {useOnyx as useOnyxWithoutSnapshots} from 'react-native-onyx';

import TransactionListItemNarrow from './TransactionListItemNarrow';
import TransactionListItemWide from './TransactionListItemWide';

type TransactionListItemRowProps = Omit<TransactionListItemProps<SearchListItem>, 'item'> & {item: TransactionListItemType};

/** What a row shows from the search results. */
type RowSearchData = {
    /** The row's item with its actions refreshed from live Onyx data. */
    liveTransactionItem: TransactionListItemType;
    snapshotReport: OnyxEntry<Report>;
    snapshotPolicy: OnyxEntry<Policy>;
    snapshotChatReport: OnyxEntry<Report>;
    snapshotViolations: OnyxEntry<TransactionViolations>;
    reportActions: ReportAction[];
};

type TransactionListItemInnerProps = TransactionListItemRowProps & {
    rowSearchData: RowSearchData;

    /** Returns the full search results, which the action button needs only when it is pressed. */
    getSearchData: () => SearchResults['data'] | undefined;
};

/** Every expense in a report adds an action to it, so without this a change to one expense re-renders the report's other rows. */
function isActionForExpenseRow(action: ReportAction, transactionID: string): boolean {
    const actionTransactionID = isMoneyRequestAction(action) ? getOriginalMessage(action)?.IOUTransactionID : undefined;
    return !actionTransactionID || actionTransactionID === transactionID;
}

function TransactionListItem({item, ...props}: TransactionListItemProps<SearchListItem>) {
    // The expense list only renders expense rows here. Any other row has no expense to show.
    if (!isTransactionListItemType(item)) {
        return null;
    }
    return (
        <TransactionListItemWithSearchData
            {...props}
            item={item}
        />
    );
}

/**
 * Every write to the search results re-renders this, so it only picks this row's data and the row re-renders when that changes.
 * The props are passed on by name because a rest object is new on every render, which would re-render the row each time.
 */
function TransactionListItemWithSearchData({
    item,
    showTooltip,
    isDisabled,
    canSelectMultiple,
    onSelectRow,
    onSelectionButtonPress,
    onFocus,
    onLongPressRow,
    shouldSyncFocus,
    columns,
    isLoading,
    nonPersonalAndWorkspaceCards,
    lastPaymentMethod,
    personalPolicyID,
    isLastItem,
    isFirstItem,
    userBillingGracePeriodEnds,
    ownerBillingGracePeriodEnd,
    onUndelete,
}: TransactionListItemRowProps) {
    const {currentSearchResults} = useSearchResultsContext();
    const searchData = currentSearchResults?.data;
    const {reportID, transactionID} = item;

    const allReportActions = Object.values(searchData?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] ?? {});
    const liveTransactionItem = useLiveRowCapabilities<TransactionListItemType>({
        item,
        reportID,
        itemKey: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
        snapshotData: searchData,
        snapshotActions: allReportActions,
        enabled: !!searchData,
    });

    const report = searchData?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    const chatReportID = report?.chatReportID ?? report?.parentReportID;
    const rowSearchData = useStableReference<RowSearchData>(
        {
            liveTransactionItem,
            snapshotReport: searchRowReportSelector(report),
            snapshotPolicy: searchData?.[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID || item.report?.policyID}`],
            snapshotChatReport: searchRowReportSelector(chatReportID ? searchData?.[`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`] : undefined),
            snapshotViolations: searchData?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`],
            reportActions: allReportActions.filter((action) => isActionForExpenseRow(action, transactionID)),
        },
        deepEqual,
    );

    const searchDataRef = useRef(searchData);
    useEffect(() => {
        searchDataRef.current = searchData;
    }, [searchData]);
    const getSearchData = () => searchDataRef.current;

    return (
        <ReportSubmitToPopoverAnchor
            reportID={reportID}
            anchorAlignment={SEARCH_REPORT_SUBMIT_TO_POPOVER_ANCHOR_ALIGNMENT}
        >
            <TransactionListItemInner
                item={item}
                showTooltip={showTooltip}
                isDisabled={isDisabled}
                canSelectMultiple={canSelectMultiple}
                onSelectRow={onSelectRow}
                onSelectionButtonPress={onSelectionButtonPress}
                onFocus={onFocus}
                onLongPressRow={onLongPressRow}
                shouldSyncFocus={shouldSyncFocus}
                columns={columns}
                isLoading={isLoading}
                nonPersonalAndWorkspaceCards={nonPersonalAndWorkspaceCards}
                lastPaymentMethod={lastPaymentMethod}
                personalPolicyID={personalPolicyID}
                isLastItem={isLastItem}
                isFirstItem={isFirstItem}
                userBillingGracePeriodEnds={userBillingGracePeriodEnds}
                ownerBillingGracePeriodEnd={ownerBillingGracePeriodEnd}
                onUndelete={onUndelete}
                rowSearchData={rowSearchData}
                getSearchData={getSearchData}
            />
        </ReportSubmitToPopoverAnchor>
    );
}

function TransactionListItemInner({
    item,
    showTooltip,
    isDisabled,
    canSelectMultiple,
    onSelectRow,
    onSelectionButtonPress,
    onFocus,
    onLongPressRow,
    shouldSyncFocus,
    columns,
    isLoading,
    nonPersonalAndWorkspaceCards,
    lastPaymentMethod,
    personalPolicyID,
    isLastItem,
    isFirstItem,
    userBillingGracePeriodEnds,
    ownerBillingGracePeriodEnd,
    onUndelete,
    rowSearchData,
    getSearchData,
}: TransactionListItemInnerProps) {
    const {liveTransactionItem, snapshotViolations, snapshotChatReport, reportActions} = rowSearchData;
    const isFocused = useIsSearchRowFocused(item.keyForList);
    const transactionItem = item;
    const isDeletedTransaction = isDeletedTransactionUtil(transactionItem);

    const {isLargeScreenWidth} = useResponsiveLayout();
    const {isOffline} = useNetwork();
    const {currentSearchHash, currentSearchKey} = useSearchQueryContext();
    // The expense's report may not be in the snapshot yet (e.g. created offline), so this falls back to {}, which is not a full Report.
    // handleActionButtonPressUtil and its submit and pay helpers take a full Report, so the honest type needs those helpers retyped first.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const snapshotReport = (rowSearchData.snapshotReport ?? {}) as Report;

    const [isActionLoading] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${transactionItem.reportID}`, {selector: isActionLoadingSelector});
    const [activePolicyIDFromOnyx] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);

    const {policyForMovingExpensesID, policyForMovingExpenses} = usePolicyForMovingExpenses();
    // Derived here (from this row's own live policy data) rather than drilled from the Search screen,
    // so the screen does not re-render every row when the moving policy changes.
    const isAttendeesEnabledForMovingPolicy = shouldShowAttendees(CONST.IOU.TYPE.SUBMIT, policyForMovingExpenses);

    // Use moving-expense policy as final fallback for SelfDM tracking expenses.
    // NOTE: Using || instead of ?? to treat empty string "" as falsy
    const explicitPolicyID = snapshotReport?.policyID || transactionItem.report?.policyID;
    let policyID = explicitPolicyID || activePolicyIDFromOnyx;
    if (!policyID && transactionItem.reportID === CONST.REPORT.UNREPORTED_REPORT_ID) {
        policyID = policyForMovingExpensesID;
    }
    const [parentPolicy] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(policyID)}`);
    // Like snapshotReport: a policy not in the snapshot is {}, but handleActionButtonPressUtil takes snapshotPolicy as a full Policy.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const snapshotPolicy = (rowSearchData.snapshotPolicy ?? {}) as Policy;

    // Fetch policy categories directly from Onyx since they are not included in the search snapshot
    const [policyCategories] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${getNonEmptyStringOnyxID(policyID)}`);
    // Fetch policy tags directly from Onyx (not in the snapshot) so the Tag GL code cell can resolve.
    const [policyTagLists] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(policyID)}`);

    const [parentReport] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transactionItem.reportID)}`, {selector: searchRowReportSelector});
    const [submitterLogin] = usePersonalDetail(transactionItem?.report?.ownerAccountID, loginSelector);
    const [transaction] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transactionItem.transactionID)}`);
    const transactionViolationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${getNonEmptyStringOnyxID(transactionItem.transactionID)}` as const;
    const [liveTransactionViolations] = useOnyxWithoutSnapshots(transactionViolationsKey);
    // Fall back to the search snapshot when the violations aren't in live Onyx yet (e.g. the expense was never opened),
    // otherwise the row hides violations the Search API already returned
    const transactionViolationsForRow = liveTransactionViolations ?? snapshotViolations;
    const allViolations: OnyxCollection<TransactionViolations> = {[transactionViolationsKey]: transactionViolationsForRow};
    const currentUserDetails = useCurrentUserPersonalDetails();
    const chatReportID = snapshotReport?.chatReportID ?? snapshotReport?.parentReportID;
    const [parentChatReport] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(chatReportID)}`);
    // Fall back to the search snapshot when the chat report isn't in live Onyx yet (e.g. offline or not fetched),
    // matching the grouped-report path in ReportListItemHeader so the Pay flow can still resolve the chat report.
    const chatReport = parentChatReport ?? snapshotChatReport;
    const [chatReportActions] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(chatReport?.reportID ?? chatReportID)}`);
    const {currentUserAccountID, currentUserLogin, isASAPSubmitBetaEnabled, isWiseReimbursementsBetaEnabled, activePolicy, chatReportPolicy, delegateAccountID} = useReportPaymentContext({
        chatReportPolicyID: chatReport?.policyID,
    });
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();

    // Prefer live Onyx policy data over snapshot to ensure fresh policy settings
    // like isAttendeeTrackingEnabled is not missing
    // Use snapshotReport/snapshotPolicy as fallbacks to fix offline issues where
    // newly created reports aren't in the search snapshot yet
    const policyForViolations = parentPolicy ?? snapshotPolicy;
    const rowPolicy = parentPolicy || snapshotPolicy.id || transactionItem.policy ? {...transactionItem.policy, ...snapshotPolicy, ...parentPolicy} : undefined;
    const reportForViolations = parentReport ?? snapshotReport;
    const shouldShowMarkAsDoneCopy = shouldShowMarkAsDone({
        policy: rowPolicy ?? liveTransactionItem.policy,
        report: liveTransactionItem.report,
        isTrackIntentUser,
        rules,
    });
    const liveTransaction = transaction ?? transactionItem;
    const customUnitRateID = isDistanceRequest(liveTransaction) ? liveTransaction.comment?.customUnit?.customUnitRateID : undefined;
    const shouldLookupDistancePolicy = !!customUnitRateID && !getDistanceRateCustomUnitRate(policyForViolations, customUnitRateID);
    const distanceOriginalPolicy = useDistanceRateOriginalPolicy(customUnitRateID, shouldLookupDistancePolicy);

    const onyxViolations = (transactionViolationsForRow ?? []).filter(
        (violation: TransactionViolation) =>
            !isViolationDismissed(transactionItem, violation, currentUserDetails.email ?? '', currentUserDetails.accountID, reportForViolations, submitterLogin, policyForViolations) &&
            shouldShowViolation(reportForViolations, policyForViolations, violation.name, currentUserDetails.email ?? '', currentUserDetails.accountID, false, transactionItem),
    );

    const isInvoice = isInvoiceReport(reportForViolations) || reportForViolations.type === CONST.REPORT.TYPE.INVOICE;
    // Sync missingAttendees violation with current policy category settings (can be removed later when BE handles this)
    // Use live transaction data (attendees, category) to ensure we check against current state, not stale snapshot
    const attendeeOnyxViolations = syncMissingAttendeesViolation(
        onyxViolations,
        policyCategories,
        transaction?.category ?? transactionItem.category ?? '',
        getAttendees(transaction ?? transactionItem),
        submitterLogin,
        isAttendeeTrackingEnabled(policyForViolations),
        policyForViolations?.type === CONST.POLICY.TYPE.CORPORATE,
        isInvoice,
    );

    const rateOnyxViolations = syncCustomUnitOutOfPolicyViolation(attendeeOnyxViolations, liveTransaction, policyForViolations, distanceOriginalPolicy);

    const transactionViolations = mergeProhibitedViolations(rateOnyxViolations);

    const filteredViolationsCollection: OnyxCollection<TransactionViolations> = {[transactionViolationsKey]: transactionViolations};
    const confirmSubmitReportViolations = useConfirmSubmitViolations({
        report: reportForViolations,
        policy: policyForViolations,
        shouldShowMarkAsDoneCopy,
        transactions: [transaction],
        violationsCollection: filteredViolationsCollection,
    });

    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const {translate} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const {showConfirmModal} = useConfirmModal();
    const openReportSubmitToPopover = useOpenReportSubmitToPopover();
    const {shouldDisableSearchSubmitPress} = useSearchSubmitPopoverGuard();
    const beginSearchActionPress = useSearchActionPress();

    const handleActionButtonPress = async (event?: Parameters<typeof onSelectRow>[2]) => {
        const pressTimeInputs = await beginSearchActionPress(liveTransactionItem.action);
        if (!pressTimeInputs) {
            return;
        }
        const searchData = getSearchData();
        handleActionButtonPressUtil({
            isASAPSubmitBetaEnabled,
            isWiseReimbursementsBetaEnabled,
            getCurrencyDecimals,
            hash: currentSearchHash,
            item: liveTransactionItem,
            goToItem: () => onSelectRow(item, true, event),
            policyID: explicitPolicyID,
            // The full report, since a failed action puts back its next step.
            snapshotReport: searchData?.[`${ONYXKEYS.COLLECTION.REPORT}${transactionItem.reportID}`] ?? snapshotReport,
            snapshotPolicy,
            submitterLogin,
            policy: parentPolicy,
            lastPaymentMethod,
            userBillingGracePeriodEnds,
            currentSearchKey,
            isDelegateAccessRestricted,
            onDelegateAccessRestricted: showDelegateNoAccessModal,
            isAccountLocked,
            onAccountLocked: showLockedAccountModal,
            personalPolicyID,
            ownerBillingGracePeriodEnd,
            onUndelete: () => onUndelete?.(transactionItem),
            openReportSubmitToPopover,
            onSubmitBlock: (submitBlockReason) => showSubmitBlockModal(submitBlockReason, showConfirmModal, translate, shouldShowMarkAsDoneCopy),
            confirmSubmitReportViolations,
            // Transaction rows cannot approve reports; do not initialize a report approval hook for each row.
            confirmApproveReportViolations: () => undefined,
            currentUserAccountID,
            currentUserLogin,
            activePolicy,
            chatReport,
            chatReportPolicy,
            searchData,
            chatReportActions,
            delegateAccountID,
            isTrackIntentUser,
            allViolations,
            rules,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            ...pressTimeInputs,
        });
    };

    const sharedProps = {
        item: liveTransactionItem,
        isDeletedTransaction,
        isFocused,
        showTooltip,
        isDisabled,
        canSelectMultiple,
        onSelectRow,
        onCheckboxPress: onSelectionButtonPress,
        onFocus,
        onLongPressRow,
        shouldSyncFocus,
        columns,
        isLoading,
        // Queued actions cannot complete offline, so hide their spinner but keep the Onyx flag for Search row retention.
        isActionLoading: !isOffline && isActionLoading,
        transactionViolations,
        handleActionButtonPress,
        shouldDisableActionPointerEvents: shouldDisableSearchSubmitPress,
        reportActions,
        policyCategories,
        policyTagLists,
        rowPolicy,
        nonPersonalAndWorkspaceCards,
        isAttendeesEnabledForMovingPolicy,
        chatReport,
    };

    if (!isLargeScreenWidth) {
        return (
            <TransactionListItemNarrow
                {...sharedProps}
                isLastItem={isLastItem}
                isFirstItem={isFirstItem}
            />
        );
    }

    return (
        <TransactionListItemWide
            {...sharedProps}
            isLastItem={isLastItem}
            currentSearchHash={currentSearchHash}
        />
    );
}

export default TransactionListItem;
