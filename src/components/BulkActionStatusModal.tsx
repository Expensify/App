import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useOpenConciergeAnywhere from '@hooks/useOpenConciergeAnywhere';
import usePreviousDefined from '@hooks/usePreviousDefined';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import {useResolvedSelfDMReport} from '@hooks/useSelfDMReport';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import {buildSearchQueryJSON, buildSearchQueryString} from '@libs/SearchQueryUtils';

import {sendBulkActionSummaryFromConcierge} from '@userActions/BulkAction';
import {close} from '@userActions/Modal';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type BulkAction from '@src/types/onyx/BulkAction';
import type {BulkActionType, BulkPaySkipReason} from '@src/types/onyx/BulkAction';

import React from 'react';
import {View} from 'react-native';

import ActivityIndicator from './ActivityIndicator';
import Button from './Button';
import HeaderTitle from './HeaderTitle';
import Modal from './Modal';
import Text from './Text';

const RUNNING_TITLES = {
    [CONST.SEARCH.BULK_ACTION_TYPES.APPROVE]: 'bulkAction.approvingTitle',
    [CONST.SEARCH.BULK_ACTION_TYPES.UNAPPROVE]: 'bulkAction.unapprovingTitle',
    [CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT]: 'bulkAction.submittingTitle',
    [CONST.SEARCH.BULK_ACTION_TYPES.PAY]: 'bulkAction.payingTitle',
    [CONST.SEARCH.BULK_ACTION_TYPES.HOLD]: 'bulkAction.holdingTitle',
    [CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD]: 'bulkAction.unholdingTitle',
    [CONST.SEARCH.BULK_ACTION_TYPES.REJECT]: 'bulkAction.rejectingTitle',
    [CONST.SEARCH.BULK_ACTION_TYPES.DELETE]: 'bulkAction.deletingTitle',
    [CONST.BULK_ACTION.DELETE_EXPENSES]: 'bulkAction.deletingExpensesTitle',
    [CONST.BULK_ACTION.EDIT_EXPENSES]: 'bulkAction.editingExpensesTitle',
    [CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_WORKSPACE]: 'bulkAction.changingWorkspaceTitle',
} as const satisfies Record<BulkActionType, TranslationPaths>;

const DONE_TITLES = {
    [CONST.SEARCH.BULK_ACTION_TYPES.APPROVE]: 'bulkAction.approvedTitle',
    [CONST.SEARCH.BULK_ACTION_TYPES.UNAPPROVE]: 'bulkAction.unapprovedTitle',
    [CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT]: 'bulkAction.submittedTitle',
    [CONST.SEARCH.BULK_ACTION_TYPES.PAY]: 'bulkAction.paidTitle',
    [CONST.SEARCH.BULK_ACTION_TYPES.HOLD]: 'bulkAction.heldTitle',
    [CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD]: 'bulkAction.unheldTitle',
    [CONST.SEARCH.BULK_ACTION_TYPES.REJECT]: 'bulkAction.rejectedTitle',
    [CONST.SEARCH.BULK_ACTION_TYPES.DELETE]: 'bulkAction.deletedTitle',
    [CONST.BULK_ACTION.DELETE_EXPENSES]: 'bulkAction.deletedExpensesTitle',
    [CONST.BULK_ACTION.EDIT_EXPENSES]: 'bulkAction.editedExpensesTitle',
    [CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_WORKSPACE]: 'bulkAction.changedWorkspaceTitle',
} as const satisfies Record<BulkActionType, TranslationPaths>;

const FAILED_BODIES = {
    [CONST.SEARCH.BULK_ACTION_TYPES.APPROVE]: 'bulkAction.notApprovedBody',
    [CONST.SEARCH.BULK_ACTION_TYPES.UNAPPROVE]: 'bulkAction.notUnapprovedBody',
    [CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT]: 'bulkAction.notSubmittedBody',
    [CONST.SEARCH.BULK_ACTION_TYPES.PAY]: 'bulkAction.notPaidBody',
    [CONST.SEARCH.BULK_ACTION_TYPES.HOLD]: 'bulkAction.notHeldBody',
    [CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD]: 'bulkAction.notUnheldBody',
    [CONST.SEARCH.BULK_ACTION_TYPES.REJECT]: 'bulkAction.notRejectedBody',
    [CONST.SEARCH.BULK_ACTION_TYPES.DELETE]: 'bulkAction.notDeletedBody',
    [CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_WORKSPACE]: 'bulkAction.notMovedBody',
    [CONST.BULK_ACTION.DELETE_EXPENSES]: 'bulkAction.expensesNotDeletedBody',
    [CONST.BULK_ACTION.EDIT_EXPENSES]: 'bulkAction.expensesNotEditedBody',
} as const satisfies Record<BulkActionType, TranslationPaths>;

