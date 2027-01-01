import {
    getBillReceiverEmail,
    hasPayableLinkedInvoice,
    isBillReimbursementPending,
    isBillReport,
    isStandaloneReceivedInvoice,
    shouldHideBillReport,
    shouldHideBillSearch,
} from '@libs/BillUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Domain, Policy, Report} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';

const EMAIL = 'admin@receiver.com';
const RECEIVER_EMAIL = 'receiver@receiver.com';
const adminPolicy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), role: CONST.POLICY.ROLE.ADMIN, pendingAction: undefined, archivedDate: undefined};
const receiverDomain = createMock<Domain>({accountID: 99, email: '+@receiver.com', validated: true, technicalContactEmail: RECEIVER_EMAIL});

function getPolicies(policy: Policy): OnyxCollection<Policy> {
    return {[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy};
}

function getDomains(domain: Domain): OnyxCollection<Domain> {
    return {[`${ONYXKEYS.COLLECTION.DOMAIN}${domain.accountID}`]: domain};
}

describe('BillUtils', () => {
    describe('isBillReport', () => {
        it.each([
            {type: CONST.REPORT.TYPE.BILL, expected: true},
            {type: CONST.REPORT.TYPE.INVOICE, expected: false},
            {type: CONST.REPORT.TYPE.EXPENSE, expected: false},
        ])('returns $expected for a $type report', ({type, expected}) => {
            // Given a report of one type
            const report: Report = {reportID: '1', type};

            // When we check whether it's a bill
            // Then only bills match, so invoices and expense reports keep their own flows
            expect(isBillReport(report)).toBe(expected);
        });

        it('returns false when the report is missing', () => {
            // Given a report that isn't loaded yet
            // When we check whether it's a bill
            // Then it doesn't count as a bill
            expect(isBillReport(undefined)).toBe(false);
        });
    });

    describe('isBillReimbursementPending', () => {
        it('returns true only for a bill with a pending reimbursement change', () => {
            // Given a bill with a pending reimbursement change, a settled bill without one, and an expense report with one
            const pendingBill = createMock<Report>({
                reportID: '1',
                type: CONST.REPORT.TYPE.BILL,
                pendingFields: {reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            });
            const idleBill = createMock<Report>({reportID: '2', type: CONST.REPORT.TYPE.BILL});
            const pendingExpense = createMock<Report>({
                reportID: '3',
                type: CONST.REPORT.TYPE.EXPENSE,
                pendingFields: {reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            });

            // When we check whether a bill reimbursement change is in flight
            // Then only the bill with pendingFields.reimbursed matches
            expect(isBillReimbursementPending(pendingBill)).toBe(true);
            expect(isBillReimbursementPending(idleBill)).toBe(false);
            expect(isBillReimbursementPending(pendingExpense)).toBe(false);
            expect(isBillReimbursementPending(undefined)).toBe(false);
        });
    });

    describe('shouldHideBillReport', () => {
        it.each([
            {reportType: CONST.REPORT.TYPE.BILL, isBillPayBetaEnabled: false, expected: true},
            {reportType: CONST.REPORT.TYPE.BILL, isBillPayBetaEnabled: true, expected: false},
            {reportType: CONST.REPORT.UNSUPPORTED_TYPE.PAYCHECK, isBillPayBetaEnabled: false, expected: false},
            {reportType: CONST.REPORT.TYPE.INVOICE, isBillPayBetaEnabled: false, expected: false},
        ])('returns $expected for $reportType when isBillPayBetaEnabled is $isBillPayBetaEnabled', ({reportType, isBillPayBetaEnabled, expected}) => {
            // Given a report type and the user's newDotBillPay beta state
            // When the report screen checks whether to hide the report
            // Then only bills are hidden, and only from users without the beta
            expect(shouldHideBillReport(reportType, isBillPayBetaEnabled)).toBe(expected);
        });
    });

    describe('shouldHideBillSearch', () => {
        it.each([
            {searchType: CONST.SEARCH.DATA_TYPES.BILL, isBillPayBetaEnabled: false, expected: true},
            {searchType: 'BILL', isBillPayBetaEnabled: false, expected: true},
            {searchType: CONST.SEARCH.DATA_TYPES.BILL, isBillPayBetaEnabled: true, expected: false},
            {searchType: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, isBillPayBetaEnabled: false, expected: false},
            {searchType: [CONST.SEARCH.DATA_TYPES.EXPENSE, CONST.SEARCH.DATA_TYPES.INVOICE], isBillPayBetaEnabled: false, expected: false},
            {searchType: [CONST.SEARCH.DATA_TYPES.BILL, CONST.SEARCH.DATA_TYPES.EXPENSE], isBillPayBetaEnabled: false, expected: false},
            {searchType: undefined, isBillPayBetaEnabled: false, expected: false},
        ])('returns $expected for $searchType when isBillPayBetaEnabled is $isBillPayBetaEnabled', ({searchType, isBillPayBetaEnabled, expected}) => {
            // Given a search type and the user's newDotBillPay beta state
            // When Search checks whether to hide a bill query
            // Then only single bill searches are hidden, and only from users without the beta
            expect(shouldHideBillSearch(searchType, isBillPayBetaEnabled)).toBe(expected);
        });
    });

    describe('getBillReceiverEmail', () => {
        it('returns the technical contact of the user email domain', () => {
            // Given an admin of a Control policy whose private domain has a technical contact
            // When the app looks up who receives the bills that the user creates
            const receiverEmail = getBillReceiverEmail({email: EMAIL, isFromPublicDomain: false, policies: getPolicies(adminPolicy), domains: getDomains(receiverDomain)});

            // Then it is the technical contact, because Classic sends bills to the technical contact of the user's domain
            expect(receiverEmail).toBe(RECEIVER_EMAIL);
        });

        it.each([
            {case: 'a member of the policy', policy: {...adminPolicy, role: CONST.POLICY.ROLE.USER}},
            {case: 'an admin of a personal policy', policy: {...adminPolicy, type: CONST.POLICY.TYPE.PERSONAL}},
            {case: 'an admin of a Submit policy', policy: {...adminPolicy, type: CONST.POLICY.TYPE.SUBMIT}},
            {case: 'an admin of a policy that is being deleted', policy: {...adminPolicy, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
        ])('returns undefined for $case', ({policy}) => {
            // Given a user who is not an admin of an active Collect or Control policy
            // When the app looks up who receives the bills that the user creates
            const receiverEmail = getBillReceiverEmail({email: EMAIL, isFromPublicDomain: false, policies: getPolicies(policy), domains: getDomains(receiverDomain)});

            // Then there is none, because Classic lets only admins of those policies create bills
            expect(receiverEmail).toBeUndefined();
        });

        it.each([
            {case: 'the domain has no technical contact', domain: {...receiverDomain, technicalContactEmail: undefined}, isFromPublicDomain: false},
            {case: 'the technical contact is on another domain', domain: {...receiverDomain, email: '+@other.com'}, isFromPublicDomain: false},
            {case: 'the user email is on a public domain', domain: receiverDomain, isFromPublicDomain: true},
        ])('returns undefined when $case', ({domain, isFromPublicDomain}) => {
            // Given an admin whose own email domain has no technical contact to receive the bill
            // When the app looks up who receives the bills that the user creates
            const receiverEmail = getBillReceiverEmail({email: EMAIL, isFromPublicDomain, policies: getPolicies(adminPolicy), domains: getDomains(domain)});

            // Then there is none, so the user can't create a bill
            expect(receiverEmail).toBeUndefined();
        });
    });

    describe('isStandaloneReceivedInvoice', () => {
        it('matches an individual invoice room receiver when isBillPayReport is omitted and managerID differs', () => {
            // Given an invoice report without isBillPayReport whose managerID is not the current user
            const invoice: Report = {
                reportID: '300',
                type: CONST.REPORT.TYPE.INVOICE,
                ownerAccountID: 20,
                managerID: 30,
            };
            const matchingRoom: Report = {
                reportID: '301',
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
                invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL, accountID: 10},
            };
            const otherRoom: Report = {
                ...matchingRoom,
                reportID: '302',
                invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL, accountID: 99},
            };

            // When we check whether the invoice is a standalone received invoice for accountID 10
            // Then it matches only the room addressed to accountID 10
            expect(isStandaloneReceivedInvoice({report: invoice, currentUserAccountID: 10, chatReport: matchingRoom})).toBe(true);
            expect(isStandaloneReceivedInvoice({report: invoice, currentUserAccountID: 10, chatReport: otherRoom})).toBe(false);
        });

        it('requires receiver policy admin role for a business invoice even when managerID matches', () => {
            // Given a business invoice without isBillPayReport whose managerID matches the current user, who is only a member of the receiver policy
            const memberPolicy: Policy = {...adminPolicy, role: CONST.POLICY.ROLE.USER};
            const businessRoom: Report = {
                reportID: '310',
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
                invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS, policyID: adminPolicy.id},
            };
            const invoice: Report = {
                reportID: '311',
                type: CONST.REPORT.TYPE.INVOICE,
                ownerAccountID: 20,
                managerID: 10,
            };

            // When we check whether the invoice is a standalone received invoice for accountID 10
            // Then it requires admin role on the receiver policy, matching canIOUBePaid
            expect(isStandaloneReceivedInvoice({report: invoice, currentUserAccountID: 10, chatReport: businessRoom, invoiceReceiverPolicy: memberPolicy})).toBe(false);
            expect(isStandaloneReceivedInvoice({report: invoice, currentUserAccountID: 10, chatReport: businessRoom, invoiceReceiverPolicy: adminPolicy})).toBe(true);
        });

        it('falls back to Onyx receiver and link state when a shared report channel update sets isBillPayReport to false', () => {
            // Given an invoice pushed by SendInvoice with the false isBillPayReport flag from the sender
            const individualRoom: Report = {
                reportID: '320',
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
                invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL, accountID: 10},
            };
            const businessRoom: Report = {
                reportID: '321',
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
                invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS, policyID: adminPolicy.id},
            };
            const pushedInvoice: Report = {
                reportID: '322',
                type: CONST.REPORT.TYPE.INVOICE,
                ownerAccountID: 20,
                managerID: 10,
                isBillPayReport: false,
                isHiddenForBillReceiver: false,
            };

            // When the receiver, sender, or linked bill state is evaluated
            // Then the individual receiver and receiver policy admin match while the sender and linked invoice stay excluded
            expect(isStandaloneReceivedInvoice({report: pushedInvoice, currentUserAccountID: 10, chatReport: individualRoom})).toBe(true);
            expect(isStandaloneReceivedInvoice({report: pushedInvoice, currentUserAccountID: 20, chatReport: individualRoom})).toBe(false);
            expect(isStandaloneReceivedInvoice({report: pushedInvoice, currentUserAccountID: 10, chatReport: individualRoom, invoiceReportNameValuePairs: {billID: '999'}})).toBe(false);
            expect(isStandaloneReceivedInvoice({report: pushedInvoice, currentUserAccountID: 10, chatReport: businessRoom, invoiceReceiverPolicy: adminPolicy})).toBe(true);
            expect(
                isStandaloneReceivedInvoice({
                    report: pushedInvoice,
                    currentUserAccountID: 10,
                    chatReport: businessRoom,
                    invoiceReceiverPolicy: {...adminPolicy, role: CONST.POLICY.ROLE.USER},
                }),
            ).toBe(false);
        });
    });

    describe('hasPayableLinkedInvoice', () => {
        const submittedInvoice: Report = {
            reportID: '400',
            type: CONST.REPORT.TYPE.INVOICE,
            policyID: 'vendorPolicy',
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };

        it('returns true when bill name-value pairs or the linked invoice report are not hydrated', () => {
            // Given a bill whose name-value pairs are absent, or whose invoiceID points to an invoice report that is not loaded
            // When linked-invoice eligibility is checked
            // Then the bill is not hidden because incomplete client metadata must not drop a payable bill
            expect(hasPayableLinkedInvoice({billReportID: 'bill1'})).toBe(true);
            expect(hasPayableLinkedInvoice({billReportID: 'bill1', billReportNameValuePairs: {invoiceID: '400'}})).toBe(true);
        });

        it('rejects bills missing an invoiceID or whose linked invoice is draft, paid, unlinked, or archived on an archived policy', () => {
            // Given a bill linked to various ineligible invoices and one active submitted invoice
            const archivedVendorPolicy: Policy = {...adminPolicy, id: 'vendorPolicy', archivedDate: '2026-01-01'};
            const activeVendorPolicy: Policy = {...adminPolicy, id: 'vendorPolicy'};
            const draftInvoice: Report = {...submittedInvoice, stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN};
            const paidInvoice: Report = {...submittedInvoice, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED};

            // When linked-invoice eligibility is checked
            // Then only the submitted invoice with matching reciprocal billID and unarchived policy passes
            expect(hasPayableLinkedInvoice({billReportID: 'bill1', billReportNameValuePairs: {}})).toBe(false);
            expect(
                hasPayableLinkedInvoice({
                    billReportID: 'bill1',
                    billReportNameValuePairs: {invoiceID: '400'},
                    linkedInvoice: draftInvoice,
                    linkedInvoiceNameValuePairs: {billID: 'bill1'},
                }),
            ).toBe(false);
            expect(
                hasPayableLinkedInvoice({
                    billReportID: 'bill1',
                    billReportNameValuePairs: {invoiceID: '400'},
                    linkedInvoice: paidInvoice,
                    linkedInvoiceNameValuePairs: {billID: 'bill1'},
                }),
            ).toBe(false);
            expect(
                hasPayableLinkedInvoice({
                    billReportID: 'bill1',
                    billReportNameValuePairs: {invoiceID: '400'},
                    linkedInvoice: submittedInvoice,
                    linkedInvoiceNameValuePairs: {billID: 'otherBill'},
                }),
            ).toBe(false);
            expect(
                hasPayableLinkedInvoice({
                    billReportID: 'bill1',
                    billReportNameValuePairs: {invoiceID: '400'},
                    linkedInvoice: submittedInvoice,
                    linkedInvoiceNameValuePairs: {billID: 'bill1', private_isArchived: '2026-01-01 00:00:00'},
                    linkedInvoicePolicy: archivedVendorPolicy,
                }),
            ).toBe(false);
            expect(
                hasPayableLinkedInvoice({
                    billReportID: 'bill1',
                    billReportNameValuePairs: {invoiceID: '400'},
                    linkedInvoice: submittedInvoice,
                    linkedInvoiceNameValuePairs: {billID: 'bill1', private_isArchived: '2026-01-01 00:00:00'},
                    linkedInvoicePolicy: activeVendorPolicy,
                }),
            ).toBe(true);
            expect(
                hasPayableLinkedInvoice({
                    billReportID: 'bill1',
                    billReportNameValuePairs: {invoiceID: '400'},
                    linkedInvoice: submittedInvoice,
                    linkedInvoiceNameValuePairs: {billID: 'bill1'},
                }),
            ).toBe(true);
        });
    });
});
