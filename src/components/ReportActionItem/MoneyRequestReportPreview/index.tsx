import {useWideRHPActions} from '@components/WideRHPContextProvider';
import {clearPendingRHPWidth} from '@components/WideRHPContextProvider/pendingRHPWidths';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useIsScreenVisible from '@hooks/useIsScreenVisible';
import useNetwork from '@hooks/useNetwork';
import useNewTransactions from '@hooks/useNewTransactions';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useTransactionViolations from '@hooks/useTransactionViolations';

import {createTransactionThreadReport, openReport, setOptimisticTransactionThread} from '@libs/actions/Report';
import {CAROUSEL_SOURCE, clearActiveTransactionIDsForSource, getActiveTransactionIDs, setActiveTransactionIDs} from '@libs/actions/TransactionThreadNavigation';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {canUseSingleExpenseTableView} from '@libs/MoneyRequestReportUtils';
import {getAllPersonalDetails} from '@libs/PersonalDetailsStore';
import {getPolicyIDOrDefault} from '@libs/PolicyUtils';
import {
    getAllReportActions,
    getExpenseCreationIOUActionForTransactionID,
    getExpenseCreationTransactionID,
    getIOUActionForReportID,
    getOriginalMessage,
    isDeletedAction,
    isMoneyRequestAction,
    isSplitBillAction as isSplitBillActionReportActionsUtils,
    isTrackExpenseAction as isTrackExpenseActionReportActionsUtils,
} from '@libs/ReportActionsUtils';
import {areAllRequestsBeingSmartScanned as areAllRequestsBeingSmartScannedReportUtils, getReportOrDraftReport, getTransactionsWithReceipts, isIOUReport} from '@libs/ReportUtils';
import {startSpan} from '@libs/telemetry/activeSpans';
import {hasNonReimbursableTransactions as hasNonReimbursableTransactionsTransactionUtils, isTransactionPendingDelete} from '@libs/TransactionUtils';

import Navigation from '@navigation/Navigation';

import {contextMenuRef} from '@pages/inbox/report/ContextMenu/ReportActionContextMenu';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {guidedSetupAndTourStatusSelector} from '@src/selectors/Onboarding';
import {fullPolicySnapshotLastModifiedSelector, reportPreviewPolicySelector} from '@src/selectors/Policy';
import {hasOnceLoadedReportActionsSelector, isLoadingInitialReportActionsSelector, pendingNewTransactionsSelector} from '@src/selectors/ReportMetaData';
import type {PersonalDetailsList, Report, ReportAction, ReportActions, Transaction} from '@src/types/onyx';

import type {ListRenderItem} from '@shopify/flash-list';
import type {LayoutChangeEvent} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/core';
import React, {useEffect, useRef, useState} from 'react';
import Onyx from 'react-native-onyx';

import type {MoneyRequestReportPreviewProps} from './types';

import MoneyRequestReportPreviewContent from './MoneyRequestReportPreviewContent';
import ReportPreviewTransaction from './ReportPreviewTransaction';
import resolvePressOrigin from './resolvePressOrigin';

const hasReportActionsSelector = (reportActions: OnyxEntry<ReportActions>) => Object.keys(reportActions ?? {}).length > 0;

// The stagger between the report and the expense that design asked for: https://github.com/Expensify/App/pull/92546#issuecomment-4687440972
const PRESSED_EXPENSE_CASCADE_DELAY = 180;

function isLiveIOUAction(reportAction: OnyxEntry<ReportAction>): reportAction is ReportAction {
    return !!reportAction && !isDeletedAction(reportAction) && reportAction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
}

/**
 * Paying, approving or rejecting an expense adds more IOU actions for the same transaction, and their threads show a
 * system message instead of the expense. Any of them can be cached before the action that created the expense, so only
 * that action counts. A sent-money report has no such action, but its pay action makes the report open instead of the
 * expense before this is asked.
 */
function getExpenseIOUAction(transaction: Transaction): OnyxEntry<ReportAction> {
    const firstIOUAction = getIOUActionForReportID(transaction.reportID, transaction.transactionID);
    if (!firstIOUAction || !!getExpenseCreationTransactionID(firstIOUAction)) {
        return firstIOUAction;
    }
    return getExpenseCreationIOUActionForTransactionID(Object.values(getAllReportActions(transaction.reportID) ?? {}), transaction.transactionID);
}

/**
 * The lists live in their own hook so React Compiler can keep them between renders. In the component below, hooks called after
 * them prevent that, and a re-render without new data (such as a panel opening over the chat) redrew every expense of every card.
 */
