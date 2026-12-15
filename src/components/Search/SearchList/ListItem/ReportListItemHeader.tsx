import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import Icon from '@components/Icon';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import {PressableWithFeedback} from '@components/Pressable';
import ReportSearchHeader from '@components/ReportSearchHeader';
import {
    ReportSubmitToPopoverAnchor,
    SEARCH_REPORT_SUBMIT_TO_POPOVER_ANCHOR_ALIGNMENT,
    useOpenReportSubmitToPopover,
    useSearchSubmitPopoverGuard,
} from '@components/ReportSubmitToPopoverAnchor';
import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';
import {useRowSelection} from '@components/Search/SearchSelectionProvider';
import TableCheckbox from '@components/Table/TableCheckbox';

import useConfirmApproveReportViolations from '@hooks/useConfirmApproveReportViolations';
import useConfirmModal from '@hooks/useConfirmModal';
import useConfirmSubmitReportViolations from '@hooks/useConfirmSubmitReportViolations';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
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

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import type {ModifiedMouseEvent} from '@libs/Navigation/helpers/openInternalRouteInNewTab';
import {shouldShowMarkAsDone} from '@libs/ReportUtils';
import {showHeldExpensesBlockModal, showPendingCardTransactionsBlockModal} from '@libs/TransactionUtils';

import {handleActionButtonPress} from '@userActions/Search';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {personalDetailsLoginSelector} from '@src/selectors/PersonalDetails';
import {isActionLoadingSelector} from '@src/selectors/ReportMetaData';
import type {Policy, Report} from '@src/types/onyx';

import type {ColorValue} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {autoReportedRejectedExpenseViolationsSelector} from '@selectors/TransactionViolations';
import React from 'react';
import {View} from 'react-native';
// Use the original useOnyx hook to get the real-time personal details list data from Onyx and not from the snapshot
// eslint-disable-next-line no-restricted-imports
import {useOnyx as useOnyxWithoutSnapshots} from 'react-native-onyx';

import type {SearchListActionProps, TransactionReportGroupListItemType} from './types';

import ActionCell from './ActionCell';
import TotalCell from './TotalCell';
import UserInfoAndActionButtonRow from './UserInfoAndActionButtonRow';

type ReportListItemHeaderProps = SearchListActionProps & {
    report: TransactionReportGroupListItemType;
    onSelectRow: (item: TransactionReportGroupListItemType, event?: ModifiedMouseEvent) => void;
    onCheckboxPress?: (item: TransactionReportGroupListItemType) => void;

    /** Whether this section items disabled for selection */
    isDisabled?: boolean | null;

    isFocused?: boolean;

    /** Whether selecting multiple transactions at once is allowed */
    canSelectMultiple: boolean | undefined;

    /** Whether all transactions are selected */
    isSelectAllChecked?: boolean;

    /** Whether only some transactions are selected */
    isIndeterminate?: boolean;

    onDownArrowClick?: () => void;

    /** Whether the down arrow is expanded */
    isExpanded?: boolean;

    isHovered?: boolean;
};

type FirstRowReportHeaderProps = {
    report: TransactionReportGroupListItemType;
    onCheckboxPress?: (item: TransactionReportGroupListItemType) => void;

    /** Whether this section items disabled for selection */
    isDisabled?: boolean | null;

    /** Whether selecting multiple transactions at once is allowed */
    canSelectMultiple: boolean | undefined;

    /** Callback passed as goToItem in actionCell, triggered by clicking actionButton */
    handleOnButtonPress?: (event?: ModifiedMouseEvent) => void | Promise<void>;

    /** Color of the secondary avatar border, usually should match the container background */
    avatarBorderColor?: ColorValue;

    /** Whether all transactions are selected */
    isSelectAllChecked?: boolean;

    /** Whether only some transactions are selected */
    isIndeterminate?: boolean;

    onDownArrowClick?: () => void;

    /** Whether the down arrow is expanded */
    isExpanded?: boolean;

    /** Whether the action button should be disabled */
    shouldDisableActionPointerEvents?: boolean;

    /** Parent chat report resolved from live Onyx with search snapshot fallback */
    chatReport?: OnyxEntry<Report>;

    /** Whether a SUBMIT action should render the "Mark as done" copy instead of "Submit" */
    shouldShowMarkAsDoneCopy?: boolean;
};

