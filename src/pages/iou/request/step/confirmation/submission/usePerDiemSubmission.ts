import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useOutstandingReportsForPolicy from '@hooks/useOutstandingReportsForPolicy';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import useReportTransactions from '@hooks/useReportTransactions';
import {useResolvedSelfDMReport} from '@hooks/useSelfDMReport';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getReusableP2PReportID, resolveOptimisticChatReportID} from '@libs/IOUUtils';
import Log from '@libs/Log';
import cleanupAfterExpenseCreate from '@libs/Navigation/helpers/cleanupAfterExpenseCreate';
import dismissModalAndOpenReportInInboxTab from '@libs/Navigation/helpers/dismissModalAndOpenReportInInboxTab';
import navigateAfterExpenseCreate from '@libs/Navigation/helpers/navigateAfterExpenseCreate';
import Navigation from '@libs/Navigation/Navigation';
import {
    generateReportID,
    getChatReportFromMoneyRequestReport,
    getReportOrDraftReport,
    hasViolations as hasViolationsReportUtils,
    isMoneyRequestReport as isMoneyRequestReportReportUtils,
} from '@libs/ReportUtils';
import markSubmitExpenseEnd from '@libs/telemetry/markSubmitExpenseEnd';
import {getIsFromGlobalCreate} from '@libs/TransactionUtils';

import {
    commitPerDiemExpense,
    getPerDiemExpenseChatReport,
    getPerDiemExpensePolicyID,
    hasCompletePerDiemCustomUnit,
    planPerDiemExpense,
    submitPerDiemExpenseForSelfDM,
} from '@userActions/IOU/PerDiem';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetailsList, PolicyCategories, Report} from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type Policy from '@src/types/onyx/Policy';
import type Transaction from '@src/types/onyx/Transaction';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import type {CreateTransactionParams, SubmissionHandle} from './types';

import useSubmissionOnboardingIntent from './useSubmissionOnboardingIntent';
import useSubmissionRecentlyUsedData from './useSubmissionRecentlyUsedData';
import useSubmissionViolations from './useSubmissionViolations';

type UsePerDiemSubmissionParams = {
    transaction: OnyxEntry<Transaction>;
    report: OnyxEntry<Report>;
    reportDrafts: OnyxCollection<Report>;
    policy: OnyxEntry<Policy>;
    policyCategories: OnyxEntry<PolicyCategories>;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    currentUserPersonalDetails: CurrentUserPersonalDetails;
    selectedParticipants: Participant[];
    isTrackExpense: boolean;
    isSelfDMDestination: boolean;
    backToReport?: string;
    onExpenseWriteWillStart?: () => void;
};

