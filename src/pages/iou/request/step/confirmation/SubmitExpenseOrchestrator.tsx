import useOnyx from '@hooks/useOnyx';
import type {AfterTransition} from '@hooks/usePreMountDestination';
import usePressLoading from '@hooks/usePressLoading';

import {armTransitionBarrier} from '@libs/API';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import Log from '@libs/Log';
import {releaseFlowDiscardPromptSuppression, suppressFlowDiscardPrompt} from '@libs/Navigation/helpers/discardPromptState';
import isReportOpenInRHP from '@libs/Navigation/helpers/isReportOpenInRHP';
import isReportOpenInSuperWideRHP from '@libs/Navigation/helpers/isReportOpenInSuperWideRHP';
import isReportTopmostSplitNavigator from '@libs/Navigation/helpers/isReportTopmostSplitNavigator';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import isSidePanelOpen from '@libs/Navigation/helpers/isSidePanelOpen';
import markPendingWriteForSearchPage from '@libs/Navigation/helpers/markPendingWriteForSearchPage';
import runAfterClosingScreenUnmount from '@libs/Navigation/helpers/runAfterClosingScreenUnmount';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import {holdPendingSearchWriteFlush, markPendingSearchWrite, releasePendingSearchWriteFlush} from '@libs/pendingSearchWrite';
import {trackPendingSubmitWriteForReport} from '@libs/pendingSubmitWrite';
import type {PendingSubmitWrite} from '@libs/pendingSubmitWrite';
import {getReportOrDraftReport, isMoneyRequestReport} from '@libs/ReportUtils';
import {getSearchKeyForDataType} from '@libs/SearchKeyUtils';
import {buildCannedSearchQuery, getCurrentSearchQueryJSON} from '@libs/SearchQueryUtils';
import getSubmitExpenseScenario from '@libs/telemetry/getSubmitExpenseScenario';
import {setFastPath, setPendingSubmitFollowUpAction, startTracking} from '@libs/telemetry/submitFollowUpAction';

import hasLocationPermission from '@pages/iou/request/step/IOURequestStepScan/LocationPermission/hasLocationPermission';

import {IMMEDIATE, markBarrierAsImmediate} from '@userActions/IOU/resolveWriteBarrier';

import type {IOUType} from '@src/CONST';
import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Receipt} from '@src/types/onyx/Transaction';

import type React from 'react';

import {useEffect, useRef, useState} from 'react';

import type {SubmitHandler, SubmitNavigationSnapshot} from './getSubmitHandler';
import type {CreateTransactionParams} from './submission/types';

import getSubmitExpenseSearchType from './getSubmitExpenseSearchType';
import {getSubmitHandler, SUBMIT_HANDLER} from './getSubmitHandler';
import {dismissOnly, dismissRHPToReport, dismissSuperWideRHP, dismissWideToNewSearchType, executeDismissModalStrategy} from './submitDismissStrategies';

type SubmitExpenseOrchestratorRenderProps = {
    onConfirm: () => void;
    isConfirming: boolean;
};