function HeaderFirstRow({
    report: reportItem,
    onCheckboxPress,
    isDisabled,
    canSelectMultiple,
    handleOnButtonPress = () => {},
    avatarBorderColor,
    isSelectAllChecked,
    isIndeterminate,
    onDownArrowClick,
    isExpanded,
    shouldDisableActionPointerEvents = false,
    chatReport,
    shouldShowMarkAsDoneCopy,
}: FirstRowReportHeaderProps) {
    const icons = useMemoizedLazyExpensifyIcons(['DownArrow', 'UpArrow']);
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {isLargeScreenWidth} = useResponsiveLayout();
    const theme = useTheme();
    const {isOffline} = useNetwork();
    const [isActionLoading] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportItem.reportID}`, {selector: isActionLoadingSelector});
    const {isSelected} = useRowSelection(reportItem.keyForList);

    let total = reportItem.total ?? 0;
    if (total) {
        if (reportItem.type === CONST.REPORT.TYPE.IOU) {
            total = Math.abs(total);
        } else {
            total *= reportItem.type === CONST.REPORT.TYPE.EXPENSE || reportItem.type === CONST.REPORT.TYPE.INVOICE ? -1 : 1;
        }
    }
    const currency = reportItem.currency ?? CONST.CURRENCY.USD;

    return (
        <View style={[styles.pt0, styles.flexRow, styles.alignItemsCenter, styles.justifyContentStart, styles.pl3, isLargeScreenWidth && styles.flex1]}>
            <View style={[styles.flexRow, styles.alignItemsCenter, styles.mnh40, styles.flex1, styles.gap3, isLargeScreenWidth && styles.alignSelfStretch]}>
                {!!canSelectMultiple && (
                    <TableCheckbox
                        sentryLabel={CONST.SENTRY_LABEL.SEARCH.EXPENSE_REPORT_CHECKBOX}
                        onPress={() => onCheckboxPress?.(reportItem)}
                        isChecked={isSelectAllChecked}
                        isIndeterminate={isIndeterminate}
                        disabled={!!isDisabled || reportItem.isDisabledCheckbox}
                        accessibilityLabel={reportItem.text ?? ''}
                        shouldStopMouseDownPropagation
                        style={[styles.cursorUnset, reportItem.isDisabledCheckbox && styles.cursorDisabled]}
                    />
                )}
                <View style={[{flexShrink: 1, flexGrow: 1, minWidth: 0}, styles.mr2]}>
                    <ReportSearchHeader
                        report={reportItem}
                        style={[{maxWidth: 700}]}
                        transactions={reportItem.transactions}
                        avatarBorderColor={avatarBorderColor}
                        // Grouped report headers sit inside pressable rows, so their title needs the selection marker too.
                        isTitleSelectable
                    />
                </View>
            </View>
            <View style={[styles.flexShrink0, styles.gap1, styles.pr3]}>
                <TotalCell
                    total={total}
                    currency={currency}
                />
                {!isLargeScreenWidth && !!onDownArrowClick && (
                    <View>
                        <PressableWithFeedback
                            onPress={onDownArrowClick}
                            style={[styles.pl3, styles.justifyContentCenter, styles.alignItemsEnd]}
                            accessibilityRole={CONST.ROLE.BUTTON}
                            accessibilityLabel={isExpanded ? CONST.ACCESSIBILITY_LABELS.COLLAPSE : CONST.ACCESSIBILITY_LABELS.EXPAND}
                            sentryLabel={CONST.SENTRY_LABEL.SEARCH.REPORT_EXPAND_COLLAPSE}
                        >
                            {({hovered}) => (
                                <Icon
                                    src={isExpanded ? icons.UpArrow : icons.DownArrow}
                                    fill={theme.icon}
                                    additionalStyles={!hovered && styles.opacitySemiTransparent}
                                    size={CONST.ICON_SIZE.SMALL}
                                />
                            )}
                        </PressableWithFeedback>
                    </View>
                )}
            </View>
            {isLargeScreenWidth && (
                <View
                    style={[StyleUtils.getReportTableColumnStyles(CONST.SEARCH.TABLE_COLUMNS.ACTION)]}
                    dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
                >
                    <ActionCell
                        action={reportItem.action}
                        onButtonPress={handleOnButtonPress}
                        isSelected={isSelected}
                        // Queued actions cannot complete offline, so hide their spinner but keep the Onyx flag for Search row retention.
                        isLoading={!isOffline && isActionLoading}
                        shouldShowMarkAsDoneCopy={shouldShowMarkAsDoneCopy}
                        policyID={reportItem.policyID}
                        reportID={reportItem.reportID}
                        hash={reportItem.hash}
                        amount={reportItem.total}
                        shouldDisablePointerEvents={shouldDisableActionPointerEvents}
                        chatReport={chatReport}
                        snapshotTransactions={reportItem.transactions}
                    />
                </View>
            )}
        </View>
    );
}

function ReportListItemHeader(props: ReportListItemHeaderProps) {
    return (
        <ReportSubmitToPopoverAnchor
            reportID={props.report.reportID}
            anchorAlignment={SEARCH_REPORT_SUBMIT_TO_POPOVER_ANCHOR_ALIGNMENT}
        >
            <ReportListItemHeaderInner {...props} />
        </ReportSubmitToPopoverAnchor>
    );
}

function ReportListItemHeaderInner({
    report: reportItem,
    onSelectRow,
    onCheckboxPress,
    isDisabled,
    isFocused,
    canSelectMultiple,
    isSelectAllChecked,
    isIndeterminate,
    onDownArrowClick,
    isExpanded,
    isHovered,
    lastPaymentMethod,
    personalPolicyID,
    userBillingGracePeriodEnds,
    ownerBillingGracePeriodEnd,
}: ReportListItemHeaderProps) {
    const StyleUtils = useStyleUtils();
    const styles = useThemeStyles();
    const theme = useTheme();
    const {currentSearchHash, currentSearchKey} = useSearchQueryContext();
    const {currentSearchResults: snapshot, currentSearchTransactionsByReportID, currentSearchViolations} = useSearchResultsContext();
    const {isLargeScreenWidth} = useResponsiveLayout();
    const thereIsFromAndTo = !!reportItem?.from && !!reportItem?.to;
    const showUserInfo = (reportItem.type === CONST.REPORT.TYPE.IOU && thereIsFromAndTo) || (reportItem.type === CONST.REPORT.TYPE.EXPENSE && !!reportItem?.from);
    // When the snapshot has no entry for this report, the fallback {} is missing reportID, so it is not a valid Report.
    // handleActionButtonPress needs a full Report, and typing this honestly first needs the Search.ts action helpers retyped.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const snapshotReport = (snapshot?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${reportItem.reportID}`] ?? {}) as Report;
    // The {} fallback for a policy the snapshot lacks has no id or name either, yet handleActionButtonPress needs a full Policy.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const snapshotPolicy = (snapshot?.data?.[`${ONYXKEYS.COLLECTION.POLICY}${reportItem.policyID}`] ?? {}) as Policy;
    const chatReportID = snapshotReport?.chatReportID ?? reportItem.parentReportID;
    const snapshotChatReport = chatReportID ? snapshot?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`] : undefined;
    const [parentPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(snapshotReport?.policyID ?? reportItem.policyID)}`);
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(snapshotReport?.reportID ?? reportItem.reportID)}`);
    const [submitterLogin] = useAllPersonalDetailsWithoutSnapshots(personalDetailsLoginSelector(reportItem.ownerAccountID));
    const [parentChatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(snapshotReport?.chatReportID ?? reportItem.parentReportID)}`);
    const chatReport = parentChatReport ?? snapshotChatReport;
    const [chatReportActions] = useOnyx(
        `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(chatReport?.reportID ?? snapshotReport?.chatReportID ?? snapshotReport.parentReportID)}`,
    );
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const shouldShowMarkAsDoneCopy = shouldShowMarkAsDone({
        policy: parentPolicy,
        report: parentReport,
        isTrackIntentUser,
        rules,
    });
    const confirmSubmitReportViolations = useConfirmSubmitReportViolations({
        reportID: snapshotReport?.reportID ?? reportItem.reportID,
        report: parentReport ?? snapshotReport,
        policy: parentPolicy,
        shouldShowMarkAsDoneCopy,
    });

    const snapshotTransactions = currentSearchTransactionsByReportID.get(reportItem.reportID) ?? reportItem.transactions ?? [];
    const {
        transactions: approvalTransactions,
        violations: approvalViolations,
        liveViolations: allViolations,
    } = useReportApprovalWarningData(reportItem.reportID, snapshotTransactions, currentSearchViolations);
    const confirmApproveReportViolations = useConfirmApproveReportViolations({
        report: parentReport ?? snapshotReport,
        policy: parentPolicy ?? snapshotPolicy,
        transactions: approvalTransactions,
        violationsCollection: approvalViolations,
    });
    // Approving also recomputes the chat's hasOutstandingChildRequest, which checks sibling reports' transactions for auto-reported rejected expenses.
    const [autoReportedRejectedExpenseViolations] = useOnyxWithoutSnapshots(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, {selector: autoReportedRejectedExpenseViolationsSelector});

    const {currentUserAccountID, currentUserLogin, isASAPSubmitBetaEnabled, isWiseReimbursementsBetaEnabled, activePolicy, chatReportPolicy, delegateEmail, delegateAccountID} =
        useReportPaymentContext({
            chatReportPolicyID: chatReport?.policyID,
        });
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const {translate} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const {showConfirmModal} = useConfirmModal();
    const {isSelected} = useRowSelection(reportItem.keyForList);
    const avatarBorderColor =
        StyleUtils.getItemBackgroundColorStyle(isSelected, !!isFocused || !!isHovered, !!isDisabled, theme.activeComponentBG, theme.hoverComponentBG)?.backgroundColor ?? theme.highlightBG;

    const openReportSubmitToPopover = useOpenReportSubmitToPopover();
    const {shouldDisableSearchSubmitPress} = useSearchSubmitPopoverGuard();
    const beginSearchActionPress = useSearchActionPress();

    const handleOnButtonPress = async (event?: ModifiedMouseEvent) => {
        const pressTimeInputs = await beginSearchActionPress(reportItem.action);
        if (!pressTimeInputs) {
            return;
        }
        handleActionButtonPress({
            isASAPSubmitBetaEnabled,
            isWiseReimbursementsBetaEnabled,
            getCurrencyDecimals,
            hash: currentSearchHash,
            item: reportItem,
            goToItem: () => onSelectRow(reportItem, event),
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
            ownerBillingGracePeriodEnd,
            confirmSubmitReportViolations,
            confirmApproveReportViolations,
            openReportSubmitToPopover,
            onPendingCardTransactionsBlock: () => showPendingCardTransactionsBlockModal(showConfirmModal, translate, shouldShowMarkAsDoneCopy),
            onAllHeldExpensesBlock: () => showHeldExpensesBlockModal(showConfirmModal, translate, shouldShowMarkAsDoneCopy),
            currentUserAccountID,
            currentUserLogin,
            activePolicy,
            chatReport,
            chatReportPolicy,
            searchData: snapshot?.data,
            chatReportActions,
            delegateEmail,
            delegateAccountID,
            isTrackIntentUser,
            allViolations: {...autoReportedRejectedExpenseViolations, ...allViolations},
            rules,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            ...pressTimeInputs,
        });
    };

    return !isLargeScreenWidth ? (
        <View style={[styles.pv1Half]}>
            <UserInfoAndActionButtonRow
                item={reportItem}
                shouldShowUserInfo={showUserInfo}
                containerStyles={[styles.pr3, styles.mb2]}
                stateNum={reportItem.stateNum}
                statusNum={reportItem.statusNum}
                isSelected={isSelected}
            />
            <HeaderFirstRow
                report={reportItem}
                onCheckboxPress={onCheckboxPress}
                isDisabled={isDisabled}
                canSelectMultiple={canSelectMultiple}
                handleOnButtonPress={handleOnButtonPress}
                avatarBorderColor={avatarBorderColor}
                isSelectAllChecked={isSelectAllChecked}
                isIndeterminate={isIndeterminate}
                onDownArrowClick={onDownArrowClick}
                isExpanded={isExpanded}
                shouldDisableActionPointerEvents={shouldDisableSearchSubmitPress}
                shouldShowMarkAsDoneCopy={shouldShowMarkAsDoneCopy}
            />
        </View>
    ) : (
        // Fills the table row's height, so the checkbox's click area can too
        <View style={styles.flex1}>
            <HeaderFirstRow
                report={reportItem}
                onCheckboxPress={onCheckboxPress}
                isDisabled={isDisabled}
                canSelectMultiple={canSelectMultiple}
                handleOnButtonPress={handleOnButtonPress}
                avatarBorderColor={avatarBorderColor}
                isSelectAllChecked={isSelectAllChecked}
                isIndeterminate={isIndeterminate}
                onDownArrowClick={onDownArrowClick}
                isExpanded={isExpanded}
                shouldDisableActionPointerEvents={shouldDisableSearchSubmitPress}
                chatReport={chatReport}
                shouldShowMarkAsDoneCopy={shouldShowMarkAsDoneCopy}
            />
        </View>
    );
}

export default ReportListItemHeader;
export type {ReportListItemHeaderProps};
