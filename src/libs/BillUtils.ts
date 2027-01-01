import CONST from '@src/CONST';
import type {BankAccountList, Domain, OnyxInputOrEntry, Policy, Report, ReportNameValuePairs} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';

import {isPolicyAdmin} from './PolicyUtils/permissions';
import {isArchivedOrPendingDeletePolicy, isPaidGroupPolicy} from './PolicyUtils/policyType';
import {isInvoiceReport} from './ReportTypeAndStatus';

type BillReceiverEmailParams = {
    /** Email of the current user */
    email: string | undefined;

    /** Whether the user's email domain is a public one, such as gmail.com, which has no technical contact */
    isFromPublicDomain: boolean | undefined;

    policies: OnyxCollection<Policy>;

    domains: OnyxCollection<Domain>;
};

type StandaloneReceivedInvoiceParams = {
    report: OnyxInputOrEntry<Report>;
    currentUserAccountID: number;
    chatReport?: OnyxInputOrEntry<Report>;
    invoiceReceiverPolicy?: OnyxInputOrEntry<Policy>;
    invoiceReportNameValuePairs?: OnyxInputOrEntry<ReportNameValuePairs>;
};

type PayableLinkedInvoiceParams = {
    billReportID: string;
    billReportNameValuePairs?: OnyxInputOrEntry<ReportNameValuePairs>;
    linkedInvoice?: OnyxInputOrEntry<Report>;
    linkedInvoiceNameValuePairs?: OnyxInputOrEntry<ReportNameValuePairs>;
    linkedInvoicePolicy?: OnyxInputOrEntry<Policy>;
};

/** Bills are the reports that receivers approve and pay for a vendor's invoice. */
function isBillReport(report: OnyxInputOrEntry<Report>): boolean {
    return report?.type === CONST.REPORT.TYPE.BILL;
}

/**
 * Returns whether an invoice report is a standalone received invoice that belongs in Spend > Bills.
 * Treats a true Auth isBillPayReport flag as a match, and otherwise reads the receiver and linked bill state
 * from Onyx because shared report channel updates can carry a false flag from the sender.
 */
function isStandaloneReceivedInvoice({report, currentUserAccountID, chatReport, invoiceReceiverPolicy, invoiceReportNameValuePairs}: StandaloneReceivedInvoiceParams): boolean {
    if (!report || !isInvoiceReport(report) || report.isHiddenForBillReceiver) {
        return false;
    }
    if (report.isBillPayReport) {
        return true;
    }
    if (invoiceReportNameValuePairs?.billID) {
        return false;
    }
    if (chatReport?.invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL) {
        return currentUserAccountID !== CONST.DEFAULT_NUMBER_ID && chatReport.invoiceReceiver.accountID === currentUserAccountID;
    }
    if (chatReport?.invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS) {
        return isPolicyAdmin(invoiceReceiverPolicy);
    }
    return currentUserAccountID !== CONST.DEFAULT_NUMBER_ID && report.managerID === currentUserAccountID;
}

/** Returns whether a bill has a payment or cancellation in flight. */
function isBillReimbursementPending(report: OnyxInputOrEntry<Report>): boolean {
    return isBillReport(report) && !!report?.pendingFields?.reimbursed;
}

/** Returns whether a bill's approval state allows payment under the policy's approval mode. */
function isBillInPayableApprovalState(report: OnyxInputOrEntry<Report>, policy: OnyxInputOrEntry<Policy>): boolean {
    const isFinallyApproved =
        report?.stateNum === CONST.REPORT.STATE_NUM.APPROVED && (report.statusNum === CONST.REPORT.STATUS_NUM.APPROVED || report.statusNum === CONST.REPORT.STATUS_NUM.CLOSED);

    // When approvals are turned off on the policy, a submitted bill and a bill whose payment was canceled can be paid without approval.
    const isPayableWithoutApproval =
        policy?.approvalMode === CONST.POLICY.APPROVAL_MODE.OPTIONAL &&
        report?.stateNum === CONST.REPORT.STATE_NUM.SUBMITTED &&
        (report.statusNum === CONST.REPORT.STATUS_NUM.SUBMITTED || report.statusNum === CONST.REPORT.STATUS_NUM.CLOSED);
    return isFinallyApproved || isPayableWithoutApproval;
}

/**
 * Returns whether a bill's linked invoice can be paid, matching Auth's getBillWithPayableLinkedInvoiceFilter.
 * When the bill's name-value pairs are not loaded (such as an optimistic bill), returns true rather than hiding it.
 */
