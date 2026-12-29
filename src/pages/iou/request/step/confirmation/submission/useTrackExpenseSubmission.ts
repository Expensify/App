import useActivePolicy from '@hooks/useActivePolicy';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLastWorkspaceNumber from '@hooks/useLastWorkspaceNumber';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';

import {generateDefaultWorkspaceName} from '@libs/actions/Policy/Policy';
import type {WriteReadyBarrier} from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {getStringifiedGPSCoordinates} from '@libs/GPSDraftDetailsUtils';
import {shouldDeferAutoSubmitForBatchItem} from '@libs/IOUUtils';
import {rand64} from '@libs/NumberUtils';
import {getNewAccountIDsAndLogins} from '@libs/PersonalDetailsUtils';
import {
    findSelfDMReportID,
    generateReportID,
    getAllPolicyExpenseChatReportActions,
    getChatReportFromMoneyRequestReport,
    isMoneyRequestReport as isMoneyRequestReportReportUtils,
} from '@libs/ReportUtils';
import shouldReadLocationDirectly from '@libs/shouldReadLocationDirectly';
import {getDistanceRequestType, getIsFromGlobalCreate, getRateID, getSelectedRouteDistance, getValidWaypoints} from '@libs/TransactionUtils';
import hasManualMapDistanceOverride from '@libs/TransactionUtils/hasManualMapDistanceOverride';

import {commitTrackExpense, planTrackExpense} from '@userActions/IOU/TrackExpense';
import type {GPSPoint as GpsPoint} from '@userActions/IOU/types/TrackExpenseTransactionParams';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetailsList, PolicyCategories, Report, ReportAction} from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type Policy from '@src/types/onyx/Policy';
import type {Receipt} from '@src/types/onyx/Transaction';
import type Transaction from '@src/types/onyx/Transaction';
import type DeepValueOf from '@src/types/utils/DeepValueOf';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {hasSeenTourSelector} from '@selectors/Onboarding';
import {isDraftReportSelector} from '@selectors/Report';
import {RESULTS} from 'react-native-permissions';

import type {CreateTransactionParams, SubmissionHandle} from './types';
import type {TransactionTaxValues} from './utils/getTransactionTaxValues';

import useDistanceDraftData from './useDistanceDraftData';
import useGpsCapture from './useGpsCapture';
import useSubmissionOnboardingIntent from './useSubmissionOnboardingIntent';
import getCurrentReceiptState from './utils/getCurrentReceiptState';
import logSubmittedReceiptMilestone from './utils/logSubmittedReceiptMilestone';
import performPostBatchCleanup from './utils/performPostBatchCleanup';

type UseTrackExpenseSubmissionParams = TransactionTaxValues & {
    transaction: OnyxEntry<Transaction>;
    transactions: Transaction[];
    receiptFiles: Record<string, Receipt>;
    canEnterScanFieldsManually: boolean;
    isPolicyExpenseChat: boolean;
    report: OnyxEntry<Report>;
    reportDrafts: OnyxCollection<Report>;
    policy: OnyxEntry<Policy>;
    policyCategories: OnyxEntry<PolicyCategories>;
    isDraftPolicy: boolean;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    currentUserPersonalDetails: CurrentUserPersonalDetails;
    selectedParticipants: Participant[];
    iouType: DeepValueOf<typeof CONST.IOU.TYPE>;
    action: DeepValueOf<typeof CONST.IOU.ACTION>;
    isGPSDistanceRequest: boolean;
    isManualDistanceRequest: boolean;
    isOdometerDistanceRequest: boolean;
    isCategorizingTrackExpense: boolean;
    isSharingTrackExpense: boolean;
    isSelfDMDestination: boolean;
    draftTransactionIDs: string[] | undefined;
    privateIsArchivedMap: Record<string, boolean | undefined>;
    onExpenseWriteWillStart?: () => void;
};

