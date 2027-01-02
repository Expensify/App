import {useSession} from '@components/OnyxListItemProvider';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import {showContextMenuForReport, useShowContextMenuActions, useShowContextMenuState} from '@components/ShowContextMenuContext';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDuplicateReportsStatus from '@hooks/useDuplicateReportsStatus';
import useIsFSLabelMasked from '@hooks/useIsFSLabelMasked';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useTransactionViolations from '@hooks/useTransactionViolations';

import ControlSelection from '@libs/ControlSelection';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import {getOriginalMessage, isMoneyRequestAction as isMoneyRequestActionReportActionsUtils} from '@libs/ReportActionsUtils';
import {getTransactionDetails, isSettled} from '@libs/ReportUtils';
import {getReviewNavigationRoute, getTransactionPreviewParticipantIDs} from '@libs/TransactionPreviewUtils';
import {
    getExpenseTypeTranslationKey,
    getOriginalTransactionWithSplitInfo,
    getTransactionAccessibilityName,
    getTransactionType,
    hasLocallyKnownDistance,
    isFailedScanAmountPlaceholder,
    isFetchingWaypointsFromServer,
    isScanning,
} from '@libs/TransactionUtils';
import {removeSettledAndApprovedTransactions} from '@libs/TransactionUtils/duplicates';

import type {PlatformStackRouteProp} from '@navigation/PlatformStackNavigation/types';
import type {TransactionDuplicateNavigatorParamList} from '@navigation/types';

import {clearWalletTermsError} from '@userActions/PaymentMethods';
import {clearIOUError} from '@userActions/Report';

import CONST from '@src/CONST';
import useTransactionsByID from '@src/hooks/useTransactionsByID';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import {reportPreviewPolicySelector} from '@src/selectors/Policy';
import {getStableReportSelector} from '@src/selectors/Report';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {GestureResponderEvent} from 'react-native';

import {useRoute} from '@react-navigation/native';
import React from 'react';

import type {TransactionPreviewProps} from './types';

import TransactionPreviewContent from './TransactionPreviewContent';

