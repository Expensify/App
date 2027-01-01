import DragAndDropConsumer from '@components/DragAndDrop/Consumer';
import DragAndDropProvider from '@components/DragAndDrop/Provider';
import DropZoneUI from '@components/DropZone/DropZoneUI';
import Header from '@components/Header';
import LoadingIndicator from '@components/LoadingIndicator';
import {usePersonalDetails} from '@components/OnyxListItemProvider';
import PrevNextButtons from '@components/PrevNextButtons';
import ScreenWrapper from '@components/ScreenWrapper';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useFetchRoute from '@hooks/useFetchRoute';
import useFilesValidation from '@hooks/useFilesValidation';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOdometerReceiptStitcher from '@hooks/useOdometerReceiptStitcher';
import useOnyx from '@hooks/useOnyx';
import useParticipantsPolicies from '@hooks/useParticipantsPolicies';
import usePolicyForTransaction from '@hooks/usePolicyForTransaction';
import usePrivateIsArchivedMap from '@hooks/usePrivateIsArchivedMap';
import useReportAttributes from '@hooks/useReportAttributes';
import useReportOrReportDraft from '@hooks/useReportOrReportDraft';
import useStableArrayReference from '@hooks/useStableArrayReference';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import blurActiveElement from '@libs/Accessibility/blurActiveElement';
import {initBulkEditDraftTransaction} from '@libs/actions/IOU/BulkEdit';
import {setMoneyRequestBillable, setDraftHasUserEdits, setMoneyRequestReimbursable} from '@libs/actions/IOU/MoneyRequest';
import {isMobileSafari} from '@libs/Browser';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {
    canEnterNegativeAmount,
    getSelectedWorkspacePolicyID,
    isMovingTransactionFromTrackExpense as isMovingTransactionFromTrackExpenseIOUUtils,
    isSelfDMSoleDestination,
    navigateToStartMoneyRequestStep,
    pickReportForPolicy,
    resolveReportForMoneyRequest,
    shouldShowReceiptEmptyState,
    shouldUseTransactionDraft,
} from '@libs/IOUUtils';
import closeFlowOnReturn from '@libs/Navigation/helpers/closeFlowOnReturn';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getParticipantsOption, getReportOption} from '@libs/OptionsListUtils';
import {getReportOrDraftReport, isMoneyRequestReport, isPolicyExpenseChat as isPolicyExpenseChatUtils} from '@libs/ReportUtils';
import {cancelTracking, getPendingSubmitFollowUpAction, isTracking} from '@libs/telemetry/submitFollowUpAction';
import {
    getRequestType,
    hasReceipt,
    isDistanceRequest as isDistanceRequestTransactionUtils,
    isManualDistanceRequest as isManualDistanceRequestTransactionUtils,
    isOdometerDistanceRequest as isOdometerDistanceRequestTransactionUtils,
    isScanning,
    isScanRequest,
} from '@libs/TransactionUtils';

import CategoryDefaultsSetter from '@pages/iou/request/step/confirmation/CategoryDefaultsSetter';
import ConfirmationCommitMarker from '@pages/iou/request/step/confirmation/ConfirmationCommitMarker';
import DraftWorkspaceOpener from '@pages/iou/request/step/confirmation/DraftWorkspaceOpener';
import ExpenseDefaultsSetter from '@pages/iou/request/step/confirmation/ExpenseDefaultsSetter';
import MoneyRequestInitializer from '@pages/iou/request/step/confirmation/MoneyRequestInitializer';
import ReceiptFileValidator from '@pages/iou/request/step/confirmation/ReceiptFileValidator';
import useSubmissionOnboardingIntent from '@pages/iou/request/step/confirmation/submission/useSubmissionOnboardingIntent';
import useSubmitLock from '@pages/iou/request/step/confirmation/submission/useSubmitLock';
import {resolveSubmissionPath, SUBMISSION_PATH} from '@pages/iou/request/step/confirmation/submission/utils/resolveSubmissionPath';
import TelemetrySpanManager from '@pages/iou/request/step/confirmation/TelemetrySpanManager';
import useReportPickerChoices from '@pages/iou/request/step/IOURequestStepReport/hooks/useReportPickerChoices';
import withFullTransactionOrNotFound from '@pages/iou/request/step/withFullTransactionOrNotFound';
import withWritableReportOrNotFound from '@pages/iou/request/step/withWritableReportOrNotFound';

import {
    copyScanResultsToMovedExpenseDraft,
    getIOURequestPolicyID,
    getSyncedParticipantAccountIDs,
    setMoneyRequestParticipantsFromReport,
    setMoneyRequestParticipantsSyncedAccountIDs,
} from '@userActions/IOU/MoneyRequest';
import {setMoneyRequestReceipt} from '@userActions/IOU/Receipt';

import CONST from '@src/CONST';
import type {IOUType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Report} from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import type {Receipt} from '@src/types/onyx/Transaction';
import type {FileObject} from '@src/types/utils/Attachment';
import type {WebDragEvent} from '@src/types/utils/PlatformTypes';
import KeyboardUtils from '@src/utils/keyboard';

import type {OnyxCollection} from 'react-native-onyx';

