import type CONST from '@src/CONST';
import type ONYXKEYS from '@src/ONYXKEYS';
import type CollectionDataSet from '@src/types/utils/CollectionDataSet';

import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import type * as OnyxCommon from './OnyxCommon';
import type {AutoReportingOffset, PolicyReportField} from './Policy';
import type WiseQuote from './WiseQuote';
import type {WiseQuoteError, WiseQuoteRequest} from './WiseQuote';

/** Preference that defines how regular the chat notifications are sent to the user */
type NotificationPreference = ValueOf<typeof CONST.REPORT.NOTIFICATION_PREFERENCE>;

/** Defines who's able to write messages in the chat */
type WriteCapability = ValueOf<typeof CONST.REPORT.WRITE_CAPABILITIES>;

/** Defines which users have access to the chat */
type RoomVisibility = ValueOf<typeof CONST.REPORT.VISIBILITY>;

/** Model of report private note */
type Note = OnyxCommon.OnyxValueWithOfflineFeedback<{
    note: string;
    errors?: OnyxCommon.Errors;
}>;

/** Report participant properties */
type Participant = OnyxCommon.OnyxValueWithOfflineFeedback<{
    /** What is the role of the participant in the report */
    role?: ValueOf<typeof CONST.REPORT.ROLE>;

    /** Whether the participant is visible in the report */
    notificationPreference: NotificationPreference;

    /** Permissions granted to the participant */
    permissions?: Array<ValueOf<typeof CONST.REPORT.PERMISSIONS>>;
}>;

/** Types of invoice receivers in a report */
type InvoiceReceiver =
    | {
          type: typeof CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL;
          accountID: number;
      }
    | {
          type: typeof CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS;
          policyID: string;
      };

/** Type of invoice receiver */
type InvoiceReceiverType = InvoiceReceiver['type'];

/** Record of report participants, indexed by their accountID */
type Participants = Record<number, Participant>;

/**
 * Report next step
 */
type ReportNextStep = {
    /** Message key */
    messageKey: ValueOf<typeof CONST.NEXT_STEP.MESSAGE_KEY>;

    /** Icon */
    icon: ValueOf<typeof CONST.NEXT_STEP.ICONS>;

    /** The account ID of the user who is required to take action. This could be -1 which translates to "an admin" */
    actorAccountID?: number;

    /** The ETA (if applicable, e.g. expected reimbursement date) */
    eta?: {
        etaKey?: ValueOf<typeof CONST.NEXT_STEP.ETA_KEY>;

        /** The ETA date time */
        dateTime?: string;

        /** The submission frequency the ETA was calculated from */
        autoReportingFrequency?: ValueOf<typeof CONST.POLICY.AUTO_REPORTING_FREQUENCIES>;

        /** The submission day the ETA was calculated from */
        autoReportingOffset?: AutoReportingOffset;

        /** The second twice a month submission day the ETA was calculated from */
        autoReportingOffsetSecondSemiMonthly?: AutoReportingOffset;

        /** The workspace timezone the ETA was calculated in */
        timeZone?: string;
    };

    /** Currency the submitter's deposit account must use for direct reimbursement, named in the waitingForSubmitterAccount copy */
    requiredDepositCurrency?: string;

    /** Whether paying from the workspace reimbursement account sends this report through a global provider */
    requiresGlobalReimbursement?: boolean;

    /** Currency the submitter receives the reimbursement in */
    depositCurrency?: string;

    /** The fill color of the icon */
    iconFill?: string;

    /** Only set while the report waits for final approval or payment on a workspace that auto-exports */
    autoExport?: {
        messageKey: ValueOf<typeof CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY>;
    } | null;
};

