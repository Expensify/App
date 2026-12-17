import type {OptionRowLHNDataProps} from '@components/LHNOptionsList/types';
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import {useMentionedAccountIDToNameMap} from '@hooks/useAccountIDToNameMap';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import {useIsCurrentReportID} from '@hooks/useCurrentReportID';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useGetExpensifyCardFromReportAction from '@hooks/useGetExpensifyCardFromReportAction';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import {useReportAttributesByID, useReportNameEntries} from '@hooks/useReportAttributes';
import useReportPreviewSenderID from '@hooks/useReportPreviewSenderID';

import {isBillPayHistoryAction} from '@libs/BillPayReportActionUtils';
import {getBillPayHistoryParticipant} from '@libs/getBillPayHistoryText';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getPolicyReimburserEmail} from '@libs/PolicyPaymentUtils';
import {getReportActionHtml} from '@libs/ReportActionMessageUtils';
import {
    getChangedApproverActionMessage,
    getCompanyCardConsentExpiringMessage,
    getIOUReportIDFromReportActionPreview,
    getLastVisibleActionIncludingTransactionThread,
    getLastVisibleAction,
    getOriginalMessage,
    getReportActionActorAccountID,
    isActionableJoinRequest,
    isActionableJoinRequestPendingReportAction,
    isActionableMentionWhisper,
    getNumberOfMoneyRequests,
    isActionableTrackExpense,
    isActionOfType,
    isDeletedAction,
    isInviteOrRemovedAction,
    isMoneyRequestAction,
    isReportPreviewAction,
} from '@libs/ReportActionsUtils';
import {getMentionedReportIDsInReportActions} from '@libs/ReportIDToNameMapUtils';
import {canUserPerformWriteAction as canUserPerformWriteActionUtil, getMentionedReportIDsInDescriptions, parseMovedTransactionReportIDs} from '@libs/ReportUtils';
import {getDescription} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import {getMovedReportID} from '@src/libs/ModifiedExpenseMessage';
import ONYXKEYS from '@src/ONYXKEYS';
import {getReportType} from '@src/selectors/Report';
import {getBillPayHistoryActorAccountIDSelector} from '@src/selectors/ReportAction';
import {isLinkedToBillSelector} from '@src/selectors/ReportNameValuePairs';
import type {PersonalDetailsList, Report, ReportAction, ReportActions as ReportActionsType} from '@src/types/onyx';
import type {SortedReportActionsDerivedValue, VisibleReportActionsDerivedValue} from '@src/types/onyx/DerivedValues';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {accountIDSelector} from '@selectors/PersonalDetails';
import {optionRowReportMetadataSelector} from '@selectors/ReportMetaData';
import React from 'react';

import OptionRowLHNContent from './OptionRowLHNContent';

const EMPTY_PERSONAL_DETAILS: PersonalDetailsList = {};

function invoiceReceiverPolicyIDSelector(report: OnyxEntry<Report>): string | undefined {
    return report?.invoiceReceiver && 'policyID' in report.invoiceReceiver ? report.invoiceReceiver.policyID : undefined;
}

function invoiceReceiverAccountIDSelector(report: OnyxEntry<Report>): number | undefined {
    return report?.invoiceReceiver && 'accountID' in report.invoiceReceiver ? report.invoiceReceiver.accountID : undefined;
}

/** IOUTransactionID of the newest expense in an IOU report, whose description a REPORT_PREVIEW row shows as its comment */
function latestMoneyRequestTransactionIDSelector(reportActions: OnyxEntry<ReportActionsType>): string | undefined {
    let latestAction: ReportAction | undefined;
    for (const action of Object.values(reportActions ?? {})) {
        if (!isMoneyRequestAction(action) || isDeletedAction(action) || !getOriginalMessage(action)?.IOUTransactionID) {
            continue;
        }
        if (!latestAction || action.created > latestAction.created) {
            latestAction = action;
        }
    }
    return isMoneyRequestAction(latestAction) ? getOriginalMessage(latestAction)?.IOUTransactionID : undefined;
}

function getActionAccountIDs(action: OnyxEntry<ReportAction>): Array<number | undefined> {
    if (!action) {
        return [];
    }
    const accountIDs = [action.actorAccountID, getReportActionActorAccountID(action, undefined, undefined)];
    if (isActionableJoinRequest(action)) {
        accountIDs.push(getOriginalMessage(action)?.accountID);
    }
    if (isActionableMentionWhisper(action)) {
        accountIDs.push(...(getOriginalMessage(action)?.inviteeAccountIDs ?? []));
    }
    return accountIDs;
}

