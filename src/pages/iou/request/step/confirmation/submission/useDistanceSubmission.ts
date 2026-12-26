import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLocalize from '@hooks/useLocalize';
import useOneOnOneChatReportID from '@hooks/useOneOnOneChatReportID';
import useOnyx from '@hooks/useOnyx';
import useParticipantsPolicyTags from '@hooks/useParticipantsPolicyTags';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';

import {getStringifiedGPSCoordinates} from '@libs/GPSDraftDetailsUtils';
import {getReusableP2PReportID} from '@libs/IOUUtils';
import {getChatReportFromMoneyRequestReport, getParticipantsChatKey, isMoneyRequestReport as isMoneyRequestReportReportUtils} from '@libs/ReportUtils';
import markSubmitExpenseEnd from '@libs/telemetry/markSubmitExpenseEnd';
import {getDistanceRequestType, getIsFromGlobalCreate, getRateID, getSelectedRouteDistance, getValidWaypoints, hasAppliedCommuterExclusion} from '@libs/TransactionUtils';

import {commitDistanceRequest, planDistanceRequest} from '@userActions/IOU/Split';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetailsList, PolicyCategories, Report} from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type Policy from '@src/types/onyx/Policy';
import type {Receipt} from '@src/types/onyx/Transaction';
import type Transaction from '@src/types/onyx/Transaction';
import type DeepValueOf from '@src/types/utils/DeepValueOf';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {reportPreviewActionsSelector} from '@selectors/ReportAction';

import type {CreateTransactionParams, SubmissionHandle} from './types';
import type {TransactionTaxValues} from './utils/getTransactionTaxValues';

import useDistanceDraftData from './useDistanceDraftData';
import useSubmissionOnboardingIntent from './useSubmissionOnboardingIntent';
import useSubmissionRecentlyUsedData from './useSubmissionRecentlyUsedData';
import useSubmissionViolations from './useSubmissionViolations';
import getSelectedParticipantsForSubmission from './utils/getSelectedParticipantsForSubmission';
import performPostBatchCleanup from './utils/performPostBatchCleanup';

type UseDistanceSubmissionParams = TransactionTaxValues & {
    transaction: OnyxEntry<Transaction>;
    transactions: Transaction[];
    receiptFiles: Record<string, Receipt>;
    report: OnyxEntry<Report>;
    reportDrafts: OnyxCollection<Report>;
    policy: OnyxEntry<Policy>;
    policyCategories: OnyxEntry<PolicyCategories>;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    currentUserPersonalDetails: CurrentUserPersonalDetails;
    selectedParticipants: Participant[];
    iouType: DeepValueOf<typeof CONST.IOU.TYPE>;
    isGPSDistanceRequest: boolean;
    isManualDistanceRequest: boolean;
    isOdometerDistanceRequest: boolean;
    backToReport?: string;
    draftTransactionIDs: string[] | undefined;
    isSelfDMDestination: boolean;
    action: DeepValueOf<typeof CONST.IOU.ACTION>;
    onExpenseWriteWillStart?: () => void;
};

