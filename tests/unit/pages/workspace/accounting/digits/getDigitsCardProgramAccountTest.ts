import getDigitsCardProgramAccount from '@pages/workspace/accounting/digits/export/getDigitsCardProgramAccount';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {DigitsAccount} from '@src/types/onyx/Policy';

import createMock from '../../../../../utils/createMock';

const FEED = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
const OTHER_FEED = CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD;
const CARD_ACCOUNT: DigitsAccount = {id: 'card-1', name: 'Company Visa', type: 'Liability', subtype: CONST.DIGITS_ACCOUNT_SUBTYPE.CREDIT_CARDS, isActive: true};
const BANK_ACCOUNT: DigitsAccount = {id: 'bank-1', name: 'Operating Checking', type: 'Asset', subtype: CONST.DIGITS_ACCOUNT_SUBTYPE.BANK_ACCOUNTS, isActive: false};

function buildPolicy(cardProgramAccounts?: Record<string, string>) {
    return createMock<Policy>({id: '1', connections: {digits: {config: {export: {cardProgramAccounts}}, data: {accounts: [CARD_ACCOUNT, BANK_ACCOUNT]}}}});
}

describe('getDigitsCardProgramAccount', () => {
    it("returns the feed's own account when the admin picked one", () => {
        // Given a card feed that exports to its own Digits account
        const policy = buildPolicy({[FEED]: BANK_ACCOUNT.id});

        // When the export settings read the feed's account
        const account = getDigitsCardProgramAccount(policy, FEED);

        // Then it's the feed's own account, even though it's inactive, because the admin chose it
        expect(account).toBe(BANK_ACCOUNT);
    });

    it('falls back to the company card account for a feed without its own account', () => {
        // Given a workspace where only another feed has its own account, and no company card account is saved
        const policy = buildPolicy({[OTHER_FEED]: BANK_ACCOUNT.id});

        // When the export settings read the account of a feed without its own one
        const account = getDigitsCardProgramAccount(policy, FEED);

        // Then it's the account the exporter falls back to, the first active credit card account
        expect(account).toBe(CARD_ACCOUNT);
    });

    it("falls back to the company card account when the feed's account was cleared", () => {
        // Given a feed whose own account was cleared, which leaves an empty value until the backend removes the entry
        const policy = buildPolicy({[FEED]: ''});

        // When the export settings read the feed's account
        const account = getDigitsCardProgramAccount(policy, FEED);

        // Then the feed follows the company card account again
        expect(account).toBe(CARD_ACCOUNT);
    });
});