type OptionRowAccountIDsParams = {
    report: OnyxEntry<Report>;
    parentReportAction: OnyxEntry<ReportAction>;
    parentReportActionActorAccountID: number | undefined;
    invoiceChatReceiverAccountID: number | undefined;
    billProcessorAccountID: number | undefined;
    billParticipantAccountID: number | undefined;
    lastAction: OnyxEntry<ReportAction>;
    ownLastAction: OnyxEntry<ReportAction>;
    reimburserAccountID: number | undefined;
    currentUserAccountID: number;
};

function getOptionRowAccountIDs({
    report,
    parentReportAction,
    parentReportActionActorAccountID,
    invoiceChatReceiverAccountID,
    billProcessorAccountID,
    billParticipantAccountID,
    lastAction,
    ownLastAction,
    reimburserAccountID,
    currentUserAccountID,
}: OptionRowAccountIDsParams): number[] {
    const accountIDs = new Set<number | undefined>([
        ...Object.keys(report?.participants ?? {}).map(Number),
        report?.ownerAccountID,
        report?.managerID,
        report?.lastActorAccountID,
        parentReportAction?.actorAccountID,
        parentReportActionActorAccountID,
        invoiceReceiverAccountIDSelector(report),
        invoiceChatReceiverAccountID,
        billProcessorAccountID,
        billParticipantAccountID,
        ...getActionAccountIDs(lastAction),
        ...getActionAccountIDs(ownLastAction),
        reimburserAccountID,
        CONST.ACCOUNT_ID.CONCIERGE,
        CONST.ACCOUNT_ID.NOTIFICATIONS,
        currentUserAccountID,
    ]);
    return Array.from(accountIDs).filter((accountID): accountID is number => accountID !== undefined);
}

/**
 * HTML of preview messages whose mentions are built from the action's payload IDs rather than stored in its message.
 * Their accountIDs must be in the scoped accountIDToName map, or the preview shows those users as hidden.
 */
function getPayloadMentionHtml(translate: LocalizedTranslate, action: OnyxEntry<ReportAction>): string | undefined {
    if (
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REROUTE) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REASSIGN_APPROVER)
    ) {
        return getChangedApproverActionMessage(translate, action);
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONSENT_EXPIRING)) {
        return getCompanyCardConsentExpiringMessage(translate, action);
    }
    return undefined;
}

function getActionReportIDs(action: OnyxEntry<ReportAction>): Array<string | undefined> {
    if (!action) {
        return [];
    }
    const {fromReportID, displayReportID} = parseMovedTransactionReportIDs(action);
    return [fromReportID, displayReportID, getIOUReportIDFromReportActionPreview(action)];
}

/*
 * This component gets the data from onyx and passes it to OptionRowLHNContent,
 * which builds the option data and renders OptionRowLHN.
 */