function hasPayableLinkedInvoice({billReportID, billReportNameValuePairs, linkedInvoice, linkedInvoiceNameValuePairs, linkedInvoicePolicy}: PayableLinkedInvoiceParams): boolean {
    if (!billReportNameValuePairs) {
        return true;
    }

    if (!billReportNameValuePairs.invoiceID) {
        return false;
    }

    // If the linked invoice report itself is not hydrated in Onyx (for example for a newly added policy admin), do not hide the bill.
    if (!linkedInvoice) {
        return true;
    }

    if (!isInvoiceReport(linkedInvoice)) {
        return false;
    }

    if (linkedInvoiceNameValuePairs && (linkedInvoiceNameValuePairs.billID === undefined || String(linkedInvoiceNameValuePairs.billID) !== billReportID)) {
        return false;
    }

    if (linkedInvoice.stateNum !== CONST.REPORT.STATE_NUM.SUBMITTED && linkedInvoice.stateNum !== CONST.REPORT.STATE_NUM.APPROVED) {
        return false;
    }

    if (linkedInvoice.statusNum === CONST.REPORT.STATUS_NUM.REIMBURSED) {
        return false;
    }

    const isArchivedOnArchivedPolicy =
        !!linkedInvoiceNameValuePairs?.private_isArchived && !!linkedInvoice.policyID && linkedInvoice.policyID !== CONST.POLICY.ID_FAKE && !!linkedInvoicePolicy?.archivedDate;
    return !isArchivedOnArchivedPolicy;
}

/** Bills stay hidden from users without the newDotBillPay beta. */
function shouldHideBillReport(reportType: string | undefined, isBillPayBetaEnabled: boolean): boolean {
    return reportType === CONST.REPORT.TYPE.BILL && !isBillPayBetaEnabled;
}

/** Bill searches stay hidden from users without the newDotBillPay beta. */
function shouldHideBillSearch(searchType: string | string[] | undefined, isBillPayBetaEnabled: boolean): boolean {
    // The search parser returns an array when a query includes more than one type, such as type:expense,invoice.
    return typeof searchType === 'string' && searchType.toLowerCase() === CONST.SEARCH.DATA_TYPES.BILL && !isBillPayBetaEnabled;
}

/**
 * Returns the technical contact of the user's email domain, who receives the bills that the user creates. Returns
 * undefined when the user can't create bills. As in Classic, only an admin of a Collect or Control policy on a private
 * domain with a technical contact can create them.
 */
function getBillReceiverEmail({email, isFromPublicDomain, policies, domains}: BillReceiverEmailParams): string | undefined {
    if (!email || isFromPublicDomain) {
        return undefined;
    }
    const isPaidPolicyAdmin = Object.values(policies ?? {}).some((policy) => isPolicyAdmin(policy) && isPaidGroupPolicy(policy) && !isArchivedOrPendingDeletePolicy(policy));
    if (!isPaidPolicyAdmin) {
        return undefined;
    }
    const emailDomain = Str.extractEmailDomain(email).toLowerCase();
    const domain = Object.values(domains ?? {}).find((item) => !!item?.email && Str.extractEmailDomain(item.email).toLowerCase() === emailDomain);
    return domain?.technicalContactEmail ? domain.technicalContactEmail : undefined;
}

/** Returns the account that gets a report rejected back to the start. A bill goes back to the invoice sender. */
function getRejectToStartAccountID(report: OnyxInputOrEntry<Report>): number | undefined {
    return isBillReport(report) ? report?.billSenderAccountID : report?.ownerAccountID;
}

/** Returns the verified US business bank accounts that can pay a USD bill by ACH. */
function getPayableBillBankAccounts(bankAccounts: OnyxEntry<BankAccountList>): BankAccountList {
    return Object.fromEntries(
        Object.entries(bankAccounts ?? {}).filter(([, bank]) => {
            // Legacy US accounts can omit the country, and some accounts store it only on bankCountry.
            const bankCountry = bank.accountData?.additionalData?.country || bank.bankCountry || CONST.COUNTRY.US;
            return (
                bank.accountData?.type === CONST.BANK_ACCOUNT.TYPE.BUSINESS &&
                bank.accountData.allowDebit &&
                bank.accountData.state === CONST.BANK_ACCOUNT.STATE.OPEN &&
                bank.accountData.riskChecked &&
                bank.bankCurrency === CONST.CURRENCY.USD &&
                bankCountry === CONST.COUNTRY.US &&
                !!bank.methodID
            );
        }),
    );
}

export {
    getBillReceiverEmail,
    getPayableBillBankAccounts,
    getRejectToStartAccountID,
    hasPayableLinkedInvoice,
    isBillInPayableApprovalState,
    isBillReimbursementPending,
    isBillReport,
    isStandaloneReceivedInvoice,
    shouldHideBillReport,
    shouldHideBillSearch,
};
export type {StandaloneReceivedInvoiceParams};
