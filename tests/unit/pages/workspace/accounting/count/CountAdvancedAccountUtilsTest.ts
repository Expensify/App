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

// COUNT's docs give the bank subtype three names, so a bank account can come with any of them. An account without a currency
// holds the COUNT workspace's currency
const OPERATING_BANK: CountAccount = {id: 'bank', name: 'Operating Bank', type: 'Assets', subType: 'Cash & Bank', isActive: true, isPostable: true};
const SAVINGS_BANK: CountAccount = {id: 'savings', name: 'Savings', type: 'Assets', subType: 'Bank', isActive: true, isPostable: true, currency: 'USD'};
const RESERVE_BANK: CountAccount = {id: 'reserve', name: 'Reserve', type: 'Assets', subType: 'Cash and Bank', isActive: true, isPostable: true};
const EURO_BANK: CountAccount = {id: 'euro-bank', name: 'Euro Bank', type: 'Assets', subType: 'Cash & Bank', isActive: true, isPostable: true, currency: 'EUR'};
const CLOSED_BANK: CountAccount = {id: 'closed-bank', name: 'Closed Bank', type: 'Assets', subType: 'Cash & Bank', isActive: false, isPostable: true};
const HIDDEN_BANK: CountAccount = {id: 'hidden-bank', name: 'Hidden Bank', type: 'Assets', subType: 'Cash & Bank', isActive: true, isHidden: true, isPostable: true};
const SUMMARY_BANK: CountAccount = {id: 'summary-bank', name: 'All Bank Accounts', type: 'Assets', subType: 'Cash & Bank', isActive: true, isPostable: false};
const RECEIVABLE: CountAccount = {id: 'receivable', name: 'Accounts Receivable', type: 'Assets', subType: 'Accounts Receivable', isActive: true, isPostable: true};
const COMPANY_CARD: CountAccount = {id: 'card', name: 'Company Card', type: 'Liabilities', subType: 'Credit Cards', isActive: true, isPostable: true};
const ACCRUED_TRAVEL: CountAccount = {id: 'accrued-travel', name: 'Accrued Travel', type: 'Liabilities', subType: 'Current Liabilities', isActive: true, isPostable: true, currency: 'USD'};
const EURO_CARD: CountAccount = {id: 'euro-card', name: 'Euro Card', type: 'Liabilities', subType: 'Credit Cards', isActive: true, isPostable: true, currency: 'EUR'};
const HIDDEN_CARD: CountAccount = {id: 'hidden-card', name: 'Hidden Card', type: 'Liabilities', subType: 'Credit Cards', isActive: true, isHidden: true, isPostable: true};
const CLOSED_CARD: CountAccount = {id: 'closed-card', name: 'Closed Card', type: 'Liabilities', subType: 'Credit Cards', isActive: false, isPostable: true};
const PAYABLE: CountAccount = {id: 'payable', name: 'Accounts Payable', type: 'Liabilities', subType: 'Accounts Payable', isActive: true, isPostable: true};
const LINE_OF_CREDIT: CountAccount = {id: 'line-of-credit', name: 'Line of Credit', type: 'Liabilities', subType: 'Loans and Lines of Credit', isActive: true, isPostable: true};
const LONG_TERM_LOAN: CountAccount = {id: 'long-term-loan', name: 'Long-Term Loan', type: 'Liabilities', subType: 'Non-Current Liabilities', isActive: true, isPostable: true};

const ACCOUNTS = [
    OPERATING_BANK,
    SAVINGS_BANK,
    RESERVE_BANK,
    EURO_BANK,
    CLOSED_BANK,
    HIDDEN_BANK,
    SUMMARY_BANK,
    RECEIVABLE,
    COMPANY_CARD,
    ACCRUED_TRAVEL,
    EURO_CARD,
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
        // Given a COUNT chart of accounts with usable bank accounts under each bank subtype name, one of them in EUR, bank
        // accounts that are inactive, hidden or can't be posted to, and accounts of other kinds
        // When the bill payment picker reads its accounts
        const bankAccounts = getCountBankAccounts(buildPolicy(CONST.CURRENCY.USD));

        // Then every usable bank account is offered whichever name COUNT used, because the name depends on the COUNT
        // workspace's country and a missing name would leave the picker empty. The EUR one stays, since bill payments, like
        // Campfire's, aren't limited to USD
        expect(bankAccounts).toEqual([OPERATING_BANK, SAVINGS_BANK, RESERVE_BANK, EURO_BANK]);
    });

    it('lists only the USD bank accounts for settlements in a USD COUNT workspace', () => {
        // Given a COUNT workspace that runs in USD and also has a EUR bank account
        // When the Expensify Card and Travel Billing settlement pickers read their accounts
        const settlementAccounts = getCountSettlementBankAccounts(buildPolicy(CONST.CURRENCY.USD));

        // Then the EUR account is left out, because settlements are paid in USD and the settlement sync rejects any other
        // currency. Accounts without a currency of their own hold the workspace's USD
        expect(settlementAccounts).toEqual([OPERATING_BANK, SAVINGS_BANK, RESERVE_BANK]);
    });

    it('lists no settlement accounts when the COUNT workspace runs in another currency, or before it syncs, even one set to USD', () => {
        // Given a COUNT workspace that runs in GBP, and one whose workspace details haven't synced yet, both with a bank
        // account set to USD
        // When the settlement pickers read their accounts
        const gbpSettlementAccounts = getCountSettlementBankAccounts(buildPolicy(CONST.CURRENCY.GBP));
        const unsyncedSettlementAccounts = getCountSettlementBankAccounts(buildPolicy());

        // Then neither offers any, because the settlement sync rejects a COUNT workspace that isn't in USD whatever the
        // account's currency, so a saved account would only make the COUNT sync fail
        expect(gbpSettlementAccounts).toEqual([]);
        expect(unsyncedSettlementAccounts).toEqual([]);
    });

    it('lists only the usable USD credit card and current liability accounts for the Travel Billing payable account', () => {
        // Given the same chart of accounts, whose liabilities also include a EUR card, Accounts Payable, a line of credit and
        // a long-term loan
        // When the Travel Billing payable account picker reads its accounts, in a USD and in a GBP COUNT workspace
        const payableAccounts = getCountTravelBillingPayableAccounts(buildPolicy(CONST.CURRENCY.USD));
        const gbpPayableAccounts = getCountTravelBillingPayableAccounts(buildPolicy(CONST.CURRENCY.GBP));

        // Then only the active, visible USD credit card and current liability accounts are offered, the same subtypes Campfire,
        // Zoho Books and Digits list, so travel charges aren't booked to a vendor, loan, long-term or non-USD account. The GBP
        // workspace offers none, not even its USD account, because Travel Billing also needs the COUNT workspace in USD
        expect(payableAccounts).toEqual([COMPANY_CARD, ACCRUED_TRAVEL]);
        expect(gbpPayableAccounts).toEqual([]);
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