type SubmitExpenseOrchestratorProps = {
    /**
     * Calls the appropriate IOU action (requestMoney, trackExpense, etc.) to create the transaction.
     * `writeBarrier`, when given, is what the resulting API write waits on before applying its
     * optimistic data - so the re-render wave lands after the dismiss animation instead of during it.
     * Returns true when the write is still coming after the call returns (e.g. handed off to a GPS lookup).
     */
    createTransaction: (params: CreateTransactionParams) => boolean;

    /** Report that the expense will land on (undefined when destination is unknown, e.g. global create to Search). */
    destinationReportID: string | undefined;

    /** Whether the flow was started from the global FAB (affects which fast paths are eligible). */
    isFromGlobalCreate: boolean;

    /** Current IOU type (request, split, track, send, invoice, etc.). */
    iouType: IOUType;

    /**
     * Whether the sole recipient resolves to the current user's self-DM while the route iouType is still CREATE
     * (new manual expense flow). Such a submit is routed through trackExpense, so it must navigate to the self-DM
     * report like a TRACK expense instead of taking the global-create Search path.
     */
    isSelfDMDestination: boolean;

    /**
     * Whether the user onboarded as "Something else" (LOOKING_AROUND). Such users have no workspace, so a global-create
     * expense is routed to Spend > Expenses (Search) instead of dismissing into their self-DM report.
     */
    isLookingAroundUser: boolean;

    /** Request sub-type (manual, scan, distance). Used for telemetry scenario derivation. */
    requestType: string | undefined;

    /** Whether the user can be navigated to Search after submit (derived from iouType eligibility). */
    canDismissFromSearch: boolean;

    /** Whether the distance request requires GPS permission before submitting. */
    gpsRequired: boolean;

    /** True when the transaction is a distance (mileage) request. */
    isDistanceRequest: boolean;

    /** True when moving a self-tracked expense to someone else. */
    isMovingTransactionFromTrackExpense: boolean;

    /** True when the expense is not yet associated with a report. */
    isUnreported: boolean;

    /** True when categorizing a previously tracked expense. */
    isCategorizingTrackExpense: boolean;

    /** True when sharing a tracked expense with someone. */
    isSharingTrackExpense: boolean;

    /** True when the expense is a per-diem type. */
    isPerDiemRequest: boolean;

    /** Receipt files attached to the transaction (keyed by receipt hash). */
    receiptFiles: Record<string, Receipt | undefined>;

    /** Persisted flag on the transaction: flow originated from the global create button. */
    isFromGlobalCreateOnTransaction: boolean;

    /** Persisted flag on the transaction: flow originated from the floating action button. */
    isFromFloatingActionButtonOnTransaction: boolean;

    /** Render prop receiving onConfirm and isConfirming. */
    children: (props: SubmitExpenseOrchestratorRenderProps) => React.ReactNode;

    /** Reveals the pre-mounted destination behind the confirmation RHP and dismisses the modal. */
    revealPreMountDestination: (afterTransition?: AfterTransition) => void;

    /** Whether the user has closed the create flow. Going back one step inside it doesn't count. */
    hasLeftFlow: () => boolean;

    /** Whether another screen is open instead of the confirmation, also when the user only went back one step. */
    hasLeftConfirmation: () => boolean;

    /** Ends a submitted flow that another panel covers: removes the pre-mounted destination and closes the flow once the user comes back to it. */
    finishCoveredFlow: () => void;
};

/**
 * Encapsulates the submit-expense navigation orchestration: telemetry lifecycle,
 * dismiss animation coordination and deferred writes.
 * Exposes `onConfirm` and `isConfirming` via a render prop so the parent only
 * needs to wire them to `MoneyRequestConfirmationList`.
 *
 * The decision tree (which handler to invoke) is extracted into the pure
 * `getSubmitHandler()` function (see getSubmitHandler.ts) for isolated
 * testability. This component maps the returned handler name to the
 * corresponding side-effectful implementation.
 */