/** Keeps tracking, categorizing and sharing separate from money requests on confirmation. */
function useTrackExpenseSubmission({
    transaction,
    transactions,
    receiptFiles,
    canEnterScanFieldsManually,
    isPolicyExpenseChat,
    report,
    reportDrafts,
    policy,
    policyCategories,
    isDraftPolicy,
    personalDetails,
    currentUserPersonalDetails,
    selectedParticipants,
    iouType,
    action,
    isGPSDistanceRequest,
    isManualDistanceRequest,
    isOdometerDistanceRequest,
    isCategorizingTrackExpense,
    isSharingTrackExpense,
    isSelfDMDestination,
    draftTransactionIDs,
    privateIsArchivedMap,
    transactionTaxCode,
    transactionTaxAmount,
    transactionTaxValue,
    onExpenseWriteWillStart,
}: UseTrackExpenseSubmissionParams): SubmissionHandle {
    const {translate, formatPhoneNumber} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const {isBetaEnabled} = usePermissions();
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const lastWorkspaceNumber = useLastWorkspaceNumber();
    const activePolicy = useActivePolicy();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const {introSelected, isLookingAroundUser} = useSubmissionOnboardingIntent();
    const delegateAccountID = useDelegateAccountID();
    const {submitWithGpsPoint} = useGpsCapture();
    const distanceDraftData = useDistanceDraftData({transaction, isGPSDistanceRequest, isManualDistanceRequest, isOdometerDistanceRequest});
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy?.id}`);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [quickAction] = useOnyx(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE);
    const [isSelfTourViewed = false] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: hasSeenTourSelector});
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [selfDMReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${findSelfDMReportID()}`);

    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [allReportActions] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS);
    const [reusableDistanceRoutes] = useOnyx(ONYXKEYS.REUSABLE_DISTANCE_ROUTES);

    const currentChatReport = getChatReportFromMoneyRequestReport(report, reportDrafts?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${report?.chatReportID}`] ?? {});

    // A self-DM destination passes `undefined` as the chat to trackExpense, which then resolves the chat to the self-DM — a real report that is never a draft
    const destinationChatReportID = isSelfDMDestination ? undefined : currentChatReport?.reportID;
    const [isDraftChatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${destinationChatReportID}`, {selector: isDraftReportSelector});

    const {gpsDraftDetails, recentWaypoints, odometerDraft, transactionDistance, isModifiedGPSDistanceRequest} = distanceDraftData;

    function trackExpense(shouldHandleNavigation: boolean, gpsPoint?: GpsPoint, writeBarrier?: WriteReadyBarrier) {
        if (!transactions.length) {
            return;
        }

        const participant = selectedParticipants.at(0);
        if (!participant) {
            return;
        }

        // Reject missing tracked expense links before UI cleanup runs.
        const requiresLinkedTracked = action === CONST.IOU.ACTION.CATEGORIZE || action === CONST.IOU.ACTION.SHARE;
        if (requiresLinkedTracked && !transactions.every((item) => item.linkedTrackedExpenseReportAction && item.linkedTrackedExpenseReportID)) {
            return;
        }

        onExpenseWriteWillStart?.();

        const optimisticSelfDMReportID = selfDMReport?.reportID ?? generateReportID();

        // When the destination resolved to the current user/self-DM, force the self-DM as the chat (clearing any
        // non-self route report) so getTrackExpenseInformation defaults to the self-DM instead of the route report.
        const trackReport = isSelfDMDestination ? undefined : report;
        const policyExpenseChatReportActions = getAllPolicyExpenseChatReportActions(allReports, allReportActions);

        let submittedCommand: string = WRITE_COMMANDS.TRACK_EXPENSE;
        if (isCategorizingTrackExpense) {
            submittedCommand = WRITE_COMMANDS.CATEGORIZE_TRACKED_EXPENSE;
        } else if (isSharingTrackExpense) {
            submittedCommand = WRITE_COMMANDS.SHARE_TRACKED_EXPENSE;
        }

        const isExpenseReport = isMoneyRequestReportReportUtils(trackReport);
        let existingIOUReport: Report | undefined;
        let existingReportPreviewAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW> | undefined;
        let lastOptimisticTransactionID: string | undefined;
        for (const [index, item] of transactions.entries()) {
            const shouldDeferAutoSubmit = shouldDeferAutoSubmitForBatchItem({
                nextTransaction: transactions.at(index + 1),
                hasNextItem: index < transactions.length - 1,
                isFromExistingReport: isExpenseReport,
                isASAPSubmitBetaEnabled,
                action,
            });
            const {newAccountIDs, newLogins} =
                item.accountant?.login && item.accountant.accountID ? getNewAccountIDsAndLogins({[item.accountant.login]: item.accountant.accountID}, personalDetails) : {};
            lastOptimisticTransactionID = rand64();

            const trackReceipt = receiptFiles[item.transactionID];
            logSubmittedReceiptMilestone({item, receipt: trackReceipt, optimisticTransactionID: lastOptimisticTransactionID, command: submittedCommand, iouType});

            const isLinkedTrackedExpenseReportArchived =
                !!item.linkedTrackedExpenseReportID && privateIsArchivedMap[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${item.linkedTrackedExpenseReportID}`];
            const itemDistance =
                isManualDistanceRequest || isOdometerDistanceRequest || isGPSDistanceRequest || hasManualMapDistanceOverride(item)
                    ? (item.comment?.customUnit?.quantity ?? undefined)
                    : undefined;
            const itemDistanceUnit = item.comment?.customUnit?.distanceUnit;
            const originalItemDistance =
                isModifiedGPSDistanceRequest && gpsDraftDetails?.distanceInMeters && itemDistanceUnit
                    ? DistanceRequestUtils.convertDistanceUnit(gpsDraftDetails.distanceInMeters, itemDistanceUnit)
                    : itemDistance;
            const modifiedItemDistance = isModifiedGPSDistanceRequest ? transactionDistance : undefined;

            const email = currentUserPersonalDetails.email ?? '';

            const trackExpensePlan = planTrackExpense({
                getCurrencyDecimals,
                report: trackReport,
                existingIOUReport,
                existingReportPreviewAction,
                isDraftPolicy,
                isDraftChatReport: !!isDraftChatReport,
                action,
                existingTransaction: item,
                existingTransactionDraft: item,
                participantParams: {
                    payeeEmail: currentUserPersonalDetails.login,
                    payeeAccountID: currentUserPersonalDetails.accountID,
                    participant,
                },
                policyParams: {
                    policy,
                    policyCategories,
                    policyTagList: policyTags,
                },
                transactionParams: {
                    amount: item.amount,
                    distance: originalItemDistance,
                    modifiedDistance: modifiedItemDistance,
                    currency: item.currency,
                    created: item.created,
                    merchant: item.merchant,
                    comment: item?.comment?.comment?.trim() ?? '',
                    receipt: trackReceipt,
                    receiptState: getCurrentReceiptState({item, receiptFiles, canEnterScanFieldsManually, isPolicyExpenseChat}),
                    category: item.category,
                    tag: item.tag,
                    taxCode: transactionTaxCode,
                    taxAmount: transactionTaxAmount,
                    taxValue: transactionTaxValue,
                    billable: item.billable,
                    reimbursable: item.reimbursable,
                    gpsPoint,
                    validWaypoints: Object.keys(item?.comment?.waypoints ?? {}).length ? getValidWaypoints(item.comment?.waypoints, true, isGPSDistanceRequest) : undefined,
                    actionableWhisperReportActionID: item.actionableWhisperReportActionID,
                    linkedTrackedExpenseReportAction: item.linkedTrackedExpenseReportAction,
                    linkedTrackedExpenseReportID: item.linkedTrackedExpenseReportID,
                    customUnitRateID: getRateID(transaction) ?? '',
                    attendees: item.comment?.attendees,
                    isLinkedTrackedExpenseReportArchived,
                    odometerStart: isOdometerDistanceRequest ? item.comment?.odometerStart : undefined,
                    odometerEnd: isOdometerDistanceRequest ? item.comment?.odometerEnd : undefined,
                    odometerUnit: isOdometerDistanceRequest ? (item.comment?.odometerUnit ?? undefined) : undefined,
                    isFromGlobalCreate: getIsFromGlobalCreate(item),
                    gpsCoordinates: isGPSDistanceRequest ? getStringifiedGPSCoordinates(gpsDraftDetails) : undefined,
                    distanceRequestType: getDistanceRequestType(transaction),
                    selectedRouteDistance: getSelectedRouteDistance(item),
                },
                accountantParams: {
                    accountant: item.accountant,
                    newLogins,
                    newAccountIDs,
                    formatPhoneNumber,
                },
                optimisticChatReportID: optimisticSelfDMReportID,
                optimisticTransactionID: lastOptimisticTransactionID,
                isASAPSubmitBetaEnabled,
                currentUser: {accountID: currentUserPersonalDetails.accountID, email},
                currentUserPersonalDetails,
                introSelected,
                activePolicy,
                conciergeChat,
                quickAction,
                recentWaypoints,
                draftTransactionIDs,
                isSelfTourViewed,
                defaultWorkspaceName: generateDefaultWorkspaceName(email, currentUserPersonalDetails.displayName, lastWorkspaceNumber, translate),
                previousOdometerDraft: odometerDraft,
                reportActionsList: policyExpenseChatReportActions,
                currentUserLocalCurrency: currentUserPersonalDetails.localCurrencyCode ?? CONST.CURRENCY.USD,
                delegateAccountID,
                rules,
                personalDetailsByLogins: getPersonalDetailsByLogin(),
                reusableDistanceRoutes,
                shouldDeferAutoSubmit,
            });
            if (trackExpensePlan) {
                commitTrackExpense(trackExpensePlan, writeBarrier);
            }
            existingIOUReport = trackExpensePlan?.iouReport;
            existingReportPreviewAction = trackExpensePlan?.reportPreviewAction;
        }
        performPostBatchCleanup({
            transactions,
            report,
            reportDrafts,
            action,
            draftTransactionIDs,
            currentUserPersonalDetails,
            isLookingAroundUser,
            isSelfDMDestination,
            participant,
            shouldHandleNavigation,
            allTransactionsCreated: true,
            fallbackOptimisticChatReportID: optimisticSelfDMReportID,
            navigateBackToReport: undefined,
            lastOptimisticTransactionID,
            // trackExpense wrote to optimisticSelfDMReportID, so resolve the self-DM nav target directly. This
            // suppresses the route-report fallback in resolveChatTargetForSubmitCleanup, which would otherwise keep a
            // policy/group/source route report as the target when the self-DM report isn't loaded yet (fresh account
            // or before Onyx hydration) — leaving first-time self-DM creates navigating against the wrong report.
            preResolvedChatTarget: isSelfDMDestination ? {report: selfDMReport, chatReportID: optimisticSelfDMReportID} : undefined,
        });
    }

    function createTransaction({locationPermissionStatus, shouldHandleNavigation, writeBarrier}: CreateTransactionParams) {
        const shouldReadDirectly = shouldReadLocationDirectly(locationPermissionStatus);
        const canCaptureLocation = locationPermissionStatus === RESULTS.GRANTED || locationPermissionStatus === RESULTS.LIMITED || shouldReadDirectly;
        const hasAnyReceiptFile = Object.values(receiptFiles).some((receipt) => !!receipt);

        // A zero amount means the expense came through the "Scan" flow, which needs GPS coordinates attached.
        const shouldCaptureGpsPoint = hasAnyReceiptFile && !!transaction && transaction.amount === 0 && !isSharingTrackExpense && !isCategorizingTrackExpense && canCaptureLocation;

        return submitWithGpsPoint({shouldCaptureGpsPoint, shouldReadDirectly, shouldHandleNavigation, writeBarrier, write: trackExpense});
    }

    return {createTransaction};
}

export default useTrackExpenseSubmission;
