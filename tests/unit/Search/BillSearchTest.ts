import {translate} from '@libs/Localize';
import {navigationRef} from '@libs/Navigation/Navigation';
import {isSearchQuerySavable} from '@libs/SearchDisplayUtils';
import {buildSearchQueryJSON, getSearchQueryError, isFilterSupported} from '@libs/SearchQueryUtils';
import {getSuggestedSearches} from '@libs/SearchSuggestionUtils';
import {getDisplayValue, getSections, isTransactionReportGroupListItemType} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import FILTER_KEYS from '@src/types/form/SearchAdvancedFiltersForm';
import type {Policy, Report, SearchResults, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const accountID = 123;
const email = 'payer@example.com';
const vendorAccountID = 456;
const vendorEmail = 'billing@vendor.com';
const policy: Policy = {
    id: 'billPolicy',
    name: 'Bills',
    type: CONST.POLICY.TYPE.CORPORATE,
    role: CONST.POLICY.ROLE.ADMIN,
    owner: email,
    ownerAccountID: accountID,
    approver: email,
    reimburser: email,
    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
    outputCurrency: CONST.CURRENCY.USD,
};

// The policy that received the bill owns it, and the vendor that sent it is the bill sender.
const bill: Report = {
    reportID: '100',
    type: CONST.REPORT.TYPE.BILL,
    policyID: policy.id,
    ownerAccountID: accountID,
    managerID: accountID,
    billSenderAccountID: vendorAccountID,
    total: -125,
    currency: CONST.CURRENCY.USD,
    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
    transactionCount: 1,
};

const translateEN = <TPath extends TranslationPaths>(key: TPath, ...parameters: TranslationParameters<TPath>) => translate(CONST.LOCALES.EN, key, ...parameters);

function buildBillSearchData(reports: Report[], extraPersonalDetails: SearchResults['data']['personalDetailsList'] = {}): SearchResults['data'] {
    const data = createMock<SearchResults['data']>({
        personalDetailsList: {
            [accountID]: {accountID, login: email, displayName: 'Receiver'},
            [vendorAccountID]: {accountID: vendorAccountID, login: vendorEmail, displayName: 'Vendor'},
            ...extraPersonalDetails,
        },
    });
    for (const report of reports) {
        data[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`] = report;
    }
    const transaction = createMock<Transaction>({transactionID: '300', reportID: bill.reportID, amount: 125, currency: CONST.CURRENCY.USD});
    data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = transaction;
    data[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`] = policy;
    return data;
}

function getBillRows(data: SearchResults['data'], isBillPayBetaEnabled = true) {
    const [sections] = getSections({
        type: CONST.SEARCH.DATA_TYPES.BILL,
        data,
        currentAccountID: accountID,
        currentUserEmail: email,
        queryJSON: buildSearchQueryJSON('type:bill'),
        translate: translateEN,
        formatPhoneNumber: (phone) => phone,
        convertToDisplayString: (amount) => String(amount),
        bankAccountList: {},
        approvalRulesByPolicyID: undefined,
        conciergeReportID: undefined,
        dateFnsLocale: undefined,
        reportAttributes: undefined,
        isBillPayBetaEnabled,
    });
    return sections.filter(isTransactionReportGroupListItemType);
}

describe('Bill Search', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS, snapshotMergeKeys: CONST.SNAPSHOT_MERGE_KEYS});
        await IntlStore.load(CONST.LOCALES.EN);

        // The row actions read the current route, and these tests render no navigation container.
        jest.spyOn(navigationRef, 'getCurrentRoute').mockReturnValue(undefined);
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID, email});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await waitForBatchedUpdates();
    });

    it.each([
        [CONST.REPORT.STATE_NUM.SUBMITTED, CONST.REPORT.STATUS_NUM.SUBMITTED, CONST.SEARCH.ACTION_TYPES.APPROVE],
        [CONST.REPORT.STATE_NUM.APPROVED, CONST.REPORT.STATUS_NUM.APPROVED, CONST.SEARCH.ACTION_TYPES.PAY],
    ] as const)('shows the bill row action for state %s and status %s', (stateNum, statusNum, expectedAction) => {
        // Given a bill that the current user approves and pays, because they are the policy approver and reimburser
        const data = buildBillSearchData([{...bill, stateNum, statusNum}]);

        // When a type:bill search builds its rows
        const rows = getBillRows(data);

        // Then the row offers Approve before approval and Pay after approval, like an expense report row
        expect(rows).toEqual([expect.objectContaining({reportID: bill.reportID, action: expectedAction})]);
    });

    it('formats the vendor and current approver from personal details and leaves out the linked invoice', () => {
        // Given an approved bill waiting on another approver, and the invoice that Auth links to it for the receiver
        const approverAccountID = 789;
        const approvedBill: Report = {...bill, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED, managerID: approverAccountID};
        const linkedInvoice: Report = {...approvedBill, reportID: '200', type: CONST.REPORT.TYPE.INVOICE, isHiddenForBillReceiver: true};
        const data = buildBillSearchData([approvedBill, linkedInvoice], {
            [approverAccountID]: {accountID: approverAccountID, login: 'approver@receiver.com', displayName: 'Approver'},
        });

        // When a type:bill search builds its rows
        const rows = getBillRows(data);

        // Then From and To use the vendor and approver display names from personal details, and the hidden invoice gets no row
        expect(rows).toHaveLength(1);
        expect(rows.at(0)).toMatchObject({reportID: bill.reportID, formattedFrom: 'Vendor', formattedTo: 'Approver', from: {accountID: vendorAccountID}});
    });

    it('falls back to the vendor email when personal details have no display name', () => {
        // Given a bill whose vendor and approver only have email addresses in personal details
        const approverAccountID = 789;
        const approvedBill: Report = {...bill, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED, managerID: approverAccountID};
        const data = buildBillSearchData([approvedBill], {
            [vendorAccountID]: {accountID: vendorAccountID, login: vendorEmail},
            [approverAccountID]: {accountID: approverAccountID, login: 'approver@receiver.com'},
        });

        // When a type:bill search builds its rows
        const rows = getBillRows(data);

        // Then From and To fall back to the login emails
        expect(rows).toHaveLength(1);
        expect(rows.at(0)).toMatchObject({reportID: bill.reportID, formattedFrom: vendorEmail, formattedTo: 'approver@receiver.com', from: {accountID: vendorAccountID}});
    });

    it('hides bill rows when the newDotBillPay beta is off', () => {
        // Given a bill report in search results for a user without the newDotBillPay beta
        const data = buildBillSearchData([bill]);

        // When a type:bill search builds its rows without the beta
        const rows = getBillRows(data, false);

        // Then no bill rows are built, because bills stay hidden from users without the beta
        expect(rows).toHaveLength(0);
    });

    it('treats type:bill as invalid and cannot be saved when the newDotBillPay beta is off', () => {
        // Given a parsed type:bill query
        const queryJSON = buildSearchQueryJSON('type:bill');
        expect(queryJSON).toBeDefined();

        // When validation and save checks run with and without the newDotBillPay beta
        // Then type:bill is rejected without the beta and accepted with it
        expect(queryJSON ? getSearchQueryError(queryJSON, undefined, false, false) : undefined).toBe('errorPage.wrongTypeSubtitle');
        expect(queryJSON ? getSearchQueryError(queryJSON, undefined, false, true) : undefined).toBeUndefined();
        expect(isSearchQuerySavable(queryJSON, undefined, undefined, false, false)).toBe(false);
        expect(isSearchQuerySavable(queryJSON, undefined, undefined, false, true)).toBe(true);
    });

    it('shows Bill as the applied Type filter', () => {
        // Given a search filtered to bills
        const form = {type: CONST.SEARCH.DATA_TYPES.BILL};

        // When the filter bar reads the Type value
        const displayValue = getDisplayValue(
            FILTER_KEYS.TYPE,
            form,
            CONST.SEARCH.DATA_TYPES.BILL,
            translateEN,
            (a, b) => a.localeCompare(b),
            (amount) => String(amount),
        );

        // Then it shows Bill, because bill is not a common.* type label like the other types
        expect(displayValue).toBe('Bill');
    });

    it.each([
        FILTER_KEYS.MERCHANT,
        FILTER_KEYS.CATEGORY,
        FILTER_KEYS.AMOUNT_EQUAL_TO,
        FILTER_KEYS.AMOUNT_DEBITED_EQUAL_TO,
        FILTER_KEYS.PAID_STATUS,
        FILTER_KEYS.ACTION,
        FILTER_KEYS.PAYER,
        FILTER_KEYS.TO,
    ])('supports the %s filter for bills exactly when invoices support it', (filter) => {
        // Given a filter that invoice searches support or not
        // When a bill search checks the same filter
        // Then it gets the same answer, because bills support the invoice filters
        expect(isFilterSupported(filter, CONST.SEARCH.DATA_TYPES.BILL)).toBe(isFilterSupported(filter, CONST.SEARCH.DATA_TYPES.INVOICE));
    });

    it.each([FILTER_KEYS.FOOTER_COUNT, FILTER_KEYS.FOOTER_TOTAL, FILTER_KEYS.FOOTER_CURRENCY])('keeps the %s footer setting for bills, unlike invoices', (filter) => {
        // Given a footer setting that invoice searches drop
        // When a bill search checks the setting
        // Then the bill search keeps it, because bill searches show totals in the footer
        expect(isFilterSupported(filter, CONST.SEARCH.DATA_TYPES.BILL)).toBe(true);
        expect(isFilterSupported(filter, CONST.SEARCH.DATA_TYPES.INVOICE)).toBe(false);
    });

    it('builds distinct bill searches with the approver filter on Needs approval and the payer filter on Ready to pay', () => {
        // Given the suggested searches of the current user
        const searches = getSuggestedSearches(accountID);

        // When the bill searches are parsed
        const bills = buildSearchQueryJSON(searches[CONST.SEARCH.SEARCH_KEYS.BILLS].searchQuery);
        const approval = buildSearchQueryJSON(searches[CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE].searchQuery);
        const payment = buildSearchQueryJSON(searches[CONST.SEARCH.SEARCH_KEYS.BILLS_PAY].searchQuery);

        // Then each one is a bill search with its own hash, so selecting one doesn't highlight another
        expect(bills?.type).toBe(CONST.SEARCH.DATA_TYPES.BILL);
        expect(approval?.type).toBe(CONST.SEARCH.DATA_TYPES.BILL);
        expect(payment?.type).toBe(CONST.SEARCH.DATA_TYPES.BILL);
        expect(searches[CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE].searchQuery).toContain(`to:${accountID}`);
        expect(searches[CONST.SEARCH.SEARCH_KEYS.BILLS_PAY].searchQuery).toContain(`payer:${accountID}`);
        expect(new Set([bills?.hash, approval?.hash, payment?.hash]).size).toBe(3);
    });

    it('accepts report syntax filters such as status, action, and footer-count on bill searches', () => {
        // Given a bill search query that uses report syntax filters supported by Auth
        const queryJSON = buildSearchQueryJSON('type:bill status:approved action:pay footer-count:expenses');
        if (!queryJSON) {
            throw new Error('Expected the bill search query to parse');
        }

        // When the client validates the query syntax
        const error = getSearchQueryError(queryJSON);

        // Then the query passes validation without reporting unsupported filters
        expect(error).toBeUndefined();
    });

    it('hides the Pay action after a queued payment sets isWaitingOnBankAccount when prior clearing sent false', async () => {
        // Given a cached bill Search snapshot where Search returned isWaitingOnBankAccount and a prior canceled payment cleared it with false
        const approvedBill: Report = {...bill, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED, isWaitingOnBankAccount: false};
        const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}999` as const;
        await Onyx.set(snapshotKey, {search: {type: CONST.SEARCH.DATA_TYPES.BILL}, data: buildBillSearchData([approvedBill])});
        await Onyx.update([{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${approvedBill.reportID}`, value: {isWaitingOnBankAccount: false}}]);

        // When PayMoneyRequest queues the payment because the vendor has no bank account and returns isWaitingOnBankAccount: true
        await Onyx.update([
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${approvedBill.reportID}`,
                value: {
                    isWaitingOnBankAccount: true,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                },
            },
        ]);
        await waitForBatchedUpdates();

        // Then the cached snapshot keeps the key and receives isWaitingOnBankAccount: true, so the bill row drops Pay for View
        const snapshot = await Onyx.get(snapshotKey);
        expect(snapshot?.data[`${ONYXKEYS.COLLECTION.REPORT}${approvedBill.reportID}`]?.isWaitingOnBankAccount).toBe(true);
        const rows = getBillRows(snapshot?.data ?? {});
        expect(rows).toEqual([expect.objectContaining({reportID: approvedBill.reportID, action: CONST.SEARCH.ACTION_TYPES.VIEW})]);
    });

    it('keeps the Pay action on an unpaid invoice whose invoice room has a business receiver policy the user administers', () => {
        // Given an unpaid received invoice whose invoice room has a business receiver policy and no invoiceReceiver on the invoice itself
        const invoiceRoomID = '400';
        const invoiceReportID = '401';
        const senderPolicyID = 'senderPolicy';
        const receiverPolicyID = 'receiverPolicy';
        const invoiceReport: Report = {
            reportID: invoiceReportID,
            chatReportID: invoiceRoomID,
            parentReportID: invoiceRoomID,
            type: CONST.REPORT.TYPE.INVOICE,
            policyID: senderPolicyID,
            ownerAccountID: vendorAccountID,
            managerID: accountID,
            total: -2500,
            currency: CONST.CURRENCY.USD,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            transactionCount: 1,
        };
        const invoiceRoom: Report = {
            reportID: invoiceRoomID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
            policyID: senderPolicyID,
            invoiceReceiver: {
                type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS,
                policyID: receiverPolicyID,
            },
        };
        const receiverPolicy: Policy = {
            ...policy,
            id: receiverPolicyID,
            role: CONST.POLICY.ROLE.ADMIN,
        };
        const data = buildBillSearchData([invoiceReport, invoiceRoom]);
        data[`${ONYXKEYS.COLLECTION.POLICY}${receiverPolicyID}`] = receiverPolicy;

        // When a type:bill search builds its rows
        const rows = getBillRows(data);

        // Then the invoice resolves its receiver policy from the invoice room and keeps Pay
        expect(rows).toEqual([expect.objectContaining({reportID: invoiceReportID, action: CONST.SEARCH.ACTION_TYPES.PAY, canPay: true})]);
    });

    it('shows View instead of Pay on an unpaid business invoice when the user is not an admin of the receiver policy', () => {
        // Given an unpaid received invoice in a business invoice room where the current user is only a policy member
        const invoiceRoomID = '410';
        const invoiceReportID = '411';
        const senderPolicyID = 'senderPolicy';
        const receiverPolicyID = 'memberReceiverPolicy';
        const invoiceReport: Report = {
            reportID: invoiceReportID,
            chatReportID: invoiceRoomID,
            parentReportID: invoiceRoomID,
            type: CONST.REPORT.TYPE.INVOICE,
            policyID: senderPolicyID,
            ownerAccountID: vendorAccountID,
            managerID: accountID,
            total: -2500,
            currency: CONST.CURRENCY.USD,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            transactionCount: 1,
        };
        const invoiceRoom: Report = {
            reportID: invoiceRoomID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
            policyID: senderPolicyID,
            invoiceReceiver: {
                type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS,
                policyID: receiverPolicyID,
            },
        };
        const receiverPolicy: Policy = {
            ...policy,
            id: receiverPolicyID,
            role: CONST.POLICY.ROLE.USER,
        };
        const data = buildBillSearchData([invoiceReport, invoiceRoom]);
        data[`${ONYXKEYS.COLLECTION.POLICY}${receiverPolicyID}`] = receiverPolicy;

        // When a type:bill search builds its rows
        const rows = getBillRows(data);

        // Then the invoice hides Pay because only an admin of the receiver policy can pay it
        expect(rows).toEqual([expect.objectContaining({reportID: invoiceReportID, action: CONST.SEARCH.ACTION_TYPES.VIEW, canPay: false})]);
    });
});