function useReportPreviewTransactions(iouReportID: string | undefined, isOffline: boolean) {
    const reportTransactionsCollection = useReportTransactionsCollection(iouReportID);
    // Full set of the report's transactions (matches ReportUtils' `getReportTransactions`). Used for the receipt/scan/
    // reimbursable derivations so they include optimistically-deleted rows, exactly as before the decomposition.
    const allReportTransactions = Object.values(reportTransactionsCollection ?? {}).filter((transaction): transaction is Transaction => !!transaction);
    const transactions = allReportTransactions.filter((transaction) => isOffline || transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    return {allReportTransactions, transactions, transactionsWithReceipts: getTransactionsWithReceipts(allReportTransactions)};
}

function MoneyRequestReportPreview({
    iouReportID,
    iouReport,
    policyID,
    chatReportID,
    chatReport,
    action,
    isHovered = false,
    isWhisper = false,
    onPaymentOptionsShow,
    onPaymentOptionsHide,
    shouldShowBorder,
}: MoneyRequestReportPreviewProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {shouldUseNarrowLayout, isSmallScreenWidth} = useResponsiveLayout();
    const {markReportRHPWidth} = useWideRHPActions();
    const {email: currentUserEmail, accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const invoiceReceiverPolicyID = chatReport?.invoiceReceiver && 'policyID' in chatReport.invoiceReceiver ? chatReport.invoiceReceiver.policyID : undefined;
    const [invoiceReceiverPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(invoiceReceiverPolicyID)}`);
    const invoiceReceiverAccountID = chatReport?.invoiceReceiver && 'accountID' in chatReport.invoiceReceiver ? chatReport.invoiceReceiver.accountID : undefined;
    const [invoiceReceiverPersonalDetail] = usePersonalDetail(invoiceReceiverAccountID);
    const {isOffline} = useNetwork();
    const {allReportTransactions, transactions, transactionsWithReceipts} = useReportPreviewTransactions(iouReportID, isOffline);
    const orderedTransactionsRef = useRef<Transaction[]>([]);
    const handleOrderedTransactionsChange = (orderedTransactions: Transaction[]) => {
        orderedTransactionsRef.current = orderedTransactions;
    };
    const [hasIOUReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(iouReportID)}`, {
        selector: hasReportActionsSelector,
    });
    const pendingExpenseTransactionRef = useRef<{
        transaction: Transaction;
        originRoute: string;
        conciergeChat: OnyxEntry<Report>;
        guidedSetupAndTourStatus: ReturnType<typeof guidedSetupAndTourStatusSelector>;
    } | null>(null);
    // Subscribing to the whole action list re-rendered every card on each write, and a split writes a burst of
    // them. Narrow it to the one action a deferred press is waiting for, so nothing pending means nothing changes.
    const pendingPressActionCountSelector = (reportActions: OnyxEntry<ReportActions>) => {
        if (!pendingExpenseTransactionRef.current) {
            return undefined;
        }
        return Object.keys(reportActions ?? {}).length;
    };
    const [pendingPressActionCount] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(iouReportID)}`, {
        selector: pendingPressActionCountSelector,
    });
    const [isLoadingInitialIOUReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${getNonEmptyStringOnyxID(iouReportID)}`, {
        selector: isLoadingInitialReportActionsSelector,
    });
    const cascadeTimerRef = useRef<{timer: ReturnType<typeof setTimeout>; release: () => void} | null>(null);
    const hasNonReimbursableTransactions = hasNonReimbursableTransactionsTransactionUtils(allReportTransactions);
    const areAllRequestsBeingSmartScanned = areAllRequestsBeingSmartScannedReportUtils(action, allReportTransactions);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getPolicyIDOrDefault(policyID)}`, {selector: reportPreviewPolicySelector});
    const [fullPolicySnapshotLastModified] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}${getNonEmptyStringOnyxID(policyID)}`, {
        selector: fullPolicySnapshotLastModifiedSelector,
    });
    const lastTransaction = transactions?.at(0);
    const lastTransactionViolations = useTransactionViolations(lastTransaction?.transactionID, true, undefined, policy?.id === iouReport?.policyID ? policy : undefined);
    const isTrackExpenseAction = isTrackExpenseActionReportActionsUtils(action);
    const isSplitBillAction = isSplitBillActionReportActionsUtils(action);
    const {shouldUseSingleExpenseTableView} = useSingleExpenseReportView();

    const widthsRef = useRef<{currentWidth: number | null; currentWrapperWidth: number | null}>({currentWidth: null, currentWrapperWidth: null});
    const [widths, setWidths] = useState({currentWidth: 0, currentWrapperWidth: 0});

    const updateWidths = () => {
        const {currentWidth, currentWrapperWidth} = widthsRef.current;

        if (currentWidth && currentWrapperWidth) {
            setWidths({currentWidth, currentWrapperWidth});
        }
    };

    const onCarouselLayout = (e: LayoutChangeEvent) => {
        const newWidth = e.nativeEvent.layout.width;
        if (widthsRef.current.currentWidth !== newWidth) {
            widthsRef.current.currentWidth = newWidth;
            updateWidths();
        }
    };
    const onWrapperLayout = (e: LayoutChangeEvent) => {
        const newWrapperWidth = e.nativeEvent.layout.width;
        if (widthsRef.current.currentWrapperWidth !== newWrapperWidth) {
            widthsRef.current.currentWrapperWidth = newWrapperWidth;
            updateWidths();
        }
    };

    const reportPreviewStyles = StyleUtils.getMoneyRequestReportPreviewStyle(shouldUseNarrowLayout, transactions.length, widths.currentWidth, widths.currentWrapperWidth);
    const shouldShowPayerAndReceiver =
        !(!isIOUReport(iouReport) && action.childType !== CONST.REPORT.TYPE.IOU) && transactions.some((transaction) => (Number(transaction?.modifiedAmount) || transaction?.amount) < 0);

    // A single-expense report shows its expense itself, so pressing the expense opens the report. In the table view the
    // report lists it as a row instead, so the press opens the expense, as it does on a report with several expenses.
    // The report actions are read when the press is handled, because a sent-money report keeps showing its expense and
    // only its pay action tells it apart.
    const isExpenseShownByReport = () =>
        transactions.length <= 1 && !(shouldUseSingleExpenseTableView && canUseSingleExpenseTableView(iouReport, transactions, Object.values(getAllReportActions(iouReportID))));

    // The expenses a press on this preview can page through, in the order the preview shows them.
    const getOpenableTransactionIDs = () =>
        (orderedTransactionsRef.current.length > 0 ? orderedTransactionsRef.current : transactions)
            .filter((pressedTransaction) => !isTransactionPendingDelete(pressedTransaction))
            .map((pressedTransaction) => pressedTransaction.transactionID);

    const cancelPendingPress = () => {
        pendingExpenseTransactionRef.current = null;
        if (!cascadeTimerRef.current) {
            return;
        }
        clearTimeout(cascadeTimerRef.current.timer);
        cascadeTimerRef.current.release();
        cascadeTimerRef.current = null;
    };

    const openReportFromPreview = () => {
        if (!iouReportID || contextMenuRef.current?.isContextMenuOpening) {
            return;
        }

        const routeAtPress = Navigation.getActiveRoute();
        cancelPendingPress();

        // "View" pressed inside the cascade window lands on a report a card press already opened, so there is
        // nothing left to push; pushing it again would nest the report under itself.
        const {wasPressedFromReport, backTo} = resolvePressOrigin(routeAtPress, isSmallScreenWidth ? `r/${iouReportID}` : `e/${iouReportID}`);
        if (wasPressedFromReport) {
            return;
        }

        startSpan(`${CONST.TELEMETRY.SPAN_OPEN_REPORT}_${iouReportID}`, {
            name: 'MoneyRequestReportPreview',
            op: CONST.TELEMETRY.SPAN_OPEN_REPORT,
        });

        // Opening the report hands the carousel over to it. A one-expense report shows that expense directly, so a
        // carousel left behind by another screen (e.g. the Spend page's results, still mounted under the RHP) would
        // otherwise put arrows on it that page to expenses outside this report, such as one in the self DM.
        setActiveTransactionIDs(getOpenableTransactionIDs(), {source: CAROUSEL_SOURCE.reportPreview(iouReportID)});

        // Small screens navigate to full report view since super wide RHP
        // is not available on narrow layouts and would break the navigation logic.
        if (isSmallScreenWidth) {
            Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(iouReportID, undefined, undefined, backTo));
        } else {
            Navigation.navigate(ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: iouReportID, backTo}));
        }
    };
    const [hasOnceLoadedReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${chatReportID}`, {
        selector: hasOnceLoadedReportActionsSelector,
    });
    const [pendingNewTransactions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${chatReportID}`, {
        selector: pendingNewTransactionsSelector,
    });
    const isFocused = useIsFocused();
    const isReportVisible = useIsScreenVisible();
    const newTransactions = useNewTransactions({
        hasOnceLoadedReportActions,
        transactions,
        arrivedTransactionCount: allReportTransactions.length,
        expectedTransactionCount: iouReport?.transactionCount ?? 0,
        transactionsReportID: iouReportID,
        pendingNewTransactions,
        railReportID: chatReportID,
        isReportVisible,
    });
    const newTransactionIDs = new Set(newTransactions.map((transaction) => transaction.transactionID));

    const transactionPreviewContainerStyles = [styles.h100, reportPreviewStyles.transactionPreviewCarouselStyle];

    const resolveChildReportID = (
        transaction: Transaction,
        conciergeChat: OnyxEntry<Report>,
        personalDetails: OnyxEntry<PersonalDetailsList>,
        guidedSetupAndTourStatus: ReturnType<typeof guidedSetupAndTourStatusSelector>,
    ) => {
        let transactionIOUAction = getExpenseIOUAction(transaction);
        if (transactionIOUAction && !isLiveIOUAction(transactionIOUAction)) {
            const liveIOUAction = getExpenseCreationIOUActionForTransactionID(
                Object.values(getAllReportActions(transaction.reportID) ?? {}).filter(isLiveIOUAction),
                transaction.transactionID,
            );
            if (!liveIOUAction) {
                return undefined;
            }
            transactionIOUAction = liveIOUAction;
        }
        let childReportID = transactionIOUAction?.childReportID ?? transaction.transactionThreadReportID;
        if (childReportID) {
            const existingThread = getReportOrDraftReport({reportID: childReportID});
            if (existingThread && !existingThread.reportID) {
                return undefined;
            }
            setOptimisticTransactionThread(childReportID, iouReport?.reportID ?? transaction.reportID, transactionIOUAction?.reportActionID, iouReport?.policyID ?? policyID);
        } else if (transactionIOUAction?.reportActionID) {
            const transactionID = isMoneyRequestAction(transactionIOUAction) ? getOriginalMessage(transactionIOUAction)?.IOUTransactionID : undefined;
            if (transactionID) {
                childReportID = createTransactionThreadReport({
                    introSelected,
                    conciergeChat,
                    currentUserLogin: currentUserEmail ?? '',
                    currentUserAccountID,
                    iouReport,
                    iouReportAction: transactionIOUAction,
                    personalDetails,
                    isSelfTourViewed: guidedSetupAndTourStatus.isSelfTourViewed,
                    hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus.hasCompletedGuidedSetupFlow,
                    fullPolicySnapshotLastModified,
                })?.reportID;
            }
        }
        return childReportID;
    };

    // `routeAtPress` is captured when the user pressed, not read live: a second press inside the cascade window
    // runs after the first press already navigated, so the live route is the report we opened and `backTo` would
    // point at itself.
    const navigateToExpense = (childReportID: string, routeAtPress: string) => {
        startSpan(`${CONST.TELEMETRY.SPAN_OPEN_REPORT}_${childReportID}`, {
            name: 'MoneyRequestReportPreview.Transaction',
            op: CONST.TELEMETRY.SPAN_OPEN_REPORT,
        });

        const openableTransactionIDs = getOpenableTransactionIDs();

        // This press owns the carousel it seeds. Without a source the list was unowned, so no screen could
        // release it and every other writer was free to overwrite it while the expense was still open.
        const carouselSource = CAROUSEL_SOURCE.reportPreview(iouReportID);

        if (isSmallScreenWidth && iouReportID) {
            const {wasPressedFromReport, backTo} = resolvePressOrigin(routeAtPress, `r/${iouReportID}`);
            const reportRoute = ROUTES.REPORT_WITH_ID.getRoute(iouReportID, undefined, undefined, backTo);
            if (!wasPressedFromReport) {
                Navigation.navigate(reportRoute);
            }
            setActiveTransactionIDs(openableTransactionIDs, {source: carouselSource});
            Navigation.navigate(ROUTES.SEARCH_REPORT.getRoute({reportID: childReportID, backTo: reportRoute}));
            return;
        }

        if (isSmallScreenWidth) {
            setActiveTransactionIDs(openableTransactionIDs, {source: carouselSource});
            Navigation.navigate(ROUTES.SEARCH_REPORT.getRoute({reportID: childReportID, backTo: routeAtPress}));
            return;
        }

        if (iouReportID) {
            const {wasPressedFromReport, backTo} = resolvePressOrigin(routeAtPress, `e/${iouReportID}`);
            const reportRoute = ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: iouReportID, backTo});
            markReportRHPWidth(iouReportID, 'super-wide');
            if (!wasPressedFromReport) {
                Navigation.navigate(reportRoute);
            }
            const seeded = setActiveTransactionIDs(openableTransactionIDs, {source: carouselSource});
            markReportRHPWidth(childReportID, 'wide');
            const release = () => {
                // Drops the widths this press left, so a later visit to either report isn't widened by them.
                clearPendingRHPWidth(childReportID);
                clearPendingRHPWidth(iouReportID);
                seeded.then(() => {
                    if (getActiveTransactionIDs().ids !== openableTransactionIDs) {
                        return;
                    }
                    clearActiveTransactionIDsForSource(carouselSource);
                });
            };
            const timer = setTimeout(() => {
                cascadeTimerRef.current = null;
                if (!Navigation.isActiveRoute(reportRoute)) {
                    release();
                    return;
                }
                Navigation.navigate(ROUTES.SEARCH_REPORT.getRoute({reportID: childReportID, backTo: reportRoute}));
            }, PRESSED_EXPENSE_CASCADE_DELAY);
            cascadeTimerRef.current = {timer, release};
            return;
        }

        setActiveTransactionIDs(openableTransactionIDs, {source: carouselSource}).then(() => {
            markReportRHPWidth(childReportID, 'wide');
            Navigation.navigate(ROUTES.SEARCH_REPORT.getRoute({reportID: childReportID, backTo: routeAtPress}));
        });
    };

    const openTransactionFromPreview = async (transaction: Transaction) => {
        if (contextMenuRef.current?.isContextMenuOpening) {
            return;
        }

        const routeAtPress = Navigation.getActiveRoute();

        pendingExpenseTransactionRef.current = null;
        if (cascadeTimerRef.current) {
            clearTimeout(cascadeTimerRef.current.timer);
            cascadeTimerRef.current.release();
            cascadeTimerRef.current = null;
        }

        if (isExpenseShownByReport()) {
            openReportFromPreview();
            return;
        }

        if (transaction.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            openReportFromPreview();
            return;
        }

        // Read once per press and carry it to the deferred continuation below, which runs in an effect and must not read Onyx itself.
        // The onboarding flag rides along in the same multiGet, so a press costs no extra round trip, and resolveChildReportID needs
        // it even when the report actions are already cached.
        const [conciergeReportID, onboarding] = await Onyx.multiGet([ONYXKEYS.CONCIERGE_REPORT_ID, ONYXKEYS.NVP_ONBOARDING]);
        const conciergeChat = await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
        const guidedSetupAndTourStatus = guidedSetupAndTourStatusSelector(onboarding);
        const personalDetails = getAllPersonalDetails();
        const isIOUActionLoaded = !!getExpenseIOUAction(transaction);
        // A lone expense gets here only in the table view, where a sent-money report still opens itself. Only an IOU report
        // can be a sent-money report, and only its pay action shows that, so leave the expense's thread unresolved, because
        // resolving it can create a thread. The press then waits for the report actions to load below, or opens the report offline.
        const shouldWaitForSentMoneyCheck = !isIOUActionLoaded && !!iouReportID && transactions.length <= 1 && isIOUReport(iouReport);
        const childReportID = shouldWaitForSentMoneyCheck ? undefined : resolveChildReportID(transaction, conciergeChat, personalDetails, guidedSetupAndTourStatus);
        const fullPolicySnapshot = policyID && fullPolicySnapshotLastModified ? {policyID, lastModified: fullPolicySnapshotLastModified} : undefined;
        if (childReportID) {
            if (!isIOUActionLoaded && iouReportID) {
                if (isOffline) {
                    openReportFromPreview();
                    return;
                }
                openReport({
                    reportID: iouReportID,
                    introSelected,
                    conciergeChat,
                    currentUserAccountID,
                    isSelfTourViewed: guidedSetupAndTourStatus.isSelfTourViewed,
                    hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus.hasCompletedGuidedSetupFlow,
                    hasReportActions: !!hasIOUReportActions,
                    fullPolicySnapshot,
                });
            }
            navigateToExpense(childReportID, routeAtPress);
            return;
        }

        if (!isIOUActionLoaded && iouReportID && !isOffline) {
            pendingExpenseTransactionRef.current = {transaction, originRoute: routeAtPress, conciergeChat, guidedSetupAndTourStatus};
            openReport({
                reportID: iouReportID,
                introSelected,
                conciergeChat,
                currentUserAccountID,
                isSelfTourViewed: guidedSetupAndTourStatus.isSelfTourViewed,
                hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus.hasCompletedGuidedSetupFlow,
                hasReportActions: !!hasIOUReportActions,
                fullPolicySnapshot,
            });
            return;
        }

        openReportFromPreview();
    };

    useEffect(() => {
        const pendingPress = pendingExpenseTransactionRef.current;
        if (!pendingPress || isLoadingInitialIOUReportActions) {
            return;
        }
        if (!isFocused || Navigation.getActiveRoute() !== pendingPress.originRoute) {
            pendingExpenseTransactionRef.current = null;
            return;
        }
        // The press may have come before the report actions loaded, when a sent-money report looks like any other
        // single-expense report. Check whether the report opens instead before resolving the expense's thread,
        // because resolving it can create a thread that never opens.
        if (isExpenseShownByReport()) {
            pendingExpenseTransactionRef.current = null;
            openReportFromPreview();
            return;
        }
        const childReportID = resolveChildReportID(pendingPress.transaction, pendingPress.conciergeChat, getAllPersonalDetails(), pendingPress.guidedSetupAndTourStatus);
        if (childReportID) {
            pendingExpenseTransactionRef.current = null;
            navigateToExpense(childReportID, pendingPress.originRoute);
            return;
        }
        pendingExpenseTransactionRef.current = null;
        openReportFromPreview();
    }, [pendingPressActionCount, isFocused, isLoadingInitialIOUReportActions, navigateToExpense, openReportFromPreview, resolveChildReportID, isExpenseShownByReport]);

    useEffect(
        () => () => {
            if (!cascadeTimerRef.current) {
                return;
            }
            clearTimeout(cascadeTimerRef.current.timer);
            cascadeTimerRef.current.release();
            cascadeTimerRef.current = null;
        },
        [],
    );

    const renderItem: ListRenderItem<Transaction> = ({item}) => {
        return (
            <ReportPreviewTransaction
                transaction={item}
                chatReport={chatReport}
                contextAction={action}
                isBillSplit={isSplitBillAction}
                isTrackExpense={isTrackExpenseAction}
                isWhisper={isWhisper}
                isHovered={isHovered}
                iouReportID={iouReportID}
                containerStyles={transactionPreviewContainerStyles}
                transactionPreviewWidth={reportPreviewStyles.transactionPreviewCarouselStyle.width}
                reportPreviewAction={action}
                onPreviewPressed={() => {
                    openTransactionFromPreview(item);
                }}
                shouldShowPayerAndReceiver={shouldShowPayerAndReceiver}
                shouldHighlight={!!newTransactionIDs?.has(item.transactionID)}
            />
        );
    };

    return (
        <MoneyRequestReportPreviewContent
            newTransactionIDs={newTransactionIDs}
            iouReportID={iouReportID}
            chatReportID={chatReportID}
            iouReport={iouReport}
            chatReport={chatReport}
            action={action}
            containerStyles={[reportPreviewStyles.componentStyle]}
            isHovered={isHovered}
            isWhisper={isWhisper}
            onPaymentOptionsShow={onPaymentOptionsShow}
            onPaymentOptionsHide={onPaymentOptionsHide}
            transactions={transactions}
            transactionsWithReceipts={transactionsWithReceipts}
            hasNonReimbursableTransactions={hasNonReimbursableTransactions}
            areAllRequestsBeingSmartScanned={areAllRequestsBeingSmartScanned}
            policy={policy}
            invoiceReceiverPersonalDetail={invoiceReceiverPersonalDetail}
            invoiceReceiverPolicy={invoiceReceiverPolicy}
            lastTransactionViolations={lastTransactionViolations}
            renderTransactionItem={renderItem}
            onOrderedTransactionsChange={handleOrderedTransactionsChange}
            onCarouselLayout={onCarouselLayout}
            onWrapperLayout={onWrapperLayout}
            currentWidth={widths.currentWidth}
            reportPreviewStyles={reportPreviewStyles}
            onPress={openReportFromPreview}
            shouldShowBorder={shouldShowBorder}
            forwardedFSClass={CONST.FULLSTORY.CLASS.UNMASK}
        />
    );
}

export default MoneyRequestReportPreview;
