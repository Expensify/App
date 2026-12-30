import {getBillReceiverEmail, isBillReimbursementPending, isBillReport, shouldHideBillReport, shouldHideBillSearch} from '@libs/BillUtils';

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
});