import {validTransactionDraftIDsSelector} from '@selectors/TransactionDraft';
import React, {startTransition, useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import type {IOURequestStepConfirmationProps} from './types';
import type {ConfirmationSubmissionParams, ConfirmationVariantProps} from './variants/types';

import useActiveFieldRefocus from './useActiveFieldRefocus';
import useConfirmationDiscardGuard from './useConfirmationDiscardGuard';
import useConfirmationTransactionPager from './useConfirmationTransactionPager';
import useParticipantPickerState from './useParticipantPickerState';
import useSubmitDestinationPreMount from './useSubmitDestinationPreMount';
import DistanceConfirmation from './variants/DistanceConfirmation';
import InvoiceConfirmation from './variants/InvoiceConfirmation';
import PayConfirmation from './variants/PayConfirmation';
import PerDiemConfirmation from './variants/PerDiemConfirmation';
import RequestMoneyConfirmation from './variants/RequestMoneyConfirmation';
import SplitConfirmation from './variants/SplitConfirmation';

type ConfirmationParticipantsParams = Pick<
    Parameters<typeof getReportOption>[0],
    'policy' | 'personalDetails' | 'conciergeReportID' | 'reportAttributesDerived' | 'currentUserAccountID' | 'localize' | 'rules'
> & {
    participants: Participant[] | undefined;
    iouType: IOUType;
    privateIsArchivedMap: ReturnType<typeof usePrivateIsArchivedMap>;
    participantsPolicies: ReturnType<typeof useParticipantsPolicies>;
    reportDrafts: OnyxCollection<Report>;
};

function useConfirmationParticipants({participants, iouType, privateIsArchivedMap, participantsPolicies, reportDrafts, ...reportOptions}: ConfirmationParticipantsParams) {
    // Keep the projected rows immutable across the receipt-validation and list hooks.
    'use memo';

    return (
        participants?.map((participant) => {
            if (participant.isSender && iouType === CONST.IOU.TYPE.INVOICE) {
                return participant;
            }
            const privateIsArchived = privateIsArchivedMap[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${participant.reportID}`];
            const participantReportDraft = reportDrafts?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${participant.reportID}`];
            // Newly created draft workspaces are not in participantsPolicies yet.
            const participantPolicy =
                (participant.policyID ? participantsPolicies[participant.policyID] : reportOptions.policy) ??
                (participant.policyID === reportOptions.policy?.id ? reportOptions.policy : undefined);
            // Phone contacts have an optimistic accountID but no reportID, so keep their participant text.
            return participant.accountID || !participant.reportID
                ? getParticipantsOption(participant, reportOptions.personalDetails, reportOptions.localize.translate, reportOptions.localize.formatPhoneNumber)
                : getReportOption({
                      ...reportOptions,
                      participant,
                      privateIsArchived,
                      policy: participantPolicy,
                      reportDraft: participantReportDraft,
                      pendingDeleteMemberAccountIDs: undefined,
                  });
        }) ?? []
    );
}

/** Bulk edit shows the fields of the report these expenses will be created on. A tracked expense isn't on one. */
function getBulkEditReportType(iouType: IOUType, isPolicyExpenseChat: boolean) {
    if (iouType === CONST.IOU.TYPE.TRACK) {
        return undefined;
    }
    if (iouType === CONST.IOU.TYPE.INVOICE) {
        return CONST.REPORT.TYPE.INVOICE;
    }
    return isPolicyExpenseChat ? CONST.REPORT.TYPE.EXPENSE : CONST.REPORT.TYPE.IOU;
}

function IOURequestStepConfirmationContent({report: reportReal, reportDraft, route, transaction: initialTransaction, shouldHideHeader = false, navigation}: IOURequestStepConfirmationProps) {
    // Read before any other hook, so the hooks' own cost counts as render time rather than time before the render.
    const [renderStartedAt] = useState(() => performance.now());
    const committedAtRef = useRef<number | undefined>(undefined);
    const {convertToDisplayString} = useCurrencyListActions();
    const params = route.params;
    const {iouType, reportID, transactionID: initialTransactionID, action, backToReport, backTo} = params;
    // Only the confirmation step route has this param. Checking `route.name` would not narrow `params`, because the route type covers both screens.
    const participantsAutoAssignedFromRoute = 'participantsAutoAssigned' in params ? params.participantsAutoAssigned : undefined;

    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const personalDetails = usePersonalDetails();

    const {
        transactions,
        transaction,
        existingTransaction,
        optimisticTransaction,
        currentTransactionID,
        currentTransactionIndex,
        setCurrentTransactionID,
        showNextTransaction,
        showPreviousTransaction,
        confirmRemoveCurrentTransaction,
    } = useConfirmationTransactionPager(initialTransaction, initialTransactionID);
    const [participantReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${initialTransaction?.participants?.at(0)?.reportID}`);
    const hasMultipleTransactions = transactions.length > 1;

    // Draft edits must not reapply policy defaults when the transaction IDs have not changed.
    const transactionIDs = useStableArrayReference(transactions.map((item) => item.transactionID));
    const requestType = getRequestType(transaction);
    const isPerDiemRequest = requestType === CONST.IOU.REQUEST_TYPE.PER_DIEM;
    const isUnreported = transaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
    const isCreatingTrackExpense = action === CONST.IOU.ACTION.CREATE && iouType === CONST.IOU.TYPE.TRACK;

    const selectedWorkspacePolicyID = getSelectedWorkspacePolicyID(initialTransaction, action);
    // A workspace with submissions (delayed submission) disabled has no autoReporting, so the new flow seeds the
    // expense onto the self-DM, whose report carries the placeholder '_FAKE_' policy. After selecting that workspace
    // chat via the in-place "To" picker, the route report is still that self-DM; its fake policyID must not shadow
    // the selected participant's report, or the workspace expense fields (Category, etc.) never resolve. See #96576.
    const realPolicyID = selectedWorkspacePolicyID ?? getIOURequestPolicyID(initialTransaction, pickReportForPolicy(reportReal, participantReport));
    const draftPolicyID = getIOURequestPolicyID(initialTransaction, reportDraft);
    const [policyDraft] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${draftPolicyID}`);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [reportNameValuePair] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(transaction?.reportID)}`);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    const expensifyIcons = useMemoizedLazyExpensifyIcons(['ReplaceReceipt', 'SmartScan', 'Pencil', 'Trashcan']);

    /*
     * We want to use a report from the transaction if it exists
     * Also if the report was submitted and delayed submission is on, then we should use an initial report
     * Additionally, if neither reportReal nor reportDraft exist, we fallback to the transactionReport
     * to ensure proper navigation after expense creation.
     */
    const transactionReport = useReportOrReportDraft(transaction?.reportID);
    const reportWithDraftFallback = reportReal ?? reportDraft;
    const shouldHideToSection = isMoneyRequestReport(reportWithDraftFallback);
    const report = resolveReportForMoneyRequest({
        transaction,
        transactionReport,
        routeReport: reportWithDraftFallback,
        reportNameValuePair,
        rules,
    });
    const [reportDrafts] = useOnyx(ONYXKEYS.COLLECTION.REPORT_DRAFT);

    const {policy} = usePolicyForTransaction({
        transaction: initialTransaction,
        reportPolicyID: realPolicyID ?? draftPolicyID,
        action,
        iouType,
        // Categorizing can still create a draft workspace, so policy resolution needs the draft fallback.
        policyDraft,
        isPerDiemRequest,
    });
    const policyID = policy?.id;
    const isDraftPolicy = policy === policyDraft;

    const [policyCategoriesDraft] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES_DRAFT}${draftPolicyID}`);
    const [policyCategoriesReal] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${getNonEmptyStringOnyxID(policyID)}`);

    const [draftTransactionIDs] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT, {
        selector: validTransactionDraftIDsSelector,
    });

    const reportAttributesDerived = useReportAttributes();

    const policyCategories = isDraftPolicy && draftPolicyID ? policyCategoriesDraft : policyCategoriesReal;

    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate, dateFnsLocale, formatPhoneNumber} = useLocalize();
    const {isOffline} = useNetwork();
    // isConfirming, selectedParticipantList, and startLocationPermissionFlow state
    // moved to SubmitExpenseOrchestrator.

    const [receiptFiles, setReceiptFiles] = useState<Record<string, Receipt>>({});
    const isDistanceRequest = isDistanceRequestTransactionUtils(transaction);
    const isManualDistanceRequest = isManualDistanceRequestTransactionUtils(transaction);
    const isManualRequest = transaction?.iouRequestType === CONST.IOU.REQUEST_TYPE.MANUAL;
    const isOdometerDistanceRequest = isOdometerDistanceRequestTransactionUtils(transaction);
    const isTimeRequest = requestType === CONST.IOU.REQUEST_TYPE.TIME;
    const {isLookingAroundUser} = useSubmissionOnboardingIntent();
    const privateIsArchivedMap = usePrivateIsArchivedMap();

    const receiptFilename = transaction?.receipt?.filename;
    const receiptPath = transaction?.receipt?.source;
    const isEditingReceipt = hasReceipt(transaction);
    const isSharingTrackExpense = action === CONST.IOU.ACTION.SHARE;
    const isCategorizingTrackExpense = action === CONST.IOU.ACTION.CATEGORIZE;
    const isMovingTransactionFromTrackExpense = isMovingTransactionFromTrackExpenseIOUUtils(action);
    // The user can fill in the amount, merchant and date on the Scan tab instead of waiting for SmartScan, so the Scan
    // confirmation reveals those fields behind "Show more" as well. This only applies to a scan being created: a
    // tracked expense being moved already carries real values, and its emptiness
    // can't be told from the `isAmountSet` / `isMerchantSet` / `isCreatedSet` flags a fresh draft uses. Test receipts
    // are excluded too, since their values are fixed. A split scan sends the entered values with StartSplitBill.
    const canEnterScanFieldsManually =
        requestType === CONST.IOU.REQUEST_TYPE.SCAN && !isMovingTransactionFromTrackExpense && !transaction?.receipt?.isTestReceipt && !transaction?.receipt?.isTestDriveReceipt;

    const gpsRequired = transaction?.amount === 0 && iouType !== CONST.IOU.TYPE.SPLIT && Object.values(receiptFiles).length && isScanRequest(transaction);
    let headerTitle;
    if (isCategorizingTrackExpense) {
        headerTitle = translate('iou.categorize');
    } else if (isSharingTrackExpense) {
        headerTitle = translate('iou.share');
    } else if (iouType === CONST.IOU.TYPE.INVOICE) {
        headerTitle = translate('workspace.invoices.sendInvoice');
    } else {
        headerTitle = translate('iou.confirmDetails');
    }

    // A moved tracked expense is shown from a draft copied when the move started, so a scan that completes while this
    // page is open only reaches the real transaction. Copy the results over so the fields stop showing "Scanning…".
    const isDraftScanning = isScanning(transaction);
    const isExistingTransactionScanning = isScanning(existingTransaction);
    useEffect(() => {
        if (!isMovingTransactionFromTrackExpense || !isDraftScanning || !existingTransaction || isExistingTransactionScanning) {
            return;
        }
        copyScanResultsToMovedExpenseDraft(transaction, existingTransaction);
    }, [isMovingTransactionFromTrackExpense, isDraftScanning, isExistingTransactionScanning, transaction, existingTransaction]);

    useEffect(() => {
        if (!transaction?.transactionID || !transactionReport || iouType !== CONST.IOU.TYPE.PAY) {
            return;
        }
        setMoneyRequestParticipantsFromReport(transaction.transactionID, transactionReport, currentUserPersonalDetails.accountID);
    }, [transactionReport, currentUserPersonalDetails.accountID, transaction?.transactionID, iouType]);

    // A recipient created offline keeps an optimistic accountID in the draft until the request that created them syncs.
    // Move the draft to the real accountID then, so the existing chat is found and split shares stay on the shown row.
    // This only reads the draft and Onyx, so it also works when the sync happened before this page opened. Until a
    // participant's accountID drops out of personal details, getSyncedParticipantAccountIDs returns early and nothing is merged.
    useEffect(() => {
        const syncedParticipantAccountIDs = getSyncedParticipantAccountIDs(
            optimisticTransaction?.participants,
            personalDetails,
            participantReport ?? transactionReport,
            currentUserPersonalDetails.accountID,
        );
        setMoneyRequestParticipantsSyncedAccountIDs(optimisticTransaction, syncedParticipantAccountIDs);
    }, [optimisticTransaction, personalDetails, participantReport, transactionReport, currentUserPersonalDetails.accountID]);

    const participantsPolicies = useParticipantsPolicies(transaction?.participants ?? []);

    const participants = useConfirmationParticipants({
        participants: transaction?.participants,
        iouType,
        privateIsArchivedMap,
        participantsPolicies,
        reportDrafts,
        policy,
        personalDetails,
        conciergeReportID,
        reportAttributesDerived,
        currentUserAccountID: currentUserPersonalDetails.accountID,
        localize: {translate, dateFnsLocale, convertToDisplayString, formatPhoneNumber},
        rules,
    });

    const {defaultParticipants, openParticipantPicker} = useParticipantPickerState({
        transaction,
        iouType,
        action,
        reportID,
        reportDrafts,
        navigation,
        isManualRequest,
    });

    let isPolicyExpenseChat;
    const hasPolicyExpenseChat = (participantList: typeof defaultParticipants) =>
        participantList.some((participant) => {
            if (isPolicyExpenseChatUtils(participant)) {
                return true;
            }
            return (
                !!participant?.reportID &&
                isPolicyExpenseChatUtils(
                    getReportOrDraftReport({reportID: participant.reportID, reportDraft: reportDrafts?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${participant.reportID}`] ?? {}}),
                )
            );
        });
    if (isPolicyExpenseChatUtils(report)) {
        isPolicyExpenseChat = true;
    } else {
        const transactionParticipants = transaction?.participants ?? [];
        if (hasPolicyExpenseChat(transactionParticipants)) {
            isPolicyExpenseChat = true;
        } else {
            isPolicyExpenseChat = hasPolicyExpenseChat(defaultParticipants);
        }
    }

    const isSelfDMDestination = isSelfDMSoleDestination(participants, iouType, currentUserPersonalDetails.accountID);

    // An expense headed to the self DM is saved off any report: after Report > None, after picking yourself as the
    // recipient, or when it was started in the self DM. The form is not a workspace one then, but the expense is not
    // saved yet, so with a workspace to report it on the Report row stays, showing None, and the user can still pick a
    // report. The recipient decides rather than the form's expense type, which changes a moment before the draft does
    // when a report is picked and would take the row away mid-pick. Per diem and time expenses only exist on a
    // workspace, and the hook the row and its list ask counts any per diem expense as reportable.
    const {canCreateReport} = useReportPickerChoices({
        action,
        iouType,
        isPerDiemRequest,
        isTimeRequest,
        isUnreportedManagedCardTransaction: false,
        expensePolicyID: undefined,
    });
    const canReportExpenseOffAnyReport = action === CONST.IOU.ACTION.CREATE && (isUnreported || isSelfDMDestination) && !isPerDiemRequest && !isTimeRequest && canCreateReport;
    const shouldShowReportField = isPolicyExpenseChat || canReportExpenseOffAnyReport;
    const bulkEditReportType = getBulkEditReportType(iouType, isPolicyExpenseChat);

    // While the next receipt loads the pager still shows the previous one, so filter by the one shown.
    const siblingTransactions = transactions.filter((item) => item.transactionID !== transaction?.transactionID);

    const isFromGlobalCreate = transaction?.isFromGlobalCreate === true || transaction?.isFromFloatingActionButton === true;

    useFetchRoute(transaction, transaction?.comment?.waypoints, action, shouldUseTransactionDraft(action, iouType) ? CONST.TRANSACTION.STATE.DRAFT : CONST.TRANSACTION.STATE.CURRENT, policy);

    const policyExpenseChatPolicyID =
        transaction?.participants?.find((participant) => participant?.isPolicyExpenseChat)?.policyID ??
        defaultParticipants.find((participant) => participant?.isPolicyExpenseChat)?.policyID ??
        (isPolicyExpenseChatUtils(report) ? report?.policyID : undefined);

    const senderPolicyID = transaction?.participants?.find((participant) => !!participant && 'isSender' in participant && participant.isSender)?.policyID;

    const {
        hasVerifiedBlobs,
        isReady: isOdometerReady,
        isStitching: isStitchingReceipt,
        error: stitchError,
    } = useOdometerReceiptStitcher({
        transaction,
        isOdometerDistanceRequest,
        reportID,
        iouType,
        backToReport,
    });

    const submitLock = useSubmitLock();
    const {isConfirmed, formHasBeenSubmitted} = submitLock;

    const {setActiveField, clearActiveFieldUnlessFocused, refocusActiveField} = useActiveFieldRefocus();
    const {setHasUnsavedAmountInput, suppressDiscardPrompt, isDiscardModalVisible} = useConfirmationDiscardGuard({
        // Embedded on the start page, this confirmation is the flow's first step, so leaving it throws the draft away
        shouldConfirmDiscardingChanges: shouldHideHeader,
        requestType,
        isAmountSet: !!transaction?.isAmountSet,
        isSubmitting: isConfirmed,
        onCancel: refocusActiveField,
    });

    const {destinationReportID, optimisticP2PDestinationReportID, preMountDestinationReportID, revealPreMountDestination, cleanupPreMount, onExpenseWriteWillStart} =
        useSubmitDestinationPreMount({
            transaction,
            report,
            reportDrafts,
            participants,
            iouType,
            backToReport,
            currentUserAccountID: currentUserPersonalDetails.accountID,
            isPerDiemRequest,
            isFromGlobalCreate,
            isCreatingTrackExpense,
            isSelfDMDestination,
            isLookingAroundUser,
            isMovingTransactionFromTrackExpense,
            formHasBeenSubmitted,
        });

    const submissionParams: ConfirmationSubmissionParams = {
        reportDrafts,
        transaction,
        transactions,
        receiptFiles,
        canEnterScanFieldsManually,
        report,
        reportID,
        policy,
        policyCategories,
        isDraftPolicy,
        currentUserPersonalDetails,
        personalDetails,
        participants,
        selectedParticipants: participants.filter((participant) => participant.selected),
        iouType,
        action,
        isManualDistanceRequest,
        isOdometerDistanceRequest,
        isTimeRequest,
        isMovingTransactionFromTrackExpense,
        isCategorizingTrackExpense,
        isSharingTrackExpense,
        isPolicyExpenseChat,
        isSelfDMDestination,
        draftTransactionIDs,
        privateIsArchivedMap,
        backToReport,
        onExpenseWriteWillStart,
        submitLock,
    };

    const submissionPath = resolveSubmissionPath({
        iouType,
        action,
        isDistanceRequest,
        isPerDiemRequest,
        isCategorizingTrackExpense,
        isSharingTrackExpense,
        isSelfDMDestination,
        isMovingTransactionFromTrackExpense,
        isUnreported,
    });

    // handleSearchDismiss doesn't pre-insert - it just dismisses the modal when search is
    // already on top. This is safe for per-diem TRACK (which navigates to self-DM, but when
    // search is on top dismissModalAndOpenReportInInboxTab only dismisses). SPLIT/PAY need
    // dedicated handling because they preserve Search from Spend but reveal a report from
    // other tabs.
    const canDismissFromSearch = iouType !== CONST.IOU.TYPE.PAY && iouType !== CONST.IOU.TYPE.SPLIT;

    // Cancel the telemetry span when confirmation unmounts without a completed submission.
    // If getPendingSubmitFollowUpAction() is set, the orchestrator (or sendMoney flow) has
    // already taken ownership of the span lifecycle - do not interfere.
    useEffect(() => {
        return () => {
            if (!isTracking() || getPendingSubmitFollowUpAction()) {
                return;
            }
            cancelTracking();
        };
    }, []);

    const navigateBack = () => {
        // User is explicitly abandoning the flow - cancel any active telemetry span.
        // The orchestrator never calls navigateBack (it uses dismissModal), so this
        // reliably distinguishes user-initiated back from programmatic dismiss.
        cancelTracking();
        cleanupPreMount();

        if (backTo) {
            Navigation.goBack(backTo);
            return;
        }
        // If the transaction was seeded by reusing a previous route, go back to the previous screen in the stack
        // (e.g. the reuse route list) instead of navigating to the start money request step.
        if (transaction?.isReusedRoute) {
            Navigation.goBack();
            return;
        }
        // If the action is categorize and there's no policies other than personal one, we simply call goBack(), i.e: dismiss the whole flow together
        // We don't need to subscribe to policy_ collection as we only need to check on the latest collection value
        if (action === CONST.IOU.ACTION.CATEGORIZE) {
            Navigation.goBack();
            return;
        }
        if (isPerDiemRequest) {
            if (isMovingTransactionFromTrackExpense || isCreatingTrackExpense) {
                Navigation.goBack();
                return;
            }
            // The standalone per diem confirmation is only reached from the workspace selector on the create page, so it
            // sits right on top of it. Matching that route by params would miss, since its reportID is still the one
            // global create started with rather than the workspace chat this page was opened with.
            Navigation.goBack();
            return;
        }

        if (transaction?.isFromGlobalCreate && !transaction.receipt?.isTestReceipt) {
            // If the participants weren't automatically added to the transaction, then we should go back to the participants step.
            if (!transaction?.participantsAutoAssigned && participantsAutoAssignedFromRoute !== 'true') {
                Navigation.goBack(
                    createDynamicRoute(
                        DYNAMIC_ROUTES.MONEY_REQUEST_STEP_PARTICIPANTS.getRoute({action, iouType, transactionID: initialTransactionID, reportID: transaction?.reportID || reportID}),
                        ROUTES.MONEY_REQUEST_CREATE.getRoute(action, iouType, initialTransactionID, reportID, backToReport),
                    ),
                    {compareParams: false},
                );
                return;
            }

            // If the participant was auto-assigned, we need to keep the reportID that is already on the stack.
            // This will allow the user to edit the participant field after going back and forward.
            Navigation.goBack();
            return;
        }

        // This has selected the participants from the beginning and the participant field shouldn't be editable.
        navigateToStartMoneyRequestStep(requestType, iouType, initialTransactionID, reportID, action, backToReport);
    };

    const setBillable = (billable: boolean) => {
        setMoneyRequestBillable(currentTransactionID, billable);
        setDraftHasUserEdits(currentTransactionID);
    };

    const setReimbursable = (reimbursable: boolean) => {
        setMoneyRequestReimbursable(currentTransactionID, reimbursable);
        setDraftHasUserEdits(currentTransactionID);
    };

    // This loading indicator is shown because the transaction originalCurrency is being updated later than the component mounts.
    // To prevent the component from rendering with the wrong currency, we show a loading indicator until the correct currency is set.
    const isLoading = !!transaction?.originalCurrency;

    /**
     * Sets the Receipt object when dragging and dropping a file
     */
    const setReceiptOnDrop = (files: FileObject[]) => {
        const file = files.at(0);
        // Dropped files come from the browser, so they are always Files.
        if (!(file instanceof File)) {
            return;
        }
        const source = URL.createObjectURL(file);
        setMoneyRequestReceipt(currentTransactionID, source, file.name ?? '', true, file.type);
    };

    const {validateFiles, PDFValidationComponent} = useFilesValidation(setReceiptOnDrop);

    const handleDroppingReceipt = (e: WebDragEvent) => {
        const file = e?.dataTransfer?.files[0];
        if (file) {
            file.uri = URL.createObjectURL(file);
            validateFiles([file], Array.from(e.dataTransfer?.items ?? []));
        }
    };

    const showReceiptEmptyState = shouldShowReceiptEmptyState(iouType, action, policy, isPerDiemRequest);

    const shouldShowSmartScanFields =
        !!transaction?.receipt?.isTestDriveReceipt || isMovingTransactionFromTrackExpense || requestType !== CONST.IOU.REQUEST_TYPE.SCAN || canEnterScanFieldsManually;

    const orchestratorProps: ConfirmationVariantProps['orchestratorProps'] = {
        destinationReportID: preMountDestinationReportID,
        isFromGlobalCreate,
        iouType,
        isSelfDMDestination,
        isLookingAroundUser,
        requestType,
        canDismissFromSearch,
        gpsRequired: !!gpsRequired,
        isDistanceRequest,
        isMovingTransactionFromTrackExpense,
        isUnreported,
        isCategorizingTrackExpense,
        isSharingTrackExpense,
        isPerDiemRequest,
        receiptFiles,
        isFromGlobalCreateOnTransaction: !!transaction?.isFromGlobalCreate,
        isFromFloatingActionButtonOnTransaction: !!transaction?.isFromFloatingActionButton,
        revealPreMountDestination,
        hasLeftFlow: () => navigation.getParent()?.isFocused() === false,
        hasLeftConfirmation: () => !navigation.isFocused(),
        finishCoveredFlow: () => {
            // A submission that was refused, for example because the receipt can't be read, gives the lock back and the user still needs the page
            if (!formHasBeenSubmitted.current) {
                return;
            }
            cleanupPreMount();
            closeFlowOnReturn(navigation.getParent());
        },
    };

    const listProps: ConfirmationVariantProps['listProps'] = {
        transaction,
        selectedParticipants: participants,
        onOpenParticipantPicker: openParticipantPicker,
        // `navigation` is this screen's own even when it renders as a tab of the start page, which the fields can't reach themselves
        onIOUTypeChange: (nextIOUType) => navigation.setParams({iouType: nextIOUType}),
        onToggleBillable: setBillable,
        receiptOptions: {
            receiptPath,
            receiptFilename,
            shouldDisplayReceipt: !isMovingTransactionFromTrackExpense && (!isDistanceRequest || isManualDistanceRequest || isOdometerDistanceRequest) && !isPerDiemRequest,
            isLoadingReceipt: isStitchingReceipt || (isOdometerDistanceRequest && !hasVerifiedBlobs),
            isReceiptEditable: true,
        },
        iouType,
        reportID,
        isPolicyExpenseChat,
        shouldShowReportField,
        policyID,
        isOdometerDistanceRequest,
        receiptStitchError: stitchError,
        isPerDiemRequest,
        shouldShowSmartScanFields,
        canEnterScanFieldsManually,
        siblingTransactions,
        onSwitchToTransaction: setCurrentTransactionID,
        action,
        isConfirmed,
        onToggleReimbursable: setReimbursable,
        expensesNumber: transactions.length,
        isTimeRequest,
        shouldHideToSection,
        onUnsavedAmountInputChange: setHasUnsavedAmountInput,
        onSubmitWillStart: suppressDiscardPrompt,
        isDiscardModalVisible,
        onActiveFieldChange: setActiveField,
    };

    const renderSubmissionVariant = () => {
        const variantProps = {submissionParams, orchestratorProps, listProps};

        switch (submissionPath) {
            case SUBMISSION_PATH.PAY:
                return (
                    <PayConfirmation
                        submissionParams={submissionParams}
                        listProps={listProps}
                        destinationReportID={destinationReportID}
                        optimisticP2PDestinationReportID={optimisticP2PDestinationReportID}
                    />
                );
            case SUBMISSION_PATH.SPLIT:
                return <SplitConfirmation {...variantProps} />;
            case SUBMISSION_PATH.INVOICE:
                return <InvoiceConfirmation {...variantProps} />;
            case SUBMISSION_PATH.PER_DIEM:
                return <PerDiemConfirmation {...variantProps} />;
            case SUBMISSION_PATH.DISTANCE:
                return <DistanceConfirmation {...variantProps} />;
            default:
                return (
                    <RequestMoneyConfirmation
                        {...variantProps}
                        submissionPath={submissionPath}
                    />
                );
        }
    };
    return (
        <>
            <TelemetrySpanManager
                iouType={iouType}
                requestType={requestType}
                hasReceipt={!!transaction?.receipt}
                renderStartedAt={renderStartedAt}
                committedAtRef={committedAtRef}
            />
            <DraftWorkspaceOpener
                isCreatingTrackExpense={isCreatingTrackExpense}
                policyID={policyID}
                policyPendingAction={policy?.pendingAction}
                policyExpenseChatPolicyID={policyExpenseChatPolicyID}
                senderPolicyID={senderPolicyID}
                isOffline={isOffline}
            />
            <ExpenseDefaultsSetter
                transactionIDs={transactionIDs}
                policy={policy}
                isPolicyExpenseChat={isPolicyExpenseChat}
                isMovingTransactionFromTrackExpense={isMovingTransactionFromTrackExpense}
                isCreatingTrackExpense={isCreatingTrackExpense}
            />
            {/*
             * When this screen is embedded on IOURequestStartPage (shouldHideHeader=true),
             * skip MoneyRequestInitializer to avoid duplicate initialization and navigation side effects.
             */}
            {!shouldHideHeader && (
                <MoneyRequestInitializer
                    transaction={transaction}
                    iouType={iouType}
                    reportID={reportID}
                    draftTransactionIDs={draftTransactionIDs}
                />
            )}
            <CategoryDefaultsSetter
                transactions={transactions}
                transactionIDs={transactionIDs}
                existingTransaction={existingTransaction}
                policyCategories={policyCategories}
                policy={policy}
                isDistanceRequest={isDistanceRequest}
                requestType={requestType}
                isMovingTransactionFromTrackExpense={isMovingTransactionFromTrackExpense}
            />
            <ReceiptFileValidator
                transactions={transactions}
                requestType={requestType}
                iouType={iouType}
                initialTransactionID={initialTransactionID}
                reportID={reportID}
                action={action}
                backToReport={backToReport}
                draftTransactionIDs={draftTransactionIDs}
                isReceiptReady={!isOdometerDistanceRequest || isOdometerReady}
                canEnterScanFieldsManually={canEnterScanFieldsManually}
                isPolicyExpenseChat={isPolicyExpenseChat}
                onReceiptFilesChange={setReceiptFiles}
            />
            <DragAndDropProvider isDisabled={!showReceiptEmptyState || isOdometerDistanceRequest}>
                <View style={styles.flex1}>
                    {/*
                     * Keep a single header in embedded mode: IOURequestStartPage renders the parent header,
                     * so this inner header must be hidden to prevent duplicate back buttons and title layout issues.
                     */}
                    {!shouldHideHeader && (
                        // Skip focus of the first interactive element in the header to make sure that Enter key submits the expense on the confirmation page instead of navigating back.
                        <Header shouldSkipFocusAfterTransition>
                            <Header.BackButton onPress={navigateBack} />
                            <Header.Title
                                title={headerTitle}
                                subtitle={hasMultipleTransactions ? `${currentTransactionIndex + 1} ${translate('common.of')} ${transactions.length}` : undefined}
                            />
                            {hasMultipleTransactions && (
                                <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap2, styles.pr2]}>
                                    <Header.ThreeDotsMenu
                                        onIconPress={() => {
                                            // The merchant and description inputs stay focused otherwise, which keeps the keyboard over the menu
                                            blurActiveElement();
                                            KeyboardUtils.dismiss();
                                        }}
                                        items={[
                                            {
                                                icon: expensifyIcons.Pencil,
                                                text: translate('search.bulkActions.editMultiple'),
                                                sentryLabel: CONST.SENTRY_LABEL.MONEY_REQUEST.CONFIRMATION_MORE_MENU_EDIT_MULTIPLE,
                                                onSelected: () => {
                                                    initBulkEditDraftTransaction(
                                                        transactions.map((item) => item.transactionID),
                                                        policyID,
                                                        {
                                                            bulkEditReportType,
                                                            bulkEditIOUType: iouType,
                                                            bulkEditIsNegativeAmountAllowed: canEnterNegativeAmount(
                                                                reportReal,
                                                                policy,
                                                                iouType,
                                                                transaction?.participants,
                                                                currentUserPersonalDetails.accountID,
                                                            ),
                                                        },
                                                    );
                                                    Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_EDIT_MULTIPLE.path));
                                                },
                                            },
                                            {
                                                icon: expensifyIcons.Trashcan,
                                                text: translate('iou.removeThisExpense'),
                                                sentryLabel: CONST.SENTRY_LABEL.MONEY_REQUEST.CONFIRMATION_REMOVE_EXPENSE_BUTTON,
                                                onSelected: () => {
                                                    confirmRemoveCurrentTransaction();
                                                },
                                                shouldCallAfterModalHide: true,
                                            },
                                        ]}
                                    />
                                    <PrevNextButtons
                                        isPrevButtonDisabled={currentTransactionIndex === 0}
                                        isNextButtonDisabled={currentTransactionIndex === transactions.length - 1}
                                        onNext={() => startTransition(showNextTransaction)}
                                        onPrevious={() => startTransition(showPreviousTransaction)}
                                        previousAccessibilityLabel={translate('common.previousExpense')}
                                        nextAccessibilityLabel={translate('common.nextExpense')}
                                    />
                                </View>
                            )}
                        </Header>
                    )}
                    {/* Only the form listens, so moving focus to the header's Back button doesn't count as leaving the field */}
                    <View
                        style={styles.flex1}
                        onFocus={clearActiveFieldUnlessFocused}
                    >
                        {(isLoading || (isScanRequest(transaction) && !Object.values(receiptFiles).length)) && <LoadingIndicator />}
                        {PDFValidationComponent}
                        <DragAndDropConsumer onDrop={handleDroppingReceipt}>
                            <DropZoneUI
                                icon={isEditingReceipt ? expensifyIcons.ReplaceReceipt : expensifyIcons.SmartScan}
                                dropStyles={styles.receiptDropOverlay(true)}
                                dropTitle={translate(isEditingReceipt ? 'dropzone.replaceReceipt' : 'quickAction.scanReceipt')}
                                dropTextStyles={styles.receiptDropText}
                                dashedBorderStyles={[styles.dropzoneArea, styles.easeInOpacityTransition, styles.activeDropzoneDashedBorder(theme.receiptDropBorderColorActive, true)]}
                            />
                        </DragAndDropConsumer>

                        {renderSubmissionVariant()}
                    </View>
                </View>
            </DragAndDropProvider>
            {/* Keep last: its layout effect must run after the layout effects of the body's other children (see the component) */}
            <ConfirmationCommitMarker committedAtRef={committedAtRef} />
        </>
    );
}