/** Hook implementing the per-diem submission path (CreatePerDiemExpense / self-DM) for the expense confirmation screen. */
function usePerDiemSubmission({
    transaction,
    report,
    reportDrafts,
    policy,
    policyCategories,
    personalDetails,
    currentUserPersonalDetails,
    selectedParticipants,
    isTrackExpense,
    isSelfDMDestination,
    backToReport,
    onExpenseWriteWillStart,
}: UsePerDiemSubmissionParams): SubmissionHandle {
    const {formatPhoneNumber} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);

    const {isTrackIntentUser, isLookingAroundUser} = useSubmissionOnboardingIntent();
    const delegateAccountID = useDelegateAccountID();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const reportTransactions = useReportTransactions(report?.reportID);
    const {transactionViolations} = useSubmissionViolations();

    const policyID = policy?.id;
    const [recentlyUsedDestinations] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_DESTINATIONS}${policyID}`);
    const {policyRecentlyUsedCategories, policyRecentlyUsedTags, policyRecentlyUsedCurrencies} = useSubmissionRecentlyUsedData(policyID);
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [quickAction] = useOnyx(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE);
    const {selfDMReport} = useResolvedSelfDMReport();

    const hasViolations = hasViolationsReportUtils(report?.reportID, transactionViolations, currentUserPersonalDetails.accountID, currentUserPersonalDetails.login ?? '');

    const perDiemParticipant = selectedParticipants.at(0);
    const perDiemParticipantParams = perDiemParticipant
        ? {
              payeeEmail: currentUserPersonalDetails.login,
              payeeAccountID: currentUserPersonalDetails.accountID,
              participant: perDiemParticipant,
          }
        : undefined;
    const [perDiemPolicyExpenseChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(perDiemParticipant?.reportID)}`);
    const perDiemChatReport = perDiemParticipantParams
        ? getPerDiemExpenseChatReport({
              report,
              participantParams: perDiemParticipantParams,
              policyExpenseChat: perDiemPolicyExpenseChat,
              currentUserAccountIDParam: currentUserPersonalDetails.accountID,
          })
        : undefined;
    const [perDiemChatIOUReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(perDiemChatReport?.iouReportID)}`);
    const perDiemOutstandingReports = useOutstandingReportsForPolicy(perDiemChatReport?.policyID);
    const earlyPerDiemExpensePolicyID = perDiemParticipantParams
        ? getPerDiemExpensePolicyID({
              report,
              participantParams: perDiemParticipantParams,
              policyExpenseChat: perDiemPolicyExpenseChat,
              chatIOUReport: perDiemChatIOUReport,
              existingIOUReport: undefined,
              isASAPSubmitBetaEnabled,
              rules,
              currentUserAccountIDParam: currentUserPersonalDetails.accountID,
          })
        : undefined;
    const [perDiemExpensePolicyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${earlyPerDiemExpensePolicyID}`);

    function createTransaction({shouldHandleNavigation, writeBarrier}: CreateTransactionParams) {
        if (!transaction) {
            markSubmitExpenseEnd();
            return false;
        }

        const participant = selectedParticipants.at(0);
        if (!participant || isEmptyObject(transaction.comment) || isEmptyObject(transaction.comment.customUnit)) {
            markSubmitExpenseEnd();
            return false;
        }
        const trimmedComment = transaction.comment?.comment?.trim() ?? '';

        onExpenseWriteWillStart?.();

        if (isTrackExpense) {
            // Mirror the action's bail: a submit it would no-op must not clean up or dismiss.
            if (!isEmptyObject(policy) && hasCompletePerDiemCustomUnit(transaction.comment?.customUnit)) {
                const optimisticChatReportID = selfDMReport?.reportID ?? generateReportID();

                submitPerDiemExpenseForSelfDM({
                    getCurrencyDecimals,
                    writeBarrier,
                    selfDMReport,
                    policy,
                    transactionParams: {
                        currency: transaction.currency,
                        created: transaction.created,
                        comment: trimmedComment,
                        category: transaction.category,
                        tag: transaction.tag,
                        customUnit: transaction.comment?.customUnit,
                        billable: transaction.billable,
                        reimbursable: transaction.reimbursable,
                        attendees: transaction.comment?.attendees,
                        isFromGlobalCreate: getIsFromGlobalCreate(transaction),
                    },
                    currentUserAccountIDParam: currentUserPersonalDetails.accountID,
                    currentUserEmailParam: currentUserPersonalDetails.login ?? '',
                    quickAction,
                    optimisticChatReportID,
                    delegateAccountID,
                    isTrackIntentUser,
                });

                if (shouldHandleNavigation) {
                    cleanupAfterExpenseCreate({draftTransactionIDs: [CONST.IOU.OPTIMISTIC_TRANSACTION_ID], shouldWaitForUpcomingTransition: true});
                    dismissModalAndOpenReportInInboxTab(optimisticChatReportID, false, false);
                } else {
                    cleanupAfterExpenseCreate({draftTransactionIDs: [CONST.IOU.OPTIMISTIC_TRANSACTION_ID]});
                }
            } else {
                Log.alert('[usePerDiemSubmission] Skipped per diem self-DM submit: missing policy or incomplete custom unit');
            }

            markSubmitExpenseEnd();
            return false;
        }

        const isExpenseReport = isMoneyRequestReportReportUtils(report);
        let existingChatReport = report;
        if (isExpenseReport) {
            existingChatReport = getChatReportFromMoneyRequestReport(report, reportDrafts?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${report?.chatReportID}`] ?? {});
        } else if (!report?.reportID && participant.isPolicyExpenseChat && participant.reportID) {
            existingChatReport = getReportOrDraftReport({reportID: participant.reportID, reportDraft: reportDrafts?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${participant.reportID}`] ?? {}});
        }

        // The recipient can be swapped without this screen remounting, so `existingChatReport` above
        // can still be whoever was selected before. Use the ID confirmation committed for the current
        // pick instead, so the pre-mounted report stays aligned with a brand-new P2P recipient.
        const transactionReportID = transaction.reportID;

        // Reuse it so the pre-mounted screen subscribes to the report created on submission.
        const reusableP2PReportID = !isExpenseReport ? getReusableP2PReportID(participant, transactionReportID) : undefined;
        const participantAccountIDs = [participant.accountID ?? CONST.DEFAULT_NUMBER_ID, currentUserPersonalDetails.accountID];
        const reportIDs =
            !isExpenseReport && !participant.isPolicyExpenseChat
                ? resolveOptimisticChatReportID(participantAccountIDs, undefined, reusableP2PReportID)
                : resolveOptimisticChatReportID(participantAccountIDs, existingChatReport);
        const {optimisticChatReportID, chatReportID} = reportIDs;
        const activeReportID = isExpenseReport ? report?.reportID : chatReportID;
        const notifyReportID = isExpenseReport && Navigation.getTopmostReportId() === report?.reportID ? report?.reportID : chatReportID;

        const perDiemExpensePlan = planPerDiemExpense({
            isVendorMatchingBetaEnabled,
            getCurrencyDecimals,
            report,
            participantParams: {
                payeeEmail: currentUserPersonalDetails.login,
                payeeAccountID: currentUserPersonalDetails.accountID,
                participant,
            },
            policyParams: {
                policy,
                policyTagList: policyTags,
                policyRecentlyUsedTags,
                policyCategories,
                policyRecentlyUsedCategories,
            },
            recentlyUsedParams: {
                destinations: recentlyUsedDestinations,
            },
            transactionParams: {
                currency: transaction.currency,
                created: transaction.created,
                comment: trimmedComment,
                category: transaction.category,
                tag: transaction.tag,
                customUnit: transaction.comment?.customUnit,
                billable: transaction.billable,
                reimbursable: transaction.reimbursable,
                attendees: transaction.comment?.attendees,
                isFromGlobalCreate: getIsFromGlobalCreate(transaction),
            },
            policyTags: perDiemExpensePolicyTags ?? {},
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            isASAPSubmitBetaEnabled,
            currentUserAccountIDParam: currentUserPersonalDetails.accountID,
            currentUserEmailParam: currentUserPersonalDetails.login ?? '',
            hasViolations,
            policyRecentlyUsedCurrencies,
            quickAction,
            personalDetails,
            optimisticChatReportID,
            notifyReportID,
            formatPhoneNumber,
            delegateAccountID,
            isTrackIntentUser,
            rules,
            existingReports: {
                policyExpenseChat: perDiemPolicyExpenseChat,
                chatIOUReport: perDiemChatIOUReport,
                outstandingReportsForPolicy: perDiemOutstandingReports,
            },
        });

        const targetReportID = backToReport ?? activeReportID;

        if (perDiemExpensePlan) {
            commitPerDiemExpense(perDiemExpensePlan, writeBarrier);
            cleanupAfterExpenseCreate({draftTransactionIDs: [CONST.IOU.OPTIMISTIC_TRANSACTION_ID], shouldWaitForUpcomingTransition: shouldHandleNavigation});
        }
        if (perDiemExpensePlan && targetReportID) {
            navigateAfterExpenseCreate({
                activeReportID: targetReportID,
                transactionID: perDiemExpensePlan.transactionID,
                isFromGlobalCreate: getIsFromGlobalCreate(transaction),
                hasMultipleTransactions: reportTransactions.length > 0,
                shouldFlagNewTransactionForChatPreview: shouldHandleNavigation && targetReportID === chatReportID,
                shouldNavigate: shouldHandleNavigation,
                isLookingAroundUser,
                isSelfDMDestination,
            });
        }
        markSubmitExpenseEnd();
        return false;
    }

    return {createTransaction};
}

export default usePerDiemSubmission;