function TransactionPreview(props: TransactionPreviewProps) {
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {action, chatReport, reportID, transactionID: transactionIDFromProps, onPreviewPressed, shouldHighlight, reportPreviewAction, contextAction} = props;
    const chatReportID = chatReport?.reportID;
    const {anchor: contextMenuAnchorRef, shouldDisplayContextMenu, originalReportID, isInSidePanel} = useShowContextMenuState();
    const {checkIfContextMenuActive} = useShowContextMenuActions();

    const route = useRoute<PlatformStackRouteProp<TransactionDuplicateNavigatorParamList, typeof SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_REVIEW>>();
    const isMoneyRequestAction = isMoneyRequestActionReportActionsUtils(action);
    const transactionID = transactionIDFromProps ?? (isMoneyRequestAction ? getOriginalMessage(action)?.IOUTransactionID : undefined);
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transactionID)}`);
    const [originalTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transaction?.comment?.originalTransactionID)}`);
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transaction?.reportID)}`, {selector: getStableReportSelector});
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(report?.policyID)}`, {selector: reportPreviewPolicySelector});
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${getNonEmptyStringOnyxID(report?.policyID)}`);
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(report?.policyID)}`);
    const violations = useTransactionViolations(transaction?.transactionID, true, undefined, policy);
    const [walletTerms] = useOnyx(ONYXKEYS.WALLET_TERMS);
    const session = useSession();
    const {managerID, ownerAccountID} = getTransactionPreviewParticipantIDs(report, reportPreviewAction);

    // Get transaction violations for given transaction id from onyx, find duplicated transactions violations and get duplicates
    const allDuplicateIDs = violations?.find((violation) => violation.name === CONST.VIOLATIONS.DUPLICATED_TRANSACTION)?.data?.duplicates ?? [];
    const [allDuplicates] = useTransactionsByID(allDuplicateIDs);
    const {hasArchivedReport} = useDuplicateReportsStatus(allDuplicates ?? [], transaction);
    const duplicates = removeSettledAndApprovedTransactions(allDuplicates ?? []);
    const sessionAccountID = session?.accountID;
    const isArchivedMergeBlocked = ownerAccountID === session?.accountID && hasArchivedReport;
    const areThereDuplicates = allDuplicateIDs.length > 0 && duplicates.length > 0 && allDuplicateIDs.length === duplicates.length && !isArchivedMergeBlocked;

    // The label repeats the merchant and amount the card shows, so in a masked chat the card is named from its (masked) content instead
    const isLabelMasked = useIsFSLabelMasked();
    const transactionDetails = getTransactionDetails(transaction);
    const {amount: requestAmount, currency: requestCurrency} = transactionDetails ?? {};

    const contextMenuReportID = contextAction ? chatReportID : reportID;
    const contextMenuAction = contextAction ?? action;

    const showContextMenu = (event: GestureResponderEvent) => {
        if (!shouldDisplayContextMenu) {
            return;
        }
        showContextMenuForReport(event, contextMenuAnchorRef, contextMenuReportID, contextMenuAction, checkIfContextMenuActive, originalReportID, isInSidePanel);
    };

    const offlineWithFeedbackOnClose = () => {
        clearWalletTermsError();
        clearIOUError(chatReportID);
    };

    const navigateToReviewFields = () => {
        if (isArchivedMergeBlocked) {
            return;
        }
        Navigation.navigate(getReviewNavigationRoute(Navigation.getActiveRoute(), route.params?.reportID, transaction, duplicates, policy, policyCategories, policyTags ?? {}, report));
    };

    const transactionPreview = transaction;

    const {isBillSplit} = getOriginalTransactionWithSplitInfo(transaction, originalTransaction);

    // See description of `transactionRawAmount` prop for more context

    const transactionRawAmount = (Number(transaction?.modifiedAmount) || transaction?.amount) ?? 0;

    const shouldDisableOnPress = isBillSplit && isEmptyObject(transaction);
    const isReviewDuplicateTransactionPage = route.name === SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_REVIEW;

    if (onPreviewPressed) {
        const isDeleted = action?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || transaction?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
        const typeLabel = isBillSplit ? translate('iou.split') : translate(getExpenseTypeTranslationKey(getTransactionType(transaction)));
        // The card shows "Pending..." while a distance route loads and no amount after a failed scan, so the label skips the amount then too
        const isAmountUnknown = (isFetchingWaypointsFromServer(transaction) && !hasLocallyKnownDistance(transaction)) || isFailedScanAmountPlaceholder(transaction, isSettled(report));
        let accessibilityLabel = [
            transaction ? getTransactionAccessibilityName(transaction, translate) : '',
            isAmountUnknown ? '' : convertToDisplayString(requestAmount, requestCurrency),
            typeLabel,
        ]
            .filter(Boolean)
            .join(', ');
        // While scanning, the card shows only the scanning status in place of the merchant, amount and type
        if (isScanning(transaction) && !isDeleted) {
            accessibilityLabel = translate('iou.receiptStatusTitle');
        }
        if (isLabelMasked) {
            accessibilityLabel = '';
        }

        return (
            <PressableWithoutFeedback
                onPress={shouldDisableOnPress ? undefined : props.onPreviewPressed}
                onPressIn={() => canUseTouchScreen() && ControlSelection.block()}
                onPressOut={() => ControlSelection.unblock()}
                onLongPress={showContextMenu}
                shouldUseHapticsOnLongPress
                accessibilityLabel={accessibilityLabel}
                sentryLabel={CONST.SENTRY_LABEL.TRANSACTION_PREVIEW.CARD}
            >
                <TransactionPreviewContent
                    {...props}
                    action={action}
                    isBillSplit={isBillSplit && !transaction?.comment?.originalTransactionID}
                    chatReport={chatReport}
                    managerID={managerID}
                    ownerAccountID={ownerAccountID}
                    transaction={transactionPreview}
                    transactionRawAmount={transactionRawAmount}
                    report={report}
                    policy={policy}
                    violations={violations}
                    offlineWithFeedbackOnClose={offlineWithFeedbackOnClose}
                    navigateToReviewFields={navigateToReviewFields}
                    areThereDuplicates={areThereDuplicates}
                    sessionAccountID={sessionAccountID}
                    walletTermsErrors={walletTerms?.errors}
                    routeName={route.name}
                    isReviewDuplicateTransactionPage={isReviewDuplicateTransactionPage}
                    shouldHighlight={shouldHighlight}
                />
            </PressableWithoutFeedback>
        );
    }

    return (
        <TransactionPreviewContent
            {...props}
            action={action}
            isBillSplit={isBillSplit}
            chatReport={chatReport}
            managerID={managerID}
            ownerAccountID={ownerAccountID}
            transaction={originalTransaction ?? transaction}
            transactionRawAmount={transactionRawAmount}
            report={report}
            policy={policy}
            violations={violations}
            offlineWithFeedbackOnClose={offlineWithFeedbackOnClose}
            navigateToReviewFields={navigateToReviewFields}
            areThereDuplicates={areThereDuplicates}
            sessionAccountID={sessionAccountID}
            walletTermsErrors={walletTerms?.errors}
            routeName={route.name}
            shouldHighlight={shouldHighlight}
            isReviewDuplicateTransactionPage={isReviewDuplicateTransactionPage}
        />
    );
}

export default TransactionPreview;
