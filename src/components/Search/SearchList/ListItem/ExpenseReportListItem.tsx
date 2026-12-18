import {AvatarTooltipsProvider} from '@components/Avatar/tooltips/AvatarTooltipContext';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import Icon from '@components/Icon';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import {
    ReportSubmitToPopoverRoot,
    SEARCH_REPORT_SUBMIT_TO_POPOVER_ANCHOR_ALIGNMENT,
    useOpenReportSubmitToPopover,
    useSearchSubmitPopoverGuard,
} from '@components/ReportSubmitToPopoverAnchor';
import useIsSearchRowFocused from '@components/Search/hooks/useIsSearchRowFocused';
import useSearchListItemBackgroundColor from '@components/Search/hooks/useSearchListItemBackgroundColor';
import {PinnedGroupBackgroundContext, usePinnedLineStyle} from '@components/Search/PinnedColumnsContext';
import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';
import ListItemComposed from '@components/SelectionList/ListItemComposed';
import Text from '@components/Text';

import useConfirmApproveReportViolations from '@hooks/useConfirmApproveReportViolations';
import useConfirmModal from '@hooks/useConfirmModal';
import useConfirmSubmitViolations from '@hooks/useConfirmSubmitViolations';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {useReportPaymentContext} from '@hooks/usePaymentContext';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import {useAllPersonalDetailsWithoutSnapshots} from '@hooks/usePersonalDetails';
import useReportApprovalWarningData from '@hooks/useReportApprovalWarningData';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSearchActionPress from '@hooks/useSearchActionPress';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {handleActionButtonPress} from '@libs/actions/Search';
import {syncMissingAttendeesViolation} from '@libs/AttendeeUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isAttendeeTrackingEnabled} from '@libs/PolicyUtils';
import {isInvoiceReport, isOpenExpenseReport, isProcessingReport, isReportPendingDelete, shouldShowMarkAsDone} from '@libs/ReportUtils';
import {hasVisibleViolations, isTransactionReportGroupListItemType} from '@libs/SearchUIUtils';
import shouldBreakAccessibilityGrouping from '@libs/shouldBreakAccessibilityGrouping';
import {getAttendees, isViolationDismissed, shouldShowViolation, showSubmitBlockModal} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {personalDetailsLoginSelector} from '@src/selectors/PersonalDetails';
import {isActionLoadingSelector} from '@src/selectors/ReportMetaData';
import type {Policy, Report} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {autoReportedRejectedExpenseViolationsSelector} from '@selectors/TransactionViolations';
import React from 'react';
import {View} from 'react-native';
// We need direct access to useOnyx to fetch live policy data at render time
// without triggering the wrapper's additional logic, ensuring violations
// sync immediately when category settings change
// eslint-disable-next-line no-restricted-imports
import {useOnyx as useOnyxWithoutSnapshots} from 'react-native-onyx';

import type {ExpenseReportListItemProps, ExpenseReportListItemType, SearchListItem} from './types';

import ExpenseReportListItemRow from './ExpenseReportListItemRow';
import getExpenseReportRowAccessibilityLabel from './getExpenseReportRowAccessibilityLabel';
import {useGroupCheckboxState} from './useGroupChildren';
import useLiveRowCapabilities from './useLiveRowCapabilities';
import UserInfoAndActionButtonRow from './UserInfoAndActionButtonRow';

/**
 * An expense report row in search results, showing status badge, total, and participants.
 */
function ExpenseReportListItem({item, ...props}: ExpenseReportListItemProps<SearchListItem>) {
    // The report list only renders expense report rows here. Any other row has no report to show.
    if (!isTransactionReportGroupListItemType(item)) {
        return null;
    }
    return (
        <ReportSubmitToPopoverRoot
            reportID={item.reportID}
            anchorAlignment={SEARCH_REPORT_SUBMIT_TO_POPOVER_ANCHOR_ALIGNMENT}
        >
            <ExpenseReportListItemInner
                {...props}
                item={item}
            />
        </ReportSubmitToPopoverRoot>
    );
}