const SKIPPED_BODIES = {
    [CONST.BULK_ACTION.SKIP_REASON.NOTHING_TO_PAY]: 'bulkAction.skippedBankPayBody',
    [CONST.BULK_ACTION.SKIP_REASON.NEEDS_GLOBAL_REIMBURSEMENTS]: 'bulkAction.skippedNeedsGlobalReimbursementsBody',
    [CONST.BULK_ACTION.SKIP_REASON.DEPOSIT_ACCOUNT_NEEDS_GLOBAL_REIMBURSEMENTS]: 'bulkAction.skippedDepositAccountNeedsGlobalReimbursementsBody',
    [CONST.BULK_ACTION.SKIP_REASON.NEEDS_QUOTE]: 'bulkAction.skippedNeedsQuoteBody',
} as const satisfies Record<BulkPaySkipReason, TranslationPaths>;

function isKnownSkipReason(reason: string): reason is BulkPaySkipReason {
    return reason in SKIPPED_BODIES;
}

type BulkActionRunningProps = {
    /** The action that is running */
    action: BulkActionType | undefined;

    /** Whether a bulk payment pays through a bank account instead of marking the reports as paid */
    isBankPayment: boolean;

    /** Callback when the user asks Concierge to send the result */
    onSendFromConcierge: () => void;
};

function BulkActionRunning({action, isBankPayment, onSendFromConcierge}: BulkActionRunningProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    return (
        <>
            <View style={[styles.flexRow, styles.justifyContentBetween, styles.alignItemsCenter, styles.mb2]}>
                <HeaderTitle.Text
                    style={styles.flexShrink1}
                    numberOfLines={0}
                >
                    {translate(isBankPayment ? 'bulkAction.payingWithBankTitle' : RUNNING_TITLES[action ?? CONST.SEARCH.BULK_ACTION_TYPES.PAY])}
                </HeaderTitle.Text>
                <ActivityIndicator size="small" />
            </View>
            <Text style={styles.mb5}>{translate('bulkAction.runningBody')}</Text>
            <Button
                sentryLabel={CONST.SENTRY_LABEL.BULK_ACTION_STATUS_MODAL.SEND_FROM_CONCIERGE}
                onPress={onSendFromConcierge}
                style={styles.w100}
            >
                <Button.Text>{translate('bulkAction.sendFromConcierge')}</Button.Text>
            </Button>
        </>
    );
}

type BulkActionConciergeProps = {
    /** Callback when the modal is closed */
    onClose: () => void;
};

function BulkActionConcierge({onClose}: BulkActionConciergeProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {openConciergeAnywhere} = useOpenConciergeAnywhere();

    return (
        <>
            <HeaderTitle.Text
                style={styles.mb2}
                numberOfLines={0}
            >
                {translate('bulkAction.conciergeTitle')}
            </HeaderTitle.Text>
            <Text style={styles.mb5}>{translate('bulkAction.conciergeBody')}</Text>
            <Button
                sentryLabel={CONST.SENTRY_LABEL.BULK_ACTION_STATUS_MODAL.GO_TO_CONCIERGE}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                onPress={() => close(() => openConciergeAnywhere({forceConcierge: true}))}
                style={styles.w100}
            >
                <Button.Text>{translate('bulkAction.goToConcierge')}</Button.Text>
            </Button>
            <Button
                sentryLabel={CONST.SENTRY_LABEL.BULK_ACTION_STATUS_MODAL.CLOSE}
                onPress={onClose}
                style={[styles.w100, styles.mt3]}
            >
                <Button.Text>{translate('common.dismiss')}</Button.Text>
            </Button>
        </>
    );
}

type BulkActionDoneProps = {
    /** The action that finished */
    action: BulkActionType | undefined;

    /** How many reports the action ran on */
    total: number;

    /** The reports the action couldn't update */
    failedReportIDs: string[];

    /** The reports a bank payment left unpaid on purpose, grouped by why */
    skippedReportIDs: BulkAction['skippedReportIDs'];

    /** Whether a bulk payment paid through a bank account instead of marking the reports as paid */
    isBankPayment: boolean;

    /** Callback when the modal is closed */
    onClose: () => void;
};

