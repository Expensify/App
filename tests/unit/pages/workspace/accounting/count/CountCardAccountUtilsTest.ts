import {getCountCardProgramAccount, getCountCompanyCardAccount, isCountCardExportAccount} from '@pages/workspace/accounting/count/export/CountCardAccountUtils';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {CountAccount} from '@src/types/onyx/Policy';

import createMock from '../../../../../utils/createMock';

const FEED = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
const OTHER_FEED = CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD;
const CARD_ACCOUNT: CountAccount = {id: 'card-1', name: 'Company Visa', type: 'Liabilities', subType: 'Credit Cards', isActive: true, isPhysicalAccount: true};
const BANK_ACCOUNT: CountAccount = {id: 'bank-1', name: 'Operating Checking', type: 'Assets', subType: 'Cash & Bank', isActive: true, isPhysicalAccount: true};
const CLOSED_ACCOUNT: CountAccount = {id: 'closed-1', name: 'Closed Card', type: 'Liabilities', subType: 'Credit Cards', isActive: false, isPhysicalAccount: true};
const PAYABLE_ACCOUNT: CountAccount = {id: 'payable-1', name: 'Accounts Payable', type: 'Liabilities', subType: 'Accounts Payable', isActive: true, isPhysicalAccount: false};

function buildPolicy(creditCardAccountID: string | undefined, cardProgramAccounts?: Record<string, string>) {
    return createMock<Policy>({id: '1', connections: {count: {config: {export: {creditCardAccountID, cardProgramAccounts}}, data: {accounts: [CARD_ACCOUNT, BANK_ACCOUNT]}}}});
}

describe('CountCardAccountUtils', () => {
    it('offers only active bank and card accounts for company card expenses', () => {
        // Given an active card account, an inactive one, and a ledger-only account
        // When the card export pickers check which accounts they can offer
        const offeredAccounts = [CARD_ACCOUNT, CLOSED_ACCOUNT, PAYABLE_ACCOUNT].filter(isCountCardExportAccount);

        // Then only the active card account is offered, so card expenses never land in a closed or ledger-only account
        expect(offeredAccounts).toEqual([CARD_ACCOUNT]);
    });

    it('finds no company card account until the admin saves one', () => {
        // Given a workspace with no company card account saved, and one whose saved account was removed from COUNT
        // When the export settings read the company card account
        // Then neither has one, because COUNT doesn't pick an account on its own, so the row stays blank until the admin picks one
        expect(getCountCompanyCardAccount(buildPolicy(undefined))).toBeUndefined();
        expect(getCountCompanyCardAccount(buildPolicy('removed'))).toBeUndefined();
    });

    it("returns the feed's own account when the admin picked one", () => {
        // Given a card feed that exports to its own COUNT account
        const policy = buildPolicy(CARD_ACCOUNT.id, {[FEED]: BANK_ACCOUNT.id});

        // When the export settings read the feed's account
        const account = getCountCardProgramAccount(policy, FEED);

        // Then it's the feed's own account
        expect(account).toBe(BANK_ACCOUNT);
    });

    it('falls back to the company card account for a feed without its own account', () => {
        // Given a workspace where only another feed has its own account
        const policy = buildPolicy(CARD_ACCOUNT.id, {[OTHER_FEED]: BANK_ACCOUNT.id});

        // When the export settings read the account of a feed without its own one
        const account = getCountCardProgramAccount(policy, FEED);

        // Then it's the company card account, which is where the feed's expenses go
        expect(account).toBe(CARD_ACCOUNT);
    });

    it("falls back to the company card account when the feed's account was cleared", () => {
        // Given a feed whose own account was cleared, which leaves an empty value until the backend removes the entry
        const policy = buildPolicy(CARD_ACCOUNT.id, {[FEED]: ''});

        // When the export settings read the feed's account
        const account = getCountCardProgramAccount(policy, FEED);

        // Then the feed follows the company card account again
        expect(account).toBe(CARD_ACCOUNT);
    });
});