function OptionRowLHNData({isOptionFocused = false, viewMode = 'default', reportID, ...propsToForward}: OptionRowLHNDataProps) {
    const {translate, localeCompare, dateFnsLocale, formatPhoneNumber} = useLocalize();
    const {convertToDisplayString, convertToDisplayStringWithoutCurrency} = useCurrencyListActions();
    const isCurrentReport = useIsCurrentReportID(reportID);
    const {login, accountID: currentUserAccountID} = useCurrentUserPersonalDetails();

    const [fullReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const reportAttributes = useReportAttributesByID(reportID);
    const [reportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
    const [reportNameValuePairs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`);
    const [lastOriginalAction] = useOnyx(ONYXKEYS.DERIVED.RAM_ONLY_SORTED_REPORT_ACTIONS, {selector: (data: SortedReportActionsDerivedValue | undefined) => data?.lastActions?.[reportID]});
    const [draftComment] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${reportID}`);
    const [reportMetadata] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`, {selector: optionRowReportMetadataSelector});
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);

    const isInvoice = fullReport?.type === CONST.REPORT.TYPE.INVOICE;
    const isIOUReport = fullReport?.type === CONST.REPORT.TYPE.IOU;
    const visibleActionsSelector = (data: VisibleReportActionsDerivedValue | undefined) => {
        if (!data) {
            return undefined;
        }
        const result: VisibleReportActionsDerivedValue = {};
        const reportEntry = data[reportID];
        if (reportEntry) {
            result[reportID] = reportEntry;
        }
        if (reportAttributes?.oneTransactionThreadReportID) {
            const txThreadEntry = data[reportAttributes.oneTransactionThreadReportID];
            if (txThreadEntry) {
                result[reportAttributes.oneTransactionThreadReportID] = txThreadEntry;
            }
        }
        return result;
    };

    const [oneTransactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportAttributes?.oneTransactionThreadReportID)}`);
    const [transactionThreadReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(reportAttributes?.oneTransactionThreadReportID)}`);
    const [visibleReportActionsData] = useOnyx(ONYXKEYS.DERIVED.VISIBLE_REPORT_ACTIONS, {selector: visibleActionsSelector});
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(fullReport?.policyID)}`);
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fullReport?.policyID}`);
    const reimburserAccountID = usePersonalDetailByLogin(getPolicyReimburserEmail(policy), accountIDSelector);
    const [parentReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(fullReport?.parentReportID)}`);
    const [parentReportType] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(fullReport?.parentReportID)}`, {selector: getReportType});
    const [parentReportInvoiceReceiverPolicyID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(fullReport?.parentReportID)}`, {
        selector: invoiceReceiverPolicyIDSelector,
    });
    const [invoiceChatReceiverAccountID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(isInvoice ? fullReport?.chatReportID : undefined)}`, {
        selector: invoiceReceiverAccountIDSelector,
    });
    const [chatReportForIOU] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(isIOUReport ? fullReport?.chatReportID : undefined)}`);

    const invoiceReceiverPolicyID = parentReportInvoiceReceiverPolicyID ?? invoiceReceiverPolicyIDSelector(fullReport);
    const parentReportAction = fullReport?.parentReportActionID ? parentReportActions?.[fullReport.parentReportActionID] : undefined;
    const parentReportActionActorAccountID = getReportActionActorAccountID(parentReportAction, fullReport, fullReport);
    // A thread on a bill's creation or submission shows the bill's processor, who is usually not in the thread.
    const isParentPossibleBillPayHistory =
        (parentReportType === CONST.REPORT.TYPE.BILL || parentReportType === CONST.REPORT.TYPE.INVOICE) &&
        (isActionOfType(parentReportAction, CONST.REPORT.ACTIONS.TYPE.CREATED) ||
            isActionOfType(parentReportAction, CONST.REPORT.ACTIONS.TYPE.SUBMITTED) ||
            isActionOfType(parentReportAction, CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED));
    const parentBillProcessorAccountID = isParentPossibleBillPayHistory ? getBillPayHistoryActorAccountIDSelector(parentReportActions) : undefined;
    const [isParentInvoiceLinkedToBill = false] = useOnyx(
        `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(isParentPossibleBillPayHistory ? fullReport?.parentReportID : undefined)}`,
        {selector: isLinkedToBillSelector},
    );
    const isReportArchived = !!reportNameValuePairs?.private_isArchived;
    const canUserPerformWrite = canUserPerformWriteActionUtil(fullReport, isReportArchived);
    const actionsCollection: OnyxCollection<ReportActionsType> = {
        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]: reportActions ?? undefined,
    };
    if (reportAttributes?.oneTransactionThreadReportID) {
        actionsCollection[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportAttributes.oneTransactionThreadReportID}`] = transactionThreadReportActions ?? undefined;
    }
    const lastAction = getLastVisibleActionIncludingTransactionThread(
        reportID,
        canUserPerformWrite,
        actionsCollection,
        visibleReportActionsData,
        reportAttributes?.oneTransactionThreadReportID,
    );
    // getLastMessageTextForReport swaps an IOU CREATE/TRACK last action of a one-transaction report for the report's own last action
    const ownLastAction =
        reportAttributes?.oneTransactionThreadReportID && isMoneyRequestAction(lastAction)
            ? getLastVisibleAction(reportID, canUserPerformWrite, {}, {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]: reportActions ?? undefined}, visibleReportActionsData)
            : undefined;
    const whisperTransactionID = isActionableTrackExpense(lastAction) ? getOriginalMessage(lastAction)?.transactionID : undefined;
    const lastActionTransactionID = isMoneyRequestAction(lastAction) ? getOriginalMessage(lastAction)?.IOUTransactionID : undefined;
    const lastActionReportID = isInviteOrRemovedAction(lastAction) && lastAction?.actionName ? getOriginalMessage(lastAction)?.reportID : undefined;
    // The preview text names the rooms the last message mentions by reportID, so their names come from the same selector
    const reportNameIDs = [
        reportID,
        lastActionReportID ? String(lastActionReportID) : undefined,
        ...getActionReportIDs(lastAction),
        ...getActionReportIDs(ownLastAction),
        ...getMentionedReportIDsInReportActions([lastAction, ownLastAction]),
        // An empty room or workspace chat shows its welcome message, which is the room or workspace description
        ...getMentionedReportIDsInDescriptions(fullReport, policy),
    ];

    const [invoiceReceiverPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(invoiceReceiverPolicyID)}`);
    const [whisperTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(whisperTransactionID)}`);
    const [lastActionTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(lastActionTransactionID)}`);
    // A REPORT_PREVIEW row shows the description of the IOU report's expense when it has only one, and that expense lives outside this chat
    const previewIOUReportID = isReportPreviewAction(lastAction) && getNumberOfMoneyRequests(lastAction) === 1 ? getIOUReportIDFromReportActionPreview(lastAction) : undefined;
    const [previewTransactionID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(previewIOUReportID)}`, {
        selector: latestMoneyRequestTransactionIDSelector,
    });
    const [previewTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(previewTransactionID)}`);
    const [lastActionReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(lastActionReportID ? String(lastActionReportID) : undefined)}`);
    const [movedFromReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getMovedReportID(lastAction, CONST.REPORT.MOVE_TYPE.FROM)}`);
    const [movedToReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getMovedReportID(lastAction, CONST.REPORT.MOVE_TYPE.TO)}`);
    const reportNames = useReportNameEntries(reportNameIDs);
    const isBillPayHistory = isBillPayHistoryAction(lastAction, fullReport, isLinkedToBillSelector(reportNameValuePairs));
    const billProcessorAccountID = isBillPayHistory ? getBillPayHistoryActorAccountIDSelector(reportActions) : undefined;
    const billParticipant = isBillPayHistory ? getBillPayHistoryParticipant(fullReport, lastAction, reportActions) : undefined;
    const [personalDetails] = usePersonalDetailsByIDs(
        getOptionRowAccountIDs({
            report: fullReport,
            parentReportAction,
            parentReportActionActorAccountID,
            invoiceChatReceiverAccountID,
            billProcessorAccountID: billProcessorAccountID ?? parentBillProcessorAccountID,
            billParticipantAccountID: billParticipant?.accountID,
            lastAction,
            ownLastAction,
            reimburserAccountID,
            currentUserAccountID,
        }),
    );
    const card = useGetExpensifyCardFromReportAction({reportAction: lastAction, policyID: fullReport?.policyID});
    const reportPreviewSenderID = useReportPreviewSenderID({
        iouReport: isIOUReport ? fullReport : undefined,
        action: parentReportAction,
        chatReport: chatReportForIOU,
    });

    const lastActionOriginalMessage = isMoneyRequestAction(lastAction) ? getOriginalMessage(lastAction) : undefined;
    const mentionHtml = [
        fullReport?.lastMessageHtml,
        fullReport?.reportName,
        getReportActionHtml(lastAction),
        getReportActionHtml(ownLastAction),
        getPayloadMentionHtml(translate, lastAction),
        getPayloadMentionHtml(translate, ownLastAction),
        lastAction?.childReportName,
        ownLastAction?.childReportName,
        lastActionTransaction ? getDescription(lastActionTransaction) : lastActionOriginalMessage?.comment,
        previewTransaction ? getDescription(previewTransaction) : undefined,
    ]
        .filter(Boolean)
        .join(' ');
    const accountIDToName = useMentionedAccountIDToNameMap(mentionHtml || undefined);

    const isReportFocused = isOptionFocused && isCurrentReport;
    const hasDraftComment = !!draftComment && !draftComment.match(CONST.REGEX.EMPTY_COMMENT);
    const lastMessageTextFromReport = whisperTransactionID && !whisperTransaction ? '' : undefined;
    const hasPendingJoinRequest = Object.values(reportActions ?? {}).some(isActionableJoinRequestPendingReportAction);

    return (
        <OptionRowLHNContent
            {...propsToForward}
            viewMode={viewMode}
            isReportFocused={isReportFocused}
            hasDraftComment={hasDraftComment}
            isIOUReport={isIOUReport}
            reportPreviewSenderID={reportPreviewSenderID}
            optionDataParams={{
                dateFnsLocale,
                report: fullReport,
                reportAttributes,
                oneTransactionThreadReport,
                reportNameValuePairs,
                billProcessorAccountID,
                billParticipant,
                isParentInvoiceLinkedToBill,
                personalDetails: personalDetails ?? EMPTY_PERSONAL_DETAILS,
                policy,
                parentReportAction,
                conciergeReportID,
                lastMessageTextFromReport,
                invoiceReceiverPolicy,
                card,
                lastAction,
                lastOriginalAction,
                translate,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                isReportArchived,
                lastActionReport,
                movedFromReport,
                movedToReport,
                currentUserAccountID,
                reportAttributesDerived: reportNames,
                visibleReportActionsData,
                policyTags,
                currentUserLogin: login ?? '',
                isTrackIntentUser,
                formatPhoneNumber,
                rules,
                bankAccountList,
                reportMetadata,
                hasPendingJoinRequest,
                lastActionTransaction,
                accountIDToName,
            }}
        />
    );
}

OptionRowLHNData.displayName = 'OptionRowLHNData';

export default OptionRowLHNData;
