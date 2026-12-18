import {
    getCountAccount,
    getCountBankAccounts,
    getCountSettlementBankAccounts,
    getCountTravelBillingPayableAccounts,
} from '@pages/workspace/accounting/count/advanced/CountAdvancedAccountUtils';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {CountAccount} from '@src/types/onyx/Policy';

import createMock from '../../../../../utils/createMock';

// COUNT's docs give the bank subtype three names, so a bank account can come with any of them
const OPERATING_BANK: CountAccount = {id: 'bank', name: 'Operating Bank', type: 'Assets', subType: 'Cash & Bank', isActive: true, isPostable: true};
const SAVINGS_BANK: CountAccount = {id: 'savings', name: 'Savings', type: 'Assets', subType: 'Bank', isActive: true, isPostable: true};
const RESERVE_BANK: CountAccount = {id: 'reserve', name: 'Reserve', type: 'Assets', subType: 'Cash and Bank', isActive: true, isPostable: true};
const CLOSED_BANK: CountAccount = {id: 'closed-bank', name: 'Closed Bank', type: 'Assets', subType: 'Cash & Bank', isActive: false, isPostable: true};
const HIDDEN_BANK: CountAccount = {id: 'hidden-bank', name: 'Hidden Bank', type: 'Assets', subType: 'Cash & Bank', isActive: true, isHidden: true, isPostable: true};
const SUMMARY_BANK: CountAccount = {id: 'summary-bank', name: 'All Bank Accounts', type: 'Assets', subType: 'Cash & Bank', isActive: true, isPostable: false};
const RECEIVABLE: CountAccount = {id: 'receivable', name: 'Accounts Receivable', type: 'Assets', subType: 'Accounts Receivable', isActive: true, isPostable: true};
const COMPANY_CARD: CountAccount = {id: 'card', name: 'Company Card', type: 'Liabilities', subType: 'Credit Cards', isActive: true, isPostable: true};
const ACCRUED_TRAVEL: CountAccount = {id: 'accrued-travel', name: 'Accrued Travel', type: 'Liabilities', subType: 'Current Liabilities', isActive: true, isPostable: true};
const HIDDEN_CARD: CountAccount = {id: 'hidden-card', name: 'Hidden Card', type: 'Liabilities', subType: 'Credit Cards', isActive: true, isHidden: true, isPostable: true};
const CLOSED_CARD: CountAccount = {id: 'closed-card', name: 'Closed Card', type: 'Liabilities', subType: 'Credit Cards', isActive: false, isPostable: true};
const PAYABLE: CountAccount = {id: 'payable', name: 'Accounts Payable', type: 'Liabilities', subType: 'Accounts Payable', isActive: true, isPostable: true};
const LINE_OF_CREDIT: CountAccount = {id: 'line-of-credit', name: 'Line of Credit', type: 'Liabilities', subType: 'Loans and Lines of Credit', isActive: true, isPostable: true};
const LONG_TERM_LOAN: CountAccount = {id: 'long-term-loan', name: 'Long-Term Loan', type: 'Liabilities', subType: 'Non-Current Liabilities', isActive: true, isPostable: true};

const ACCOUNTS = [
    OPERATING_BANK,
    SAVINGS_BANK,
    RESERVE_BANK,
    CLOSED_BANK,
    HIDDEN_BANK,
    SUMMARY_BANK,
    RECEIVABLE,
    COMPANY_CARD,
    ACCRUED_TRAVEL,
    HIDDEN_CARD,
    CLOSED_CARD,
    PAYABLE,
    LINE_OF_CREDIT,
    LONG_TERM_LOAN,
];

function buildPolicy(workspaceCurrency?: string) {
    const workspace = workspaceCurrency ? {id: 'count-workspace', name: 'COUNT workspace', currency: workspaceCurrency, country: 'US'} : undefined;
    return createMock<Policy>({connections: {count: {data: {workspace, accounts: ACCOUNTS}}}});
}

describe('CountAdvancedAccountUtils', () => {
    it('lists the active, visible, postable bank accounts under every name COUNT gives the bank subtype', () => {
        // Given a COUNT chart of accounts with usable bank accounts under each bank subtype name, bank accounts that are
        // inactive, hidden or can't be posted to, and accounts of other kinds
        // When the bill payment picker reads its accounts
        const bankAccounts = getCountBankAccounts(buildPolicy(CONST.CURRENCY.USD));

        // Then every usable bank account is offered whichever name COUNT used, because the name depends on the COUNT
        // workspace's country and a missing name would leave the picker empty
        expect(bankAccounts).toEqual([OPERATING_BANK, SAVINGS_BANK, RESERVE_BANK]);
    });

    it('lists the same bank accounts for settlements when the COUNT workspace runs in USD', () => {
        // Given a COUNT workspace that runs in USD
        // When the Expensify Card and Travel Billing settlement pickers read their accounts
        const settlementAccounts = getCountSettlementBankAccounts(buildPolicy(CONST.CURRENCY.USD));

        // Then they offer the usable bank accounts, since their money is in USD like the settlements
        expect(settlementAccounts).toEqual([OPERATING_BANK, SAVINGS_BANK, RESERVE_BANK]);
    });

    it('lists no settlement accounts when the COUNT workspace runs in another currency, or before it syncs', () => {
        // Given a COUNT workspace that runs in GBP, and one whose workspace details haven't synced yet
        // When the settlement pickers read their accounts
        const gbpSettlementAccounts = getCountSettlementBankAccounts(buildPolicy(CONST.CURRENCY.GBP));
        const unsyncedSettlementAccounts = getCountSettlementBankAccounts(buildPolicy());

        // Then neither offers any, because settlements are paid in USD and COUNT accounts are all in the workspace's currency
        expect(gbpSettlementAccounts).toEqual([]);
        expect(unsyncedSettlementAccounts).toEqual([]);
    });

    it('lists only the usable credit card and current liability accounts for the Travel Billing payable account', () => {
        // Given the same chart of accounts, whose liabilities also include Accounts Payable, a line of credit and a long-term loan
        // When the Travel Billing payable account picker reads its accounts
        const payableAccounts = getCountTravelBillingPayableAccounts(buildPolicy(CONST.CURRENCY.USD));

        // Then only the active, visible credit card and current liability accounts are offered, the same subtypes Campfire,
        // Zoho Books and Digits list, so travel charges aren't booked to a vendor, loan or long-term account
        expect(payableAccounts).toEqual([COMPANY_CARD, ACCRUED_TRAVEL]);
    });

    it('finds the saved account, and nothing when none is saved or it was removed from COUNT', () => {
        // Given a saved account, no saved account, and a saved account that's no longer in COUNT
        const policy = buildPolicy(CONST.CURRENCY.USD);

        // When the Advanced page reads them
        // Then only the one that exists is shown, and the others leave the row blank so the admin picks one
        expect(getCountAccount(policy, OPERATING_BANK.id)).toEqual(OPERATING_BANK);
        expect(getCountAccount(policy, undefined)).toBeUndefined();
        expect(getCountAccount(policy, 'removed')).toBeUndefined();
    });
});
