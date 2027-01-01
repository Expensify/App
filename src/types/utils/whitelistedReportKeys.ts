import type {PolicyReportField, Report} from '@src/types/onyx';
import type * as OnyxCommon from '@src/types/onyx/OnyxCommon';

// List of keys that are allowed on the Report type. These should be the keys that are returned from the server in OpenApp.
// Before changing this, you need confirmation from an internal engineer that the new key has been added to the report object that is returned from the back-end in OpenApp
// Any report data that you want to store in Onyx, but isn't returned from the server, should be stored in reportMetaData.
type WhitelistedReport = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        avatarUrl: unknown;
        chatType: unknown;
        hasOutstandingChildRequest: unknown;
        hasOutstandingChildTask: unknown;
        isOwnPolicyExpenseChat: unknown;
        isPinned: unknown;
        lastMessageText: unknown;
        lastVisibleActionCreated: unknown;
        lastReadTime: unknown;
        manuallyMarkedUnreadReportActionID: unknown;
        lastReadSequenceNumber: unknown;
        lastMentionedTime: unknown;
        policyAvatar: unknown;
        policyName: unknown;
        oldPolicyName: unknown;
        hasParentAccess: unknown;
        description: unknown;
        isDeletedParentAction: unknown;
        policyID: unknown;
        reportName: unknown;
        reportID: string;
        chatReportID: unknown;
        stateNum: unknown;
        statusNum: unknown;
        writeCapability: unknown;
        type: unknown;
        created: unknown;
        submitted: unknown;
        approved: unknown;
        paid: unknown;
        submitterUserID: unknown;
        submitterPayrollID: unknown;
        orderDealNumbers: unknown;
        debitedAmount: unknown;
        debitedCurrency: unknown;
        creditedAmount: unknown;
        creditedCurrency: unknown;
        withdrawalIDs: unknown;
        wiseQuote: unknown;
        wiseQuoteRequest: unknown;
        wiseQuoteError: unknown;
        visibility: unknown;
        invoiceReceiver: unknown;
        isBillPayReport: unknown;
        isHiddenForBillReceiver: unknown;
        isAwaitingActionFromCurrentUser: unknown;
        parentReportID: unknown;
        parentReportActionID: unknown;
        managerID: unknown;
        supportTicketCalendarLink: unknown;
        lastVisibleActionLastModified: unknown;
        lastMessageHtml: unknown;
        lastActorAccountID: unknown;
        lastActionType: unknown;
        ownerAccountID: unknown;
        billSenderAccountID: unknown;
        participants: unknown;
        total: unknown;
        unheldTotal: unknown;
        unheldNonReimbursableTotal: unknown;
        reimbursableTotal: unknown;
        unheldReimbursableTotal: unknown;
        currency: unknown;
        errorFields: unknown;
        errors: unknown;
        isWaitingOnBankAccount: unknown;
        canCancelReimbursement: unknown;
        isWaitingForCancelledReimbursement: unknown;
        isCancelledIOU: unknown;
        hasReportBeenRetracted: unknown;
        hasReportBeenReopened: unknown;
        approvedAccountIDs: unknown;
        isExportedToIntegration: unknown;
        hasExportError: unknown;
        iouReportID: unknown;
        preexistingReportID: unknown;
        nonReimbursableTotal: unknown;
        privateNotes: unknown;
        fieldList: unknown;
        permissions: unknown;
        tripData: {
            startDate: unknown;
            endDate: unknown;
            tripID: unknown;
        };
        private_isArchived: unknown;
        welcomeMessage: unknown;
        agentZeroProcessingRequestIndicator: unknown;
        nextStep: {
            messageKey: unknown;
            icon: unknown;
            actorAccountID: unknown;
            eta: {
                etaKey: unknown;
                dateTime: unknown;
                autoReportingFrequency: unknown;
                autoReportingOffset: unknown;
                autoReportingOffsetSecondSemiMonthly: unknown;
                timeZone: unknown;
            };
        };
        transactionCount: unknown;
        hasDeferredTransactions: unknown;
    },
    PolicyReportField['fieldID']
>;
type ReportKeys = keyof Report;
type WhitelistedReportKeys = keyof WhitelistedReport;

type ValidateKeys<T, U> = Exclude<T, U> extends never ? true : false;

// TypeScript type-level check intended to ensure that all keys in the Report type are part of the whitelisted keys.
// However, TypeScript doesn't execute code at runtime, so this check is purely for compile-time validation.
// This validation must be always TRUE.
const testReportKeys: ValidateKeys<ReportKeys, WhitelistedReportKeys> = true;
export default testReportKeys;