function SubmitExpenseOrchestrator({
    createTransaction,
    destinationReportID,
    isFromGlobalCreate,
    iouType,
    isSelfDMDestination,
    isLookingAroundUser,
    requestType,
    canDismissFromSearch,
    gpsRequired,
    isDistanceRequest,
    isMovingTransactionFromTrackExpense,
    isUnreported,
    isCategorizingTrackExpense,
    isSharingTrackExpense,
    isPerDiemRequest,
    receiptFiles,
    isFromGlobalCreateOnTransaction,
    isFromFloatingActionButtonOnTransaction,
    revealPreMountDestination,
    hasLeftFlow,
    hasLeftConfirmation,
    finishCoveredFlow,
    children,
}: SubmitExpenseOrchestratorProps) {
    const [destinationReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${destinationReportID}`);
    const [destinationReportDraft] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${destinationReportID}`);
    const [isConfirming, setIsConfirming] = useState(false);
    const {startWithLoading} = usePressLoading();
    const confirmingSafetyTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    useEffect(() => {
        if (!isConfirming) {
            clearTimeout(confirmingSafetyTimeout.current);
            return;
        }
        // *5: longer than ReportScreen's *3 deferral timeout because this guards
        // against stuck confirming state across all handler paths including
        // TransitionTracker + afterTransition chains that may take longer.
        confirmingSafetyTimeout.current = setTimeout(() => setIsConfirming(false), CONST.MAX_TRANSITION_DURATION_MS * 5);
        return () => clearTimeout(confirmingSafetyTimeout.current);
    }, [isConfirming]);

    // Unified from both prop (isFromGlobalCreate) and transaction flags because
    // the transaction flags are the source of truth — the prop is derived from
    // the same transaction at mount time. Either source being true is sufficient
    // for correct handler selection (e.g. SEARCH_DISMISS) and telemetry.
    const isFromGlobalCreateFromTransaction = !!(isFromGlobalCreateOnTransaction || isFromFloatingActionButtonOnTransaction);
    const isFromGlobalCreateForNavigation = !!(isFromGlobalCreate || isFromGlobalCreateFromTransaction);

    const startSubmitSpans = () => {
        const hasReceiptFiles = Object.values(receiptFiles).some((receipt) => !!receipt);
        const scenario = getSubmitExpenseScenario({
            iouType,
            isDistanceRequest,
            isMovingTransactionFromTrackExpense,
            isUnreported,
            isCategorizingTrackExpense,
            isSharingTrackExpense,
            isPerDiemRequest,
            isFromGlobalCreate: isFromGlobalCreateForNavigation,
            hasReceiptFiles,
        });

        startTracking({
            scenario,
            iouType,
            requestType: requestType ?? 'unknown',
            isFromGlobalCreate: isFromGlobalCreateForNavigation,
            hasReceipt: hasReceiptFiles,
        });
    };

    // Captures navigation state at decision time for getSubmitHandler. Some handlers
    // re-read live state (e.g. getIsNarrowLayout, focused Reports state) for execution
    // details - this is safe because snapshot + handler run in the same synchronous block.
    const buildNavigationSnapshot = (rootState: ReturnType<typeof navigationRef.getRootState>): SubmitNavigationSnapshot => {
        const isPreInserted = Navigation.getIsFullscreenPreInsertedUnderRHP();
        return {
            isPreInserted,
            isReportPreInserted: isPreInserted && Navigation.getPreInsertedFullscreenRouteName() === NAVIGATORS.REPORTS_SPLIT_NAVIGATOR,
            isFromGlobalCreate: isFromGlobalCreateForNavigation,
            canDismissFromSearch,
            navigatesToDestinationReport: iouType === CONST.IOU.TYPE.SPLIT || iouType === CONST.IOU.TYPE.TRACK || isSelfDMDestination,
            destinationReportID,
            isReportInRHP: isReportOpenInRHP(rootState),
            isReportTopmostSplit: isReportTopmostSplitNavigator(),
            isSearchTopmostFullScreen: isSearchTopmostFullScreenRoute(),
            isDestinationReportLoaded: !!destinationReportID && !!getReportOrDraftReport({reportID: destinationReportID, report: destinationReport})?.reportID,
            isLookingAroundUser,
            isSelfDMDestination,
        };
    };

    // Fast-path handlers defer createTransaction until after the dismiss animation completes
    // via dismissModal's afterTransition callback (backed by TransitionTracker). This prevents
    // heavy optimistic Onyx writes from blocking the JS thread during the RHP slide-out animation.
    const handleSearchPreInsert = (locationPermissionGranted: boolean) => {
        setFastPath(CONST.TELEMETRY.FAST_PATH_HANDLER.SEARCH_PRE_INSERT, CONST.TELEMETRY.SUBMIT_OPTIMIZATION.PRE_INSERT, CONST.TELEMETRY.SUBMIT_OPTIMIZATION.DISMISS_FIRST);
        setPendingSubmitFollowUpAction(CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.NAVIGATE_TO_SEARCH);
        markPendingSearchWrite();
        revealPreMountDestination(() => {
            // The Search screen was pre-inserted before the modal opened, so the nav stack is already correct and
            // createTransaction's post-create cleanup (navigateAfterExpenseCreate) finishes the flow.
            createTransaction({locationPermissionGranted, shouldHandleNavigation: true});
            setIsConfirming(false);
        });
    };

    const handleReportPreInsert = (locationPermissionGranted: boolean) => {
        setFastPath(CONST.TELEMETRY.FAST_PATH_HANDLER.REPORT_PRE_INSERT, CONST.TELEMETRY.SUBMIT_OPTIMIZATION.PRE_INSERT, CONST.TELEMETRY.SUBMIT_OPTIMIZATION.DISMISS_FIRST);
        setPendingSubmitFollowUpAction(CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.DISMISS_MODAL_AND_OPEN_REPORT, destinationReportID);
        // Armed before the reveal, so the barrier attaches to the transition that reveal starts. The pending-write
        // signal clears from the barrier, once the write attaches, not when createTransaction returns.
        const armedBarrier = armTransitionBarrier();
        const pendingWrite = trackPendingSubmitWriteForReport(destinationReportID, armedBarrier.barrier, armedBarrier.cancel);

        const afterTransition = () => {
            const isWriteStillComing = createTransaction({locationPermissionGranted, shouldHandleNavigation: false, writeBarrier: pendingWrite.barrier});
            pendingWrite.settleAfterSubmit(isWriteStillComing);
            setIsConfirming(false);
        };

        // No duplicate-route guard is needed here: getSubmitExpensePreMountDestinationRoute only yields a report route (and thus
        // getSubmitHandler only selects REPORT_PRE_INSERT) when the report is NOT already the topmost fullscreen, so reveal()
        // dismisses over this hook's own pre-inserted route rather than pushing a second copy.
        revealPreMountDestination(afterTransition);
    };

    const handleDismissModalFastPath = (locationPermissionGranted: boolean) => {
        setFastPath(CONST.TELEMETRY.FAST_PATH_HANDLER.DISMISS_MODAL, CONST.TELEMETRY.SUBMIT_OPTIMIZATION.DISMISS_FIRST);
        const shouldPreserveSearchWithPlaceholder = (iouType === CONST.IOU.TYPE.SPLIT || iouType === CONST.IOU.TYPE.TRACK) && isSearchTopmostFullScreenRoute();

        let pendingWrite: PendingSubmitWrite | undefined;

        if (shouldPreserveSearchWithPlaceholder) {
            // Search-destined submissions release on Search's own content layout, not on this dismiss
            // transition, so they take Search's barrier instead of an armed transition one. The signal
            // has to go up here, before the write exists, because Search's placeholder reads it on mount.
            markPendingSearchWrite();
        } else {
            // Armed here, not inside the dismiss callbacks below: the barrier has to attach while this
            // dismiss transition is starting, otherwise it would wait out an unrelated later one.
            // The pending-write signal clears from the barrier once the write attaches, so a GPS lookup
            // between dismiss and write keeps it up.
            const armedBarrier = armTransitionBarrier();
            pendingWrite = trackPendingSubmitWriteForReport(destinationReportID, armedBarrier.barrier, armedBarrier.cancel);
        }

        const runAfterDismiss = () => {
            const isWriteStillComing = createTransaction({locationPermissionGranted, shouldHandleNavigation: false, writeBarrier: pendingWrite?.barrier});
            pendingWrite?.settleAfterSubmit(isWriteStillComing);
            setIsConfirming(false);
        };

        if (isSearchTopmostFullScreenRoute()) {
            dismissOnly(runAfterDismiss);
            return;
        }

        executeDismissModalStrategy(destinationReportID, runAfterDismiss);
    };

    // Primary wide-layout handler and narrow-layout fallback for global-create
    // submissions when Search is already the topmost fullscreen route.
    //
    // Wide: always the handler
    // Narrow: only runs if the user submitted before the pre-insert timer (300ms)
    // elapsed - SEARCH_PRE_INSERT is the primary narrow handler.
    const handleSearchDismiss = (locationPermissionGranted: boolean) => {
        setFastPath(CONST.TELEMETRY.FAST_PATH_HANDLER.SEARCH_DISMISS, CONST.TELEMETRY.SUBMIT_OPTIMIZATION.DISMISS_FIRST);
        const searchType = getSubmitExpenseSearchType(iouType);
        const isSameType = getCurrentSearchQueryJSON()?.type === searchType;
        const isNarrow = getIsNarrowLayout();
        // When the query type matches AND Search is already visible, a simple dismiss suffices.
        // When Search is not visible (e.g. submitting from Home/Settings), we must navigate there.
        const isSearchVisible = isSearchTopmostFullScreenRoute();
        const shouldNavigateToSearch = !isSameType || !isSearchVisible;
        // forceReplace resolves to a no-op for SEARCH.ROOT (it stays on the submitting tab), so skip it for the
        // LOOKING_AROUND self-DM flow to make the navigation to Search actually happen. Other callers keep forceReplace.
        const shouldSkipForceReplace = isFromGlobalCreateForNavigation && isLookingAroundUser && isSelfDMDestination;
        setPendingSubmitFollowUpAction(shouldNavigateToSearch ? CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.NAVIGATE_TO_SEARCH : CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.DISMISS_MODAL_ONLY);
        markPendingSearchWrite();

        const runAfterDismiss = () => {
            createTransaction({locationPermissionGranted, shouldHandleNavigation: false});
            setIsConfirming(false);
        };

        const runAfterSearchDismissRecovery = (afterRecovery?: () => void) => {
            const finish = () => {
                runAfterDismiss();
                afterRecovery?.();
            };

            if (navigationRef.getRootState()?.routes?.at(-1)?.name !== NAVIGATORS.RIGHT_MODAL_NAVIGATOR) {
                finish();
                return;
            }

            Log.info('[SubmitExpenseOrchestrator] Search dismiss recovery: RHP still on top after first dismiss, dismissing again');
            Navigation.dismissModal({
                afterTransition: finish,
            });
        };

        if (shouldNavigateToSearch && !isNarrow) {
            dismissWideToNewSearchType(searchType, runAfterDismiss);
            return;
        }

        // Wide Search refocuses mid-slide and its write re-renders the whole list, so the release is deferred until the RHP is closed
        if (!isNarrow) {
            holdPendingSearchWriteFlush();
        }
        Navigation.dismissModal({
            afterTransition: () => {
                if (!isNarrow) {
                    runAfterClosingScreenUnmount(releasePendingSearchWriteFlush);
                }
                runAfterSearchDismissRecovery(() => {
                    if (!shouldNavigateToSearch) {
                        return;
                    }

                    const searchKey = getSearchKeyForDataType(searchType);
                    Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query: buildCannedSearchQuery({type: searchType}), searchKey}), {forceReplace: !shouldSkipForceReplace});
                });
            },
        });
    };

    const handleDismissToReport = (locationPermissionGranted: boolean) => {
        if (!destinationReportID) {
            // Tracking already started in onSubmit; just override the fast path label.
            Log.warn('[SubmitExpenseOrchestrator] handleDismissToReport reached without destinationReportID - falling back to default submit');
            setFastPath(CONST.TELEMETRY.FAST_PATH_HANDLER.DEFAULT);
            // Matches the handleDefaultSubmit pattern: first rAF yields the JS
            // thread so the current render cycle completes, second rAF delays
            // unblocking the confirm button until the transaction creation has
            // committed to Onyx and a fresh render is queued. The double-rAF
            // is intentionally the same approach used in handleDefaultSubmit so
            // this fallback behaves identically to the standard submit path.
            requestAnimationFrame(() => {
                createTransaction({locationPermissionGranted, shouldHandleNavigation: true});
                requestAnimationFrame(() => {
                    setIsConfirming(false);
                });
            });
            return;
        }

        setFastPath(CONST.TELEMETRY.FAST_PATH_HANDLER.DISMISS_TO_REPORT, CONST.TELEMETRY.SUBMIT_OPTIMIZATION.DISMISS_FIRST);
        setPendingSubmitFollowUpAction(CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.DISMISS_MODAL_AND_OPEN_REPORT, destinationReportID);

        const report = getReportOrDraftReport({reportID: destinationReportID, report: destinationReport});
        const isDestinationEmpty = !!report && isMoneyRequestReport(report) && !report.transactionCount;
        // The write runs after the reveal transition, so there is nothing to wait on. The barrier only exists so the
        // pending-write signal clears when the write attaches, which a GPS lookup can push seconds past createTransaction.
        const pendingWrite = isDestinationEmpty ? trackPendingSubmitWriteForReport(destinationReportID, IMMEDIATE) : undefined;
        if (pendingWrite) {
            markBarrierAsImmediate(pendingWrite.barrier);
        }

        Navigation.revealRouteBeforeDismissingModal(ROUTES.REPORT_WITH_ID.getRoute(destinationReportID), {
            afterTransition: () => {
                const isWriteStillComing = createTransaction({locationPermissionGranted, shouldHandleNavigation: false, writeBarrier: pendingWrite?.barrier});
                pendingWrite?.settleAfterSubmit(isWriteStillComing);
                setIsConfirming(false);
            },
        });
    };

    const handleDefaultSubmit = (locationPermissionGranted: boolean) => {
        setFastPath(CONST.TELEMETRY.FAST_PATH_HANDLER.DEFAULT);
        markPendingWriteForSearchPage(isFromGlobalCreateForNavigation);
        requestAnimationFrame(() => {
            createTransaction({locationPermissionGranted, shouldHandleNavigation: true});
            requestAnimationFrame(() => {
                setIsConfirming(false);
            });
        });
    };

    // The createTransaction call runs inside runAfterDismiss (after the transition completes).
    // When the destination report is empty we raise the pending-write signal so that
    // MoneyRequestReportActionsList shows a loading skeleton instead of the "no expenses"
    // empty state while the dismiss animation plays.
    //
    // Deliberately no transition barrier here: this handler's write executes immediately, so gating it
    // on a transition would only delay it.
    const handleReportInRHPDismiss = (locationPermissionGranted: boolean) => {
        setFastPath(CONST.TELEMETRY.FAST_PATH_HANDLER.REPORT_IN_RHP_DISMISS, CONST.TELEMETRY.SUBMIT_OPTIMIZATION.DISMISS_FIRST);
        const rootState = navigationRef.getRootState();

        const report = destinationReportID ? getReportOrDraftReport({reportID: destinationReportID, report: destinationReport}) : undefined;
        const isDestinationEmpty = !!report && isMoneyRequestReport(report) && !report.transactionCount;
        // No wait here, the barrier resolves at once. It exists so the pending-write signal clears when the write
        // actually goes out, which can be seconds later if a GPS lookup runs first.
        const pendingWrite = isDestinationEmpty ? trackPendingSubmitWriteForReport(destinationReportID, IMMEDIATE) : undefined;
        if (pendingWrite) {
            markBarrierAsImmediate(pendingWrite.barrier);
        }

        const runAfterDismiss = () => {
            const isWriteStillComing = createTransaction({locationPermissionGranted, shouldHandleNavigation: false, writeBarrier: pendingWrite?.barrier});
            pendingWrite?.settleAfterSubmit(isWriteStillComing);
            setIsConfirming(false);
        };

        if (isReportOpenInSuperWideRHP(rootState)) {
            dismissSuperWideRHP(destinationReportID, runAfterDismiss);
            return;
        }

        if (destinationReportID) {
            dismissRHPToReport(destinationReportID, runAfterDismiss, destinationReportDraft ?? {});
            return;
        }

        Log.warn('[SubmitExpenseOrchestrator] handleReportInRHPDismiss reached without destinationReportID - falling back to default submit');
        handleDefaultSubmit(locationPermissionGranted);
    };

    const dispatchSubmitHandler = (locationPermissionGranted: boolean) => {
        const rootState = navigationRef.getRootState();
        // On a busy device the user can leave the flow before this runs. If the side panel is still open, it shows something else
        // by then, such as the report they went back to, and dismissing would close that.
        if (hasLeftFlow() && isSidePanelOpen()) {
            createTransaction({locationPermissionGranted, shouldHandleNavigation: false});
            finishCoveredFlow();
            setIsConfirming(false);
            return;
        }

        startSubmitSpans();
        const snapshot = buildNavigationSnapshot(rootState);
        const handler = getSubmitHandler(snapshot);

        const handlers: Record<SubmitHandler, () => void> = {
            [SUBMIT_HANDLER.SEARCH_PRE_INSERT]: () => handleSearchPreInsert(locationPermissionGranted),
            [SUBMIT_HANDLER.REPORT_PRE_INSERT]: () => handleReportPreInsert(locationPermissionGranted),
            [SUBMIT_HANDLER.DISMISS_MODAL]: () => handleDismissModalFastPath(locationPermissionGranted),
            [SUBMIT_HANDLER.DISMISS_TO_REPORT]: () => handleDismissToReport(locationPermissionGranted),
            [SUBMIT_HANDLER.REPORT_IN_RHP_DISMISS]: () => handleReportInRHPDismiss(locationPermissionGranted),
            [SUBMIT_HANDLER.SEARCH_DISMISS]: () => handleSearchDismiss(locationPermissionGranted),
            [SUBMIT_HANDLER.DEFAULT]: () => handleDefaultSubmit(locationPermissionGranted),
        };

        handlers[handler]();
    };

    // Not wrapped in useCallback: MoneyRequestConfirmationList is React.memo-wrapped, but this
    // matches the pre-existing pattern in IOURequestStepConfirmation. The parent re-renders
    // frequently from Onyx subscriptions anyway, and wrapping this properly would require
    // memoizing every handler + all their captured props for no measurable gain.
    const onConfirm = () => {
        setIsConfirming(true);
        if (gpsRequired) {
            hasLocationPermission().then((isGranted) => dispatchSubmitHandler(isGranted));
            return;
        }
        // The submit work would block the spinner that isConfirming turns on, so it waits until the spinner can be drawn.
        // This also covers the Ctrl+Enter shortcut, which confirms without pressing the button.
        startWithLoading(() => {
            // The user can be back on an earlier step by now. What they typed there is being sent, so closing the flow must not ask about discarding it.
            // A flow that another panel covers is closed by finishCoveredFlow, which doesn't ask.
            if (hasLeftConfirmation() && !hasLeftFlow()) {
                suppressFlowDiscardPrompt();
            }
            try {
                dispatchSubmitHandler(false);
            } catch (error) {
                releaseFlowDiscardPromptSuppression();
                setIsConfirming(false);
                throw error;
            }
        });
    };

    return children({onConfirm, isConfirming});
}

export default SubmitExpenseOrchestrator;
export type {SubmitExpenseOrchestratorProps};
