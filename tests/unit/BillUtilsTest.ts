import {getBillReceiverEmail, getSelfApprovalAccountID, isBillReimbursementPending, isBillReport, isSelfApprovalAccount, shouldHideBillReport} from '@libs/BillUtils';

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

    describe('getSelfApprovalAccountID and isSelfApprovalAccount', () => {
        it('uses billSenderAccountID for a bill report instead of ownerAccountID', () => {
            // Given a bill whose receiver is different from the vendor who sent the linked invoice
            const bill: Report = {
                reportID: '10',
                type: CONST.REPORT.TYPE.BILL,
                ownerAccountID: 100,
                billSenderAccountID: 200,
            };

            // When the app resolves the account checked by preventSelfApproval
            // Then the vendor is checked, not the bill receiver
            expect(getSelfApprovalAccountID(bill)).toBe(200);
            expect(isSelfApprovalAccount(bill, 100)).toBe(false);
            expect(isSelfApprovalAccount(bill, 200)).toBe(true);
        });

        it.each([undefined, 0, CONST.DEFAULT_NUMBER_ID])('returns undefined and never blocks the receiver when billSenderAccountID is %s', (billSenderAccountID) => {
            // Given a bill without a valid billSenderAccountID
            const bill: Report = {
                reportID: '11',
                type: CONST.REPORT.TYPE.BILL,
                ownerAccountID: 100,
                billSenderAccountID,
            };

            // When the app resolves the account checked by preventSelfApproval
            // Then no account matches, so neither the receiver nor an unset account ID is blocked
            expect(getSelfApprovalAccountID(bill)).toBeUndefined();
            expect(isSelfApprovalAccount(bill, 100)).toBe(false);
            expect(isSelfApprovalAccount(bill, billSenderAccountID)).toBe(false);
        });

        it('uses ownerAccountID for a normal expense report', () => {
            // Given a normal expense report
            const expenseReport: Report = {
                reportID: '12',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: 100,
            };

            // When the app resolves the account checked by preventSelfApproval
            // Then the report owner is checked
            expect(getSelfApprovalAccountID(expenseReport)).toBe(100);
            expect(isSelfApprovalAccount(expenseReport, 100)).toBe(true);
            expect(isSelfApprovalAccount(expenseReport, 200)).toBe(false);
        });
    });
});