/** Model of report data */
type Report = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** The URL of the Group Chat report custom avatar */
        avatarUrl?: string;

        /** The date the report was created */
        created?: string;

        /** The date the report was submitted */
        submitted?: string;

        /** The date the report was approved */
        approved?: string;

        /** The date the report was paid */
        paid?: string;

        /** Custom field 1 value for the report submitter */
        submitterUserID?: string;

        /** Custom field 2 value for the report submitter */
        submitterPayrollID?: string;

        /** International reimbursement IDs associated with the report */
        orderDealNumbers?: string;

        /** Amount taken from the payer's account for this report's cross-border reimbursement */
        debitedAmount?: number;

        /** Currency of `debitedAmount` */
        debitedCurrency?: string;

        /** Amount delivered to the recipient by this report's cross-border reimbursement */
        creditedAmount?: number;

        /** Currency of `creditedAmount` */
        creditedCurrency?: string;

        /** Comma separated IDs of the report's settled withdrawals, in ascending order */
        withdrawalIDs?: string;

        /** Wise's latest price for paying this cross-currency report, shown for the admin to confirm before Pay */
        wiseQuote?: WiseQuote;

        /** The payment `wiseQuote` was asked for */
        wiseQuoteRequest?: WiseQuoteRequest;

        /** Why Wise refused the last quote asked for. Cleared when a new quote is asked for */
        wiseQuoteError?: WiseQuoteError;

        chatType?: ValueOf<typeof CONST.REPORT.CHAT_TYPE>;

        /** Whether the report has a child that is an outstanding expense that is awaiting action from the current user */
        hasOutstandingChildRequest?: boolean;

        /** Whether the report has a child task that is awaiting action from the current user */
        hasOutstandingChildTask?: boolean;

        /** Whether the user is not an admin of policyExpenseChat chat */
        isOwnPolicyExpenseChat?: boolean;

        /** Indicates if the report is pinned to the LHN or not */
        isPinned?: boolean;

        lastMessageText?: string;

        /** The time of the last message on the report */
        lastVisibleActionCreated?: string;

        /** The time when user read the last message */
        lastReadTime?: string;

        /** reportActionID the user explicitly marked as unread. Unlike lastReadTime it is stable across the
         *  optimistic→confirmed transition, so the "New" marker can anchor on a self-authored action. */
        manuallyMarkedUnreadReportActionID?: string | null;

        /** The sequence number of the last report visit */
        lastReadSequenceNumber?: number;

        /** The time of the last mention of the report */
        lastMentionedTime?: string | null;

        policyAvatar?: string | null;
        policyName?: string | null;

        /** The policy name to use for an archived report */
        oldPolicyName?: string;

        hasParentAccess?: boolean;
        description?: string;
        isDeletedParentAction?: boolean;

        /** Linked policy's ID */
        policyID?: string;

        reportName?: string;
        reportID: string;
        chatReportID?: string;
        stateNum?: ValueOf<typeof CONST.REPORT.STATE_NUM>;
        statusNum?: ValueOf<typeof CONST.REPORT.STATUS_NUM>;

        /** Which user role is capable of posting messages on the report */
        writeCapability?: WriteCapability;

        type?: string;
        visibility?: RoomVisibility;

        /** Invoice room receiver data */
        invoiceReceiver?: InvoiceReceiver;

        /** Whether the report belongs in the current user's Spend > Bills list (bills and standalone received invoices) */
        isBillPayReport?: boolean;

        /** Whether the receiver must not see this invoice, because they pay it through its linked bill */
        isHiddenForBillReceiver?: boolean;

        /** Whether the current user must act on this report, like an invoice sender who must add a bank account before a payment can finish */
        isAwaitingActionFromCurrentUser?: boolean;

        /** Number of transactions in the report */
        transactionCount?: number;

        /** OpenApp sent only the payment summary. OpenReport clears this when it loads the expenses. */
        hasDeferredTransactions?: boolean;

        parentReportID?: string;
        parentReportActionID?: string;

        /** Account ID of the report manager */
        managerID?: number;

        /** Calendar link for the support rep assigned to a support ticket */
        supportTicketCalendarLink?: string;

        lastVisibleActionLastModified?: string;

        /** HTML content of the last message in the report */
        lastMessageHtml?: string;

        /** Account ID of the user that sent the last message */
        lastActorAccountID?: number;

        lastActionType?: ValueOf<typeof CONST.REPORT.ACTIONS.TYPE>;
        ownerAccountID?: number;

        /** Sender of the invoice linked to the bill. An unlinked bill uses its owner's account. */
        billSenderAccountID?: number;

        /** Collection of report participants, indexed by their accountID */
        participants?: Participants;

        /** For expense reports, this is the total amount approved */
        total?: number;

        /** For expense reports, this is the total amount requested */
        unheldTotal?: number;

        /** Total amount of unheld non-reimbursable transactions in an expense report */
        unheldNonReimbursableTotal?: number;

        /** Total amount of reimbursable transactions including held ones, freshly computed by the backend */
        reimbursableTotal?: number;

        /** Total amount of reimbursable transactions excluding held ones, freshly computed by the backend */
        unheldReimbursableTotal?: number;

        /** For expense reports, this is the currency of the expense */
        currency?: string;

        /** Collection of errors that exist in report fields */
        errorFields?: OnyxCommon.ErrorFields;

        /** Errors used by Search to show RBR */
        errors?: OnyxCommon.Errors;

        isWaitingOnBankAccount?: boolean;

        /** Whether Auth still allows the bank reimbursement to be cancelled, returned by OpenReport */
        canCancelReimbursement?: boolean;

        /** Whether the report can't be paid until the cancelled reimbursement finishes processing */
        isWaitingForCancelledReimbursement?: boolean;

        isCancelledIOU?: boolean;
        hasReportBeenRetracted?: boolean;
        hasReportBeenReopened?: boolean;

        /**
         * Accounts that have approved the report in the current approval round.
         * Only sends on SUBMITTED expense reports.
         */
        approvedAccountIDs?: number[];

        /** Whether the report has been exported to integration */
        isExportedToIntegration?: boolean;

        hasExportError?: boolean;
        iouReportID?: string;

        /** The ID of the preexisting report (it is possible that we optimistically created a Report for which a report already exists) */
        preexistingReportID?: string;

        /** If the report contains nonreimbursable expenses, send the nonreimbursable total */
        nonReimbursableTotal?: number;

        /** Collection of participant private notes, indexed by their accountID */
        privateNotes?: Record<number, Note>;

        /** Collection of policy report fields, indexed by their fieldID */
        fieldList?: Record<string, OnyxCommon.OnyxValueWithOfflineFeedback<PolicyReportField, 'defaultValue' | 'deletable'>>;

        /** Collection of report permissions granted to the current user */
        permissions?: Array<ValueOf<typeof CONST.REPORT.PERMISSIONS>>;

        welcomeMessage?: string;
        nextStep?: ReportNextStep;
    },
    'addWorkspaceRoom' | 'avatar' | 'createChat' | 'partial' | 'reimbursed' | 'preview' | 'createReport' | 'reportName' | 'export'
>;

/** Collection of reports, indexed by report_{reportID} */
type ReportCollectionDataSet = CollectionDataSet<typeof ONYXKEYS.COLLECTION.REPORT>;

/** The open and submitted workspace expense reports, grouped by the ID of the policy they belong to */
type OutstandingReportsByPolicyID = Record<string, OnyxCollection<Report>>;

export default Report;

export type {
    NotificationPreference,
    RoomVisibility,
    WriteCapability,
    Note,
    ReportCollectionDataSet,
    Participant,
    Participants,
    InvoiceReceiver,
    InvoiceReceiverType,
    ReportNextStep,
    OutstandingReportsByPolicyID,
};