function BulkActionDone({action, total, failedReportIDs, skippedReportIDs, isBankPayment, onClose}: BulkActionDoneProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {accountID} = useCurrentUserPersonalDetails();
    const {selfDMReport} = useResolvedSelfDMReport();
    const skippedGroups = Object.entries(skippedReportIDs ?? {}).filter(([, reportIDs]) => reportIDs.length > 0);
    const unpaidReportIDs = [...failedReportIDs, ...skippedGroups.flatMap(([, reportIDs]) => reportIDs)];

    // A reason the App doesn't know yet still tells the user the reports weren't paid
    const unpaidBodies = [
        ...(failedReportIDs.length > 0 ? [{key: 'failed', text: translate(FAILED_BODIES[action ?? CONST.SEARCH.BULK_ACTION_TYPES.PAY], {count: failedReportIDs.length})}] : []),
        ...skippedGroups.map(([reason, reportIDs]) => ({
            key: reason,
            text: translate(isKnownSkipReason(reason) ? SKIPPED_BODIES[reason] : 'bulkAction.notPaidBody', {count: reportIDs.length}),
        })),
    ];
    const doneTitlePath = isBankPayment ? 'bulkAction.paidWithBankTitle' : DONE_TITLES[action ?? CONST.SEARCH.BULK_ACTION_TYPES.PAY];
    const doneTitle = total === 0 ? translate('bulkAction.noReportsTitle') : translate(doneTitlePath, {doneCount: total - unpaidReportIDs.length, count: total});

    // A delete groups unreported expenses under the self DM, which Search can't show as a report.
    const reportIDsToView = unpaidReportIDs.filter((reportID) => reportID !== selfDMReport?.reportID);
    const hasUnreportedExpenses = reportIDsToView.length < unpaidReportIDs.length;

    const viewInSearch = (query: string) => {
        const queryJSON = buildSearchQueryJSON(query);
        if (!queryJSON) {
            onClose();
            return;
        }

        // close() runs the modal's onClose, which clears the record.
        close(() => Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query: buildSearchQueryString(queryJSON)})));
    };
    const viewUnpaidReports = () => viewInSearch(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} ${CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID}:${reportIDsToView.join(',')}`);
    const viewUnreportedExpenses = () =>
        viewInSearch(
            `type:${CONST.SEARCH.DATA_TYPES.EXPENSE} ${CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS}:${CONST.SEARCH.STATUS.EXPENSE.UNREPORTED} ${CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM}:${accountID}`,
        );

    return (
        <>
            <HeaderTitle.Text
                style={total === 0 || unpaidReportIDs.length > 0 ? styles.mb2 : styles.mb5}
                numberOfLines={0}
            >
                {doneTitle}
            </HeaderTitle.Text>
            {total === 0 && <Text style={styles.mb5}>{translate('bulkAction.noReportsBody')}</Text>}
            {unpaidReportIDs.length > 0 && (
                <>
                    {unpaidBodies.map(({key, text}, index) => (
                        <Text
                            key={key}
                            style={index === unpaidBodies.length - 1 ? styles.mb5 : styles.mb2}
                        >
                            {text}
                        </Text>
                    ))}
                    {reportIDsToView.length > 0 && (
                        <Button
                            sentryLabel={CONST.SENTRY_LABEL.BULK_ACTION_STATUS_MODAL.VIEW_FAILED_REPORTS}
                            variant={CONST.BUTTON_VARIANT.SUCCESS}
                            onPress={viewUnpaidReports}
                            style={[styles.w100, styles.mb3]}
                        >
                            <Button.Text>{translate('bulkAction.viewFailedReports')}</Button.Text>
                        </Button>
                    )}
                    {hasUnreportedExpenses && (
                        <Button
                            sentryLabel={CONST.SENTRY_LABEL.BULK_ACTION_STATUS_MODAL.VIEW_UNREPORTED_EXPENSES}
                            variant={reportIDsToView.length > 0 ? undefined : CONST.BUTTON_VARIANT.SUCCESS}
                            onPress={viewUnreportedExpenses}
                            style={[styles.w100, styles.mb3]}
                        >
                            <Button.Text>{translate('bulkAction.viewUnreportedExpenses')}</Button.Text>
                        </Button>
                    )}
                </>
            )}
            <Button
                sentryLabel={CONST.SENTRY_LABEL.BULK_ACTION_STATUS_MODAL.CLOSE}
                onPress={onClose}
                style={styles.w100}
            >
                <Button.Text>{translate('common.close')}</Button.Text>
            </Button>
        </>
    );
}

type BulkActionFailedProps = {
    /** Callback when the modal is closed */
    onClose: () => void;
};

function BulkActionFailed({onClose}: BulkActionFailedProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    return (
        <>
            <HeaderTitle.Text
                style={styles.mb2}
                numberOfLines={0}
            >
                {translate('bulkAction.failedTitle')}
            </HeaderTitle.Text>
            <Text style={styles.mb5}>{translate('bulkAction.failedBody')}</Text>
            <Button
                sentryLabel={CONST.SENTRY_LABEL.BULK_ACTION_STATUS_MODAL.CLOSE}
                onPress={onClose}
                style={styles.w100}
            >
                <Button.Text>{translate('common.close')}</Button.Text>
            </Button>
        </>
    );
}

type BulkActionStatusModalProps = {
    /** The bulk action ID to subscribe to */
    bulkActionID: string;

    /** Callback when the modal is closed */
    onClose: () => void;
};

/** Shows the progress and result of a bulk action started from Search "Select all". */
function BulkActionStatusModal({bulkActionID, onClose}: BulkActionStatusModalProps) {
    const styles = useThemeStyles();
    // isSmallScreenWidth is needed here because the modal type depends on actual screen width, not layout mode
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();
    const bottomSafeAreaPaddingStyle = useBottomSafeSafeAreaPaddingStyle({addBottomSafeAreaPadding: isSmallScreenWidth, addOfflineIndicatorBottomSafeAreaPadding: false, style: styles.m5});

    const [bulkAction] = useOnyx(`${ONYXKEYS.COLLECTION.BULK_ACTION}${bulkActionID}`);
    const displayedBulkAction = usePreviousDefined(bulkAction);
    // A result Concierge messaged stays until it's dismissed, though its record is already gone.
    if (!bulkAction && !displayedBulkAction?.shouldSendFromConcierge) {
        return null;
    }

    const state = displayedBulkAction?.state;
    const action = displayedBulkAction?.action;
    const shouldSendFromConcierge = !!displayedBulkAction?.shouldSendFromConcierge;
    const isRunning = state === CONST.BULK_ACTION.STATE.RUNNING && !shouldSendFromConcierge;
    const isConcierge = shouldSendFromConcierge && state !== CONST.BULK_ACTION.STATE.DONE;
    const isBankPayment = action === CONST.SEARCH.BULK_ACTION_TYPES.PAY && !!displayedBulkAction?.paymentType;

    return (
        <Modal
            isVisible
            onClose={isRunning ? () => {} : onClose}
            onBackdropPress={isRunning ? () => {} : undefined}
            // A click outside or Escape doesn't close a running job's modal, so neither should let Tab reach the page behind it.
            shouldDeactivateFocusTrapOnOutsideInteraction={!isRunning}
            shouldTreatModalAsCovering
            type={isSmallScreenWidth ? CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED : CONST.MODAL.MODAL_TYPE.CONFIRM}
            innerContainerStyle={styles.pv0}
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <View style={bottomSafeAreaPaddingStyle}>
                {isRunning && (
                    <BulkActionRunning
                        action={action}
                        isBankPayment={isBankPayment}
                        onSendFromConcierge={() => sendBulkActionSummaryFromConcierge(bulkActionID, displayedBulkAction ?? undefined)}
                    />
                )}
                {isConcierge && <BulkActionConcierge onClose={onClose} />}
                {state === CONST.BULK_ACTION.STATE.DONE && (
                    <BulkActionDone
                        action={action}
                        total={displayedBulkAction?.total ?? 0}
                        failedReportIDs={displayedBulkAction?.failedReportIDs ?? []}
                        skippedReportIDs={displayedBulkAction?.skippedReportIDs}
                        isBankPayment={isBankPayment}
                        onClose={onClose}
                    />
                )}
                {!isConcierge && state === CONST.BULK_ACTION.STATE.FAILED && <BulkActionFailed onClose={onClose} />}
            </View>
        </Modal>
    );
}

export default BulkActionStatusModal;