/**
 * The standalone RHP route. It owns the chrome for this screen - the ScreenWrapper, its focus trap and its
 * viewport sizing - and renders the same body inside it. IOURequestStartPage composes the body directly instead,
 * because it already owns a trap whose containers are its header (with the Back button), its tab bar and the
 * active tab; a second ScreenWrapper there would push another FocusTrapForScreen onto the shared trap stack,
 * pause that one, and confine Tab to the confirmation form.
 */
function IOURequestStepConfirmation(props: IOURequestStepConfirmationProps) {
    return (
        <ScreenWrapper
            shouldEnableMaxHeight={canUseTouchScreen() && !isMobileSafari()}
            shouldAvoidScrollOnVirtualViewport={!isMobileSafari()}
            testID="IOURequestStepConfirmation"
        >
            <IOURequestStepConfirmationContent {...props} />
        </ScreenWrapper>
    );
}

const IOURequestStepConfirmationWithFullTransactionOrNotFound = withFullTransactionOrNotFound(IOURequestStepConfirmation);

const IOURequestStepConfirmationWithWritableReportOrNotFound = withWritableReportOrNotFound(IOURequestStepConfirmationWithFullTransactionOrNotFound);

const IOURequestStepConfirmationContentWithFullTransactionOrNotFound = withFullTransactionOrNotFound(IOURequestStepConfirmationContent);

const IOURequestStepConfirmationContentWithWritableReportOrNotFound = withWritableReportOrNotFound(IOURequestStepConfirmationContentWithFullTransactionOrNotFound);

export default IOURequestStepConfirmationWithWritableReportOrNotFound;

/** The body on its own, for a parent that already owns this screen's ScreenWrapper and focus trap. */
export {IOURequestStepConfirmationContentWithWritableReportOrNotFound};