/** Hook implementing the distance-request submission path (CreateDistanceRequest) for the expense confirmation screen. */
function useDistanceSubmission({
    transaction,
    transactions,
    receiptFiles,
    report,
    reportDrafts,
    policy,
    policyCategories,
    personalDetails,
    currentUserPersonalDetails,
    selectedParticipants,
    iouType,
    isGPSDistanceRequest,
    isManualDistanceRequest,
    isOdometerDistanceRequest,
    transactionTaxCode,
    transactionTaxAmount,
    transactionTaxValue,
    backToReport,
    draftTransactionIDs,
    isSelfDMDestination,
    action,
    onExpenseWriteWillStart,
}: UseDistanceSubmissionParams): SubmissionHandle {
    const {formatPhoneNumber} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);

    const {isTrackIntentUser, isLookingAroundUser} = useSubmissionOnboardingIntent();
    const delegateAccountID = useDelegateAccountID();
    const {transactionViolationsRef} = useSubmissionViolations();
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [allReportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const [quickAction] = useOnyx(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE);
    const [existingTransactionDraft] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`);
    const participantsPolicyTags = useParticipantsPolicyTags(selectedParticipants);

    const {policyRecentlyUsedCategories, policyRecentlyUsedTags, policyRecentlyUsedCurrencies} = useSubmissionRecentlyUsedData(policy?.id);
    const {gpsDraftDetails, recentWaypoints, odometerDraft, originalTransactionDistance, modifiedTransactionDistance} = useDistanceDraftData({
        transaction,
        isGPSDistanceRequest,
        isManualDistanceRequest,
        isOdometerDistanceRequest,
    });

    const selectedParticipantsForRequest = getSelectedParticipantsForSubmission({transaction, iouType, selectedParticipants});
    const isMoneyRequestReport = isMoneyRequestReportReportUtils(report);
    const currentChatReport = getChatReportFromMoneyRequestReport(report, reportDrafts?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${report?.chatReportID}`] ?? {});
    const moneyRequestReportID = isMoneyRequestReport ? report?.reportID : '';
    const [moneyRequestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${moneyRequestReportID}`);
    const firstSelectedParticipant = selectedParticipantsForRequest.at(0);
    const firstSelectedParticipantReportID = firstSelectedParticipant?.reportID;
    const [selectedParticipantsReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${firstSelectedParticipantReportID}`);
    const iouReportPolicyID = (moneyRequestReportID ? moneyRequestReport?.policyID : undefined) ?? currentChatReport?.policyID ?? selectedParticipantsReport?.policyID;
    const [iouReportPolicyTagList] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${iouReportPolicyID}`);
    const [iouReportPolicyDraft] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${iouReportPolicyID}`);
    const [reusableDistanceRoutes] = useOnyx(ONYXKEYS.REUSABLE_DISTANCE_ROUTES);

    // The expense goes to the chat of `report` when that chat belongs to the participant, otherwise to the participant's workspace chat
    // or their 1:1 chat (the one getChatByParticipants finds). The report preview is looked up in that chat, so both chats' actions are read.
    const participantOneOnOneChatReportID = useOneOnOneChatReportID(
        firstSelectedParticipant && !firstSelectedParticipant.isPolicyExpenseChat
            ? getParticipantsChatKey([firstSelectedParticipant.accountID ?? CONST.DEFAULT_NUMBER_ID, currentUserPersonalDetails.accountID])
            : undefined,
    );
    const participantChatReportID = firstSelectedParticipant?.isPolicyExpenseChat ? firstSelectedParticipantReportID : participantOneOnOneChatReportID;
    const [parentChatReportPreviewActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${currentChatReport?.reportID}`, {selector: reportPreviewActionsSelector});
    const [participantChatReportPreviewActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${participantChatReportID}`, {selector: reportPreviewActionsSelector});

    function createTransaction({shouldHandleNavigation, writeBarrier}: CreateTransactionParams) {
        if (!transaction) {
            markSubmitExpenseEnd();
            return false;
        }
        const participant = selectedParticipantsForRequest.at(0);
        if (!participant) {
            markSubmitExpenseEnd();
            return false;
        }
        const trimmedComment = transaction.comment?.comment?.trim() ?? '';

        onExpenseWriteWillStart?.();

        // Reuse the confirmation screen's optimistic report ID for a brand-new P2P recipient, so the screen isn't left
        // subscribed to a report ID that's never created.
        const optimisticChatReportID = getReusableP2PReportID(participant, transaction.reportID);
        const shouldIncludeCommuterExclusionOverrides = hasAppliedCommuterExclusion(transaction);

        const distanceRequestPlan = planDistanceRequest({
            isVendorMatchingBetaEnabled,
            getCurrencyDecimals,
            report,
            participants: selectedParticipantsForRequest,
            optimisticChatReportID,
            currentUserLogin: currentUserPersonalDetails.login ?? '',
            currentUserAccountID: currentUserPersonalDetails.accountID,
            currentUserPersonalDetails,
            iouType,
            existingTransaction: transaction,
            existingTransactionDraft,
            policyParams: {
                policy,
                policyCategories,
                policyTagList: iouReportPolicyTagList,
                policyRecentlyUsedCategories,
                policyRecentlyUsedTags,
            },
            transactionParams: {
                amount: transaction.amount,
                ...(shouldIncludeCommuterExclusionOverrides && typeof transaction.modifiedAmount === 'number' && {modifiedAmount: transaction.modifiedAmount}),
                ...(shouldIncludeCommuterExclusionOverrides && transaction.modifiedMerchant && {modifiedMerchant: transaction.modifiedMerchant}),
                comment: trimmedComment,
                distance: originalTransactionDistance,
                modifiedDistance: modifiedTransactionDistance,
                created: transaction.created,
                currency: transaction.currency,
                merchant: transaction.merchant,
                category: transaction.category,
                tag: transaction.tag,
                taxCode: transactionTaxCode,
                taxAmount: transactionTaxAmount,
                taxValue: transactionTaxValue,
                customUnitRateID: getRateID(transaction) ?? '',
                splitShares: transaction.splitShares,
                validWaypoints: getValidWaypoints(transaction.comment?.waypoints, true, isGPSDistanceRequest),
                billable: transaction.billable,
                reimbursable: transaction.reimbursable,
                attendees: transaction.comment?.attendees,
                receipt: isManualDistanceRequest || isOdometerDistanceRequest ? receiptFiles[transaction.transactionID] : undefined,
                odometerStart: isOdometerDistanceRequest ? transaction.comment?.odometerStart : undefined,
                odometerEnd: isOdometerDistanceRequest ? transaction.comment?.odometerEnd : undefined,
                odometerUnit: isOdometerDistanceRequest ? (transaction.comment?.odometerUnit ?? undefined) : undefined,
                isFromGlobalCreate: getIsFromGlobalCreate(transaction),
                gpsCoordinates: isGPSDistanceRequest ? getStringifiedGPSCoordinates(gpsDraftDetails) : undefined,
                distanceRequestType: getDistanceRequestType(transaction),
                selectedRouteDistance: getSelectedRouteDistance(transaction),
            },
            isASAPSubmitBetaEnabled,
            transactionViolations: transactionViolationsRef.current,
            quickAction,
            policyRecentlyUsedCurrencies,
            personalDetails,
            recentWaypoints,
            previousOdometerDraft: odometerDraft,
            isTrackIntentUser,
            delegateAccountID,
            formatPhoneNumber,
            participantsPolicyTags,
            rules,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            reusableDistanceRoutes,
            parentChatReportPreviewActions,
            participantChatReportPreviewActions,
            policyDraft: iouReportPolicyDraft,
            allReportNameValuePairs,
        });
        commitDistanceRequest(distanceRequestPlan, writeBarrier);
        const {chatReportID: distanceChatReportID, transactionID: distanceTransactionID} = distanceRequestPlan;

        const isExpenseReport = isMoneyRequestReportReportUtils(report);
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
            fallbackOptimisticChatReportID: distanceChatReportID,
            navigateBackToReport: backToReport,
            lastOptimisticTransactionID: distanceTransactionID,
            preResolvedChatTarget: {
                report: isExpenseReport ? report : undefined,
                chatReportID: isExpenseReport ? '' : distanceChatReportID,
            },
        });
        markSubmitExpenseEnd();
        return false;
    }

    return {createTransaction};
}

export default useDistanceSubmission;
