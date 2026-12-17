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

const OPERATING_BANK: CountAccount = {id: 'bank', name: 'Operating Bank', type: 'Assets', subType: 'Cash & Bank', isActive: true, isPostable: true};
const CLOSED_BANK: CountAccount = {id: 'closed-bank', name: 'Closed Bank', type: 'Assets', subType: 'Cash & Bank', isActive: false, isPostable: true};
const HIDDEN_BANK: CountAccount = {id: 'hidden-bank', name: 'Hidden Bank', type: 'Assets', subType: 'Cash & Bank', isActive: true, isHidden: true, isPostable: true};
const SUMMARY_BANK: CountAccount = {id: 'summary-bank', name: 'All Bank Accounts', type: 'Assets', subType: 'Cash & Bank', isActive: true, isPostable: false};
const RECEIVABLE: CountAccount = {id: 'receivable', name: 'Accounts Receivable', type: 'Assets', subType: 'Accounts Receivable', isActive: true, isPostable: true};
const PAYABLE: CountAccount = {id: 'payable', name: 'Accounts Payable', type: 'Liabilities', subType: 'Accounts Payable', isActive: true, isPostable: true};
// COUNT's names for credit card and current liability subtypes aren't known yet, so these stand in for them
const COMPANY_CARD: CountAccount = {id: 'card', name: 'Company Card', type: 'Liabilities', subType: 'Credit Card', isActive: true, isPostable: true};
const ACCRUED_TRAVEL: CountAccount = {id: 'accrued-travel', name: 'Accrued Travel', type: 'Liabilities', subType: 'Current Liabilities', isActive: true, isPostable: true};
const HIDDEN_CARD: CountAccount = {id: 'hidden-card', name: 'Hidden Card', type: 'Liabilities', subType: 'Credit Card', isActive: true, isHidden: true, isPostable: true};
const CLOSED_CARD: CountAccount = {id: 'closed-card', name: 'Closed Card', type: 'Liabilities', subType: 'Credit Card', isActive: false, isPostable: true};

const ACCOUNTS = [OPERATING_BANK, CLOSED_BANK, HIDDEN_BANK, SUMMARY_BANK, RECEIVABLE, PAYABLE, COMPANY_CARD, ACCRUED_TRAVEL, HIDDEN_CARD, CLOSED_CARD];

function buildPolicy(workspaceCurrency?: string) {
    const workspace = workspaceCurrency ? {id: 'count-workspace', name: 'COUNT workspace', currency: workspaceCurrency, country: 'US'} : undefined;
    return createMock<Policy>({connections: {count: {data: {workspace, accounts: ACCOUNTS}}}});
}

describe('CountAdvancedAccountUtils', () => {
    it('lists only the active, visible, postable bank accounts for bill payments', () => {
        // Given a COUNT chart of accounts with one usable bank account, bank accounts that are inactive, hidden or can't be
        // posted to, and accounts of other kinds
        // When the bill payment picker reads its accounts
        const bankAccounts = getCountBankAccounts(buildPolicy(CONST.CURRENCY.USD));

        // Then only the usable bank account is offered, because a payment has to be posted to a bank account the admin can see
        expect(bankAccounts).toEqual([OPERATING_BANK]);
    });

    it('lists the same bank accounts for settlements when the COUNT workspace runs in USD', () => {
        // Given a COUNT workspace that runs in USD
        // When the Expensify Card and Travel Billing settlement pickers read their accounts
        const settlementAccounts = getCountSettlementBankAccounts(buildPolicy(CONST.CURRENCY.USD));

        // Then they offer the usable bank account, since its money is in USD like the settlements
        expect(settlementAccounts).toEqual([OPERATING_BANK]);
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

    it('lists the usable liability accounts except Accounts Payable for the Travel Billing payable account', () => {
        // Given the same chart of accounts, which also has Accounts Payable and credit card and current liability accounts
        // When the Travel Billing payable account picker reads its accounts
        const payableAccounts = getCountTravelBillingPayableAccounts(buildPolicy(CONST.CURRENCY.USD));

        // Then the active, visible credit card and current liability accounts are offered, because travel charges are owed to
        // them, while Accounts Payable is left out like Campfire leaves it out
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
