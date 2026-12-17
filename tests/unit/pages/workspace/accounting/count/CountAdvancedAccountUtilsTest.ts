import {getCountAccount, getCountBankAccounts, getCountTravelBillingPayableAccounts} from '@pages/workspace/accounting/count/advanced/CountAdvancedAccountUtils';

import type {Policy} from '@src/types/onyx';
import type {CountAccount} from '@src/types/onyx/Policy';

import createMock from '../../../../../utils/createMock';

const OPERATING_BANK: CountAccount = {id: 'bank', name: 'Operating Bank', type: 'Assets', subType: 'Cash & Bank', isActive: true};
const CLOSED_BANK: CountAccount = {id: 'closed-bank', name: 'Closed Bank', type: 'Assets', subType: 'Cash & Bank', isActive: false};
const RECEIVABLE: CountAccount = {id: 'receivable', name: 'Accounts Receivable', type: 'Assets', subType: 'Accounts Receivable', isActive: true};
const PAYABLE: CountAccount = {id: 'payable', name: 'Accounts Payable', type: 'Liabilities', subType: 'Accounts Payable', isActive: true};
const CLOSED_CARD: CountAccount = {id: 'closed-card', name: 'Closed Card', type: 'Liabilities', subType: 'Credit Card', isActive: false};

const policy = createMock<Policy>({connections: {count: {data: {accounts: [OPERATING_BANK, CLOSED_BANK, RECEIVABLE, PAYABLE, CLOSED_CARD]}}}});

describe('CountAdvancedAccountUtils', () => {
    it('lists only the active cash and bank accounts for bill payments and settlements', () => {
        // Given a COUNT chart of accounts with an active bank account, an inactive one and accounts of other kinds
        // When the bill payment and settlement pickers read their accounts
        const bankAccounts = getCountBankAccounts(policy);

        // Then only the active bank account is offered, because payments come out of a bank account
        expect(bankAccounts).toEqual([OPERATING_BANK]);
    });

    it('lists only the active liability accounts for the Travel Billing payable account', () => {
        // Given the same chart of accounts
        // When the Travel Billing payable account picker reads its accounts
        const payableAccounts = getCountTravelBillingPayableAccounts(policy);

        // Then only the active liability is offered, because travel charges are owed to it
        expect(payableAccounts).toEqual([PAYABLE]);
    });

    it('finds the saved account, and nothing when none is saved or it was removed from COUNT', () => {
        // Given a saved account, no saved account, and a saved account that's no longer in COUNT
        // When the Advanced page reads them
        // Then only the one that exists is shown, and the others leave the row blank so the admin picks one
        expect(getCountAccount(policy, OPERATING_BANK.id)).toEqual(OPERATING_BANK);
        expect(getCountAccount(policy, undefined)).toBeUndefined();
        expect(getCountAccount(policy, 'removed')).toBeUndefined();
    });
});