type ExpenseReportPinnedGroupBackgroundProps = React.PropsWithChildren<{
    isSelected: boolean;

    isDisabled: boolean;
}>;

/** Gives the row's pinned group and avatar ring the row's own background. Reads the row's hover and focus state, which only the list item's children can. */
function ExpenseReportPinnedGroupBackground({isSelected, isDisabled, children}: ExpenseReportPinnedGroupBackgroundProps) {
    const backgroundColor = useSearchListItemBackgroundColor(isSelected, isDisabled);

    return <PinnedGroupBackgroundContext.Provider value={backgroundColor}>{children}</PinnedGroupBackgroundContext.Provider>;
}

function ExpenseReportListItemInner({
    item,
    isLoading,
    showTooltip,
    columns,
    canSelectMultiple,
    onSelectRow,
    onFocus,
    onLongPressRow,
    shouldSyncFocus,
    onSelectionButtonPress,
    lastPaymentMethod,
    personalPolicyID,
    isLastItem,
    isFirstItem,
    userBillingGracePeriodEnds,
    ownerBillingGracePeriodEnd,
}: Omit<ExpenseReportListItemProps<SearchListItem>, 'item'> & {item: ExpenseReportListItemType}) {
    const isFocused = useIsSearchRowFocused(item.keyForList);
    const reportItem = item;
    const styles = useThemeStyles();
    const {pageGutterMargin} = useLayoutSpacing();
    const StyleUtils = useStyleUtils();
    const theme = useTheme();
    /*
     * Selection for a non-empty expense report is keyed by child transaction ID, never by the report row key,
     * so the row's own key alone can never reflect it. A report is checked by its rows once it has them, and
     * by its own key only while it has none.
     */
    const {isSelectAllChecked: isSelected, isIndeterminate} = useGroupCheckboxState({
        groupKey: item.keyForList,
        groupTransactions: reportItem.transactions ?? [],
        groupCount: undefined,
    });
    // The row's `ph3` padding, which the pinned group covers and the error line starts after.
    const pinnedLineStyle = usePinnedLineStyle(styles.ph3.paddingHorizontal, isSelected);
    const {translate, dateFnsLocale} = useLocalize();
    const {getCurrencyDecimals, convertToDisplayString} = useCurrencyListActions();
    const {isLargeScreenWidth} = useResponsiveLayout();
    const {isOffline} = useNetwork();
    const {currentSearchHash, currentSearchKey} = useSearchQueryContext();
    const {currentSearchResults, currentSearchTransactionsByReportID, currentSearchViolations} = useSearchResultsContext();
    const [isActionLoading] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportItem.reportID}`, {
        selector: isActionLoadingSelector,
    });
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['DotIndicator']);
    const currentUserDetails = useCurrentUserPersonalDetails();
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();

    // Fetch live policy categories from Onyx to sync violations at render time
    const [parentPolicy] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(reportItem.policyID)}`);
    const [parentReport] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportItem.reportID)}`);
    const [policyCategories] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${getNonEmptyStringOnyxID(reportItem.policyID)}`);
    const [submitterLogin] = useAllPersonalDetailsWithoutSnapshots(personalDetailsLoginSelector(reportItem.ownerAccountID));

    const shouldShowMarkAsDoneCopy = shouldShowMarkAsDone({
        policy: parentPolicy,
        report: parentReport,
        isTrackIntentUser,
        rules,
    });

    const searchData = currentSearchResults?.data;

    // A report that is not in the snapshot yet (e.g. created offline) falls back to {}, which is not a full Report. handleActionButtonPress
    // and its submit and pay helpers in libs/actions/Search.ts take a full Report, so the honest type needs those helpers retyped first.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const snapshotReport = (searchData?.[`${ONYXKEYS.COLLECTION.REPORT}${reportItem.reportID}`] ?? {}) as Report;

    const [parentChatReport] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(snapshotReport?.chatReportID ?? reportItem.parentReportID)}`);

    const chatReportID = snapshotReport?.chatReportID ?? reportItem.parentReportID;
    const snapshotChatReport = chatReportID ? searchData?.[`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`] : undefined;

    const chatReport = parentChatReport ?? snapshotChatReport;
    const [chatReportActions] = useOnyxWithoutSnapshots(
        `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(chatReport?.reportID ?? snapshotReport?.chatReportID ?? snapshotReport.parentReportID)}`,
    );

    // Same as snapshotReport: handleActionButtonPress takes snapshotPolicy as a full Policy, but a policy missing from the snapshot is {}.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const snapshotPolicy = (searchData?.[`${ONYXKEYS.COLLECTION.POLICY}${reportItem.policyID}`] ?? {}) as Policy;

    const actionsData = searchData?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportItem.reportID}`];
    const reportActions = actionsData ? Object.values(actionsData) : [];

    const liveReportItem = useLiveRowCapabilities<ExpenseReportListItemType>({
        item: reportItem,
        reportID: reportItem.reportID,
        itemKey: `${ONYXKEYS.COLLECTION.REPORT}${reportItem.reportID}`,
        snapshotData: searchData,
        snapshotActions: reportActions,
        enabled: !!searchData,
    });

    const isDisabledCheckbox = reportItem.isDisabled ?? reportItem.isDisabledCheckbox;

    // Prefer live Onyx data over stale search snapshot for pending delete check.
    const reportForPendingDeleteCheck = parentReport ?? reportItem;
    const isPendingDelete = isReportPendingDelete(reportForPendingDeleteCheck);

    // Prefer live Onyx policy data over snapshot to ensure fresh policy settings
    // like isAttendeeTrackingEnabled is not missing
    // Use snapshotReport/snapshotPolicy as fallbacks to fix offline issues where
    // newly created reports aren't in the search snapshot yet
    const policyForViolations = parentPolicy ?? snapshotPolicy;
    const reportForViolations = parentReport ?? snapshotReport;

    // Sync missingAttendees violation at render time for each transaction in the report
    // This ensures violations show immediately when category settings change, without needing to click the row
    let hasSyncedMissingAttendeesViolation;
    if (!isAttendeeTrackingEnabled(policyForViolations)) {
        hasSyncedMissingAttendeesViolation = false;
    } else {
        const isInvoice = isInvoiceReport(reportItem) || reportItem.type === CONST.REPORT.TYPE.INVOICE;
        hasSyncedMissingAttendeesViolation = reportItem?.transactions?.some((transaction) => {
            const relevantViolations = (transaction.violations ?? []).filter(
                (violation) =>
                    !isViolationDismissed(transaction, violation, currentUserDetails.email ?? '', currentUserDetails.accountID, reportForViolations, submitterLogin, policyForViolations) &&
                    shouldShowViolation(reportForViolations, policyForViolations, violation.name, currentUserDetails.email ?? '', currentUserDetails.accountID, false, transaction),
            );
            const violations = syncMissingAttendeesViolation(
                relevantViolations,
                policyCategories,
                transaction.category ?? '',
                getAttendees(transaction),
                submitterLogin,
                isAttendeeTrackingEnabled(policyForViolations),
                policyForViolations.type === CONST.POLICY.TYPE.CORPORATE,
                isInvoice,
            );
            return violations.some((violation) => violation.name === CONST.VIOLATIONS.MISSING_ATTENDEES);
        });
    }

    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const {showConfirmModal} = useConfirmModal();
    const openReportSubmitToPopover = useOpenReportSubmitToPopover();
    const {shouldDisableSearchSubmitPress} = useSearchSubmitPopoverGuard();
    const beginSearchActionPress = useSearchActionPress();
    const snapshotTransactions = currentSearchTransactionsByReportID.get(reportItem.reportID) ?? reportItem.transactions ?? [];
    const {
        transactions: mergedReportTransactions,
        violations: approvalViolations,
        liveTransactions: liveReportTransactions,
        liveViolations: liveViolationsForSnapshotTransactions,
        filteredLiveViolations: reportViolations,
    } = useReportApprovalWarningData(reportItem.reportID, snapshotTransactions, currentSearchViolations);
    const confirmSubmitReportViolations = useConfirmSubmitViolations({
        report: reportForViolations,
        policy: policyForViolations,
        shouldShowMarkAsDoneCopy,
        transactions: liveReportTransactions,
        violationsCollection: reportViolations,
    });

    // Recompute the violations badge from live data at the row, replacing the screen-level
    // violations merge that getSections previously did. Policy comes from the live `policyForViolations`
    // (parentPolicy ?? snapshot); violations + transactions come from the report's live Onyx data.
    const liveHasVisibleViolations = hasVisibleViolations(
        reportForViolations,
        submitterLogin,
        reportViolations,
        currentUserDetails.email ?? '',
        currentUserDetails.accountID,
        liveReportTransactions,
        policyForViolations,
    );

    const confirmApproveReportViolations = useConfirmApproveReportViolations({
        report: reportForViolations,
        policy: policyForViolations,
        transactions: mergedReportTransactions,
        violationsCollection: approvalViolations,
    });
    // Approving also recomputes the chat's hasOutstandingChildRequest, which checks sibling reports' transactions for auto-reported rejected expenses.
    const [autoReportedRejectedExpenseViolations] = useOnyxWithoutSnapshots(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, {selector: autoReportedRejectedExpenseViolationsSelector});
    const {currentUserAccountID, currentUserLogin, isASAPSubmitBetaEnabled, isWiseReimbursementsBetaEnabled, activePolicy, chatReportPolicy, delegateEmail, delegateAccountID} =
        useReportPaymentContext({
            chatReportPolicyID: chatReport?.policyID,
        });

    const handleOnButtonPress = async () => {
        const pressTimeInputs = await beginSearchActionPress(liveReportItem.action);
        if (!pressTimeInputs) {
            return;
        }
        handleActionButtonPress({
            isASAPSubmitBetaEnabled,
            isWiseReimbursementsBetaEnabled,
            getCurrencyDecimals,
            hash: currentSearchHash,
            item: liveReportItem,
            goToItem: () => onSelectRow(reportItem),
            policyID: snapshotReport?.policyID || reportItem.policyID,
            snapshotReport,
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
            confirmSubmitReportViolations,
            confirmApproveReportViolations,
            ownerBillingGracePeriodEnd,
            openReportSubmitToPopover,
            onSubmitBlock: (submitBlockReason) => showSubmitBlockModal(submitBlockReason, showConfirmModal, translate, shouldShowMarkAsDoneCopy),
            mergedReportTransactions,
            currentUserAccountID,
            currentUserLogin,
            activePolicy,
            chatReport,
            chatReportPolicy,
            searchData,
            chatReportActions,
            delegateEmail,
            delegateAccountID,
            isTrackIntentUser,
            // Pass the row-scoped, live violations (keyed by this report's snapshot transactions) instead of the
            // whole TRANSACTION_VIOLATIONS collection, so the Approve action reads live data without re-rendering
            // every row on unrelated violation changes. Auto-reported rejected expense violations are merged in for the sibling reports'
            // hasOutstandingChildRequest check.
            allViolations: {...autoReportedRejectedExpenseViolations, ...liveViolationsForSnapshotTransactions},
            rules,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            ...pressTimeInputs,
        });
    };

    const handleSelectionButtonPress = (shiftKey?: boolean) => {
        onSelectionButtonPress?.(item, undefined, shiftKey);
    };

    const listItemPressableStyle = [
        styles.selectionListPressableItemWrapper,
        isLargeScreenWidth && styles.pv3,
        isLargeScreenWidth && styles.ph3,
        // Background is applied on the parent wrapper, so keep this transparent
        styles.bgTransparent,
        isSelected && styles.activeComponentBG,
        styles.mh0,
        isPendingDelete && styles.cursorDisabled,
        // On wide screens the row's content takes the row's full height instead of vertical padding, so the checkbox can too
        isLargeScreenWidth ? StyleUtils.getSearchTableRowPressableStyle(!!isLastItem, isSelected, {vertical: 0}) : styles.noBorderRadius,
        !isLargeScreenWidth && isFirstItem && [styles.tableTopRadius, styles.overflowHidden],
        !isLargeScreenWidth && isLastItem && [styles.tableBottomRadius, styles.overflowHidden],
    ];

    const shouldShowViolationDescription = isOpenExpenseReport(reportItem) || isProcessingReport(reportItem);

    // Show violation description if either:
    // 1. Visible violations recomputed from the report's live transactions, or, before those hydrate,
    //    from the snapshot transactions joined with the scoped live violations (so a rule change updates
    //    the badge even for reports never opened this session); the snapshot's pre-computed value only
    //    covers the window before the violations subscription loads, OR
    // 2. Synced missingAttendees violation computed at render time (for stale data)
    // We're using || instead of ?? because the variables are boolean
    const hasLiveTransactions = liveReportTransactions.length > 0;
    const fallbackHasVisibleViolations = liveViolationsForSnapshotTransactions
        ? hasVisibleViolations(
              reportForViolations,
              submitterLogin,
              liveViolationsForSnapshotTransactions,
              currentUserDetails.email ?? '',
              currentUserDetails.accountID,
              reportItem.transactions ?? [],
              policyForViolations,
          )
        : !!reportItem.hasVisibleViolations;
    const hasVisibleReportViolations = hasLiveTransactions ? liveHasVisibleViolations : fallbackHasVisibleViolations;
    const hasAnyVisibleViolations = hasVisibleReportViolations || hasSyncedMissingAttendeesViolation;
    const shouldShowViolationsMessage = hasAnyVisibleViolations && shouldShowViolationDescription;

    // Prefer live Onyx errors so the message goes away once the error is dismissed in the report
    const hasReportErrors = !isEmptyObject(parentReport ? parentReport.errors : item.errors);

    const descriptionMessages: string[] = [];
    if (reportItem?.isRejectedReport) {
        descriptionMessages.push(translate('iou.rejectReport.rejectedReportMessage'));
    } else if (shouldShowViolationsMessage) {
        descriptionMessages.push(translate('reportViolations.reportContainsExpensesWithViolations'));
    }
    if (hasReportErrors) {
        descriptionMessages.push(translate('reportViolations.reportHasErrors'));
    }

    let getDescription;
    if (descriptionMessages.length > 0) {
        getDescription = (
            <View
                // While pins hold, the error line sticks beside the checkbox and ends where the group does.
                style={[
                    styles.flexRow,
                    styles.alignItemsCenter,
                    isLargeScreenWidth ? styles.tableRowMessagePadding : styles.mt2,
                    styles.userSelectNone,
                    isLargeScreenWidth && pinnedLineStyle,
                ]}
                dataSet={{
                    [CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true,
                }}
            >
                <Icon
                    src={expensifyIcons.DotIndicator}
                    fill={theme.danger}
                    additionalStyles={[styles.mr1]}
                    width={12}
                    height={12}
                />
                <Text
                    // Truncated on one line while it ends at the group, like an expense's error line.
                    numberOfLines={isLargeScreenWidth && pinnedLineStyle ? 1 : undefined}
                    style={[
                        isLargeScreenWidth ? styles.textMicro : styles.mutedNormalTextLabel,
                        {
                            color: theme.textError,
                        },
                        styles.flexShrink1,
                    ]}
                >
                    {descriptionMessages.join(' ')}
                </Text>
            </View>
        );
    }

    // Full label for the button (its whole announcement); just a row identifier for the group, whose cells are reachable.
    const rowAccessibilityLabel = canSelectMultiple ? liveReportItem.reportName : getExpenseReportRowAccessibilityLabel(liveReportItem, {translate, dateFnsLocale, convertToDisplayString});

    // Report errors are summarized in the description above, so don't let the list item show them as a separate row
    const itemWithoutErrors = {...item, errors: undefined};

    // Keep nested controls reachable: a group on web, and accessible={false} on iOS (which otherwise collapses children).
    return (
        <ListItemComposed
            item={itemWithoutErrors}
            isSelected={isSelected}
            accessible={canSelectMultiple && shouldBreakAccessibilityGrouping() ? false : undefined}
            accessibilityRole={canSelectMultiple ? CONST.ROLE.GROUP : undefined}
            accessibilityLabel={rowAccessibilityLabel}
            shouldUseOptionRole={false}
            shouldAllowTextSelection
            pressableStyle={listItemPressableStyle}
            isFocused={isFocused}
            shouldShowTooltip={showTooltip}
            canSelectMultiple={canSelectMultiple}
            onSelectRow={onSelectRow}
            onFocus={onFocus}
            onLongPressRow={onLongPressRow}
            shouldSyncFocus={shouldSyncFocus}
            hoverStyle={isSelected && styles.activeComponentBG}
            pressableWrapperStyle={[
                pageGutterMargin,
                StyleUtils.getSearchRowBackgroundStyle(isSelected),
                !isLargeScreenWidth && styles.br0,
                isPendingDelete && styles.cursorDisabled,
                // `clip`, since `hidden` makes a scroller the pinned group would stick to.
                isLargeScreenWidth && isLastItem && [styles.tableBottomRadius, styles.overflowClip],
                !isLargeScreenWidth && isFirstItem && styles.tableTopRadius,
                !isLargeScreenWidth && isLastItem && styles.tableBottomRadius,
                !isLargeScreenWidth && !isLastItem && StyleUtils.getSelectedBorderBottomStyle(isSelected),
            ]}
            isDisabled={isPendingDelete}
            shouldDisableHoverStyle={isPendingDelete}
        >
            <ExpenseReportPinnedGroupBackground
                isSelected={isSelected}
                isDisabled={!!item.isDisabled}
            >
                <View style={[styles.flex1, styles.userSelectNone, isLargeScreenWidth && styles.alignSelfStretch]}>
                    {!isLargeScreenWidth && (
                        <UserInfoAndActionButtonRow
                            item={liveReportItem}
                            shouldShowUserInfo={!!reportItem?.from}
                            stateNum={reportItem.stateNum}
                            statusNum={reportItem.statusNum}
                            isSelected={isSelected}
                            shouldAllowStatusTextSelection
                        />
                    )}
                    <AvatarTooltipsProvider isEnabled={showTooltip}>
                        <View style={isLargeScreenWidth && [styles.flexGrow1, !!getDescription && styles.tableRowContentHeightAboveMessage]}>
                            <ExpenseReportListItemRow
                                item={liveReportItem}
                                columns={columns}
                                reportActions={reportActions}
                                // Queued actions cannot complete offline, so hide their spinner but keep the Onyx flag for Search row retention.
                                // Preserve the existing loading fallback when no action loading state is available.
                                isActionLoading={isActionLoading == null ? isLoading : !isOffline && isActionLoading}
                                canSelectMultiple={canSelectMultiple}
                                onCheckboxPress={handleSelectionButtonPress}
                                onButtonPress={handleOnButtonPress}
                                chatReport={chatReport}
                                isSelectAllChecked={isSelected}
                                isIndeterminate={isIndeterminate}
                                isDisabledCheckbox={isDisabledCheckbox}
                                shouldDisableActionPointerEvents={shouldDisableSearchSubmitPress}
                                shouldShowMarkAsDoneCopy={shouldShowMarkAsDoneCopy}
                            />
                        </View>
                    </AvatarTooltipsProvider>
                    {getDescription}
                </View>
            </ExpenseReportPinnedGroupBackground>
        </ListItemComposed>
    );
}

export default ExpenseReportListItem;
