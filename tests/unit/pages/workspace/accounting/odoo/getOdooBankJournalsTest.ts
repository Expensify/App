import getOdooBankJournals from '@pages/workspace/accounting/odoo/advanced/getOdooBankJournals';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {OdooJournal} from '@src/types/onyx/Policy';

import createRandomPolicy from '../../../../../utils/collections/policies';

function createJournal(id: string, name: string, type: string, currency: string = CONST.CURRENCY.USD): OdooJournal {
    return {id, name, code: id, type, currency};
}

function createPolicy(journals: OdooJournal[], companyCurrency: string = CONST.CURRENCY.USD): Policy {
    return {
        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The helper only reads the journals and the company currency, so the rest of the connection is left out.
        connections: {
            [CONST.POLICY.CONNECTIONS.NAME.ODOO]: {
                config: {subsidiaryID: '1'},
                data: {journals, subsidiaries: [{id: '1', name: 'Company', currency: companyCurrency}]},
            },
        } as Policy['connections'],
    };
}

describe('getOdooBankJournals', () => {
    it('returns only bank journals', () => {
        // Given an Odoo company with bank, cash, purchase and miscellaneous journals
        const policy = createPolicy([
            createJournal('1', 'Bank', CONST.ODOO_JOURNAL_TYPE.BANK),
            createJournal('2', 'Cash', 'cash'),
            createJournal('3', 'Vendor Bills', 'purchase'),
            createJournal('4', 'Miscellaneous Operations', 'general'),
        ]);

        // When the journals for a payment or settlement picker are read
        const journals = getOdooBankJournals(policy);

        // Then only the bank journal is offered, since payments and settlements post to a bank journal's outstanding payments account
        expect(journals.map((journal) => journal.id)).toEqual(['1']);
    });

    it('returns only journals in the given currency', () => {
        // Given an Odoo company with a USD bank journal and a EUR bank journal
        const policy = createPolicy([createJournal('1', 'USD Bank', CONST.ODOO_JOURNAL_TYPE.BANK), createJournal('2', 'EUR Bank', CONST.ODOO_JOURNAL_TYPE.BANK, CONST.CURRENCY.EUR)]);

        // When the journals for a USD settlement picker are read
        const journals = getOdooBankJournals(policy, CONST.CURRENCY.USD);

        // Then only the USD journal is offered, because settlements are paid in USD
        expect(journals.map((journal) => journal.id)).toEqual(['1']);
    });

    it('treats a journal without a currency as being in the selected company currency', () => {
        // Given a bank journal sent without a currency, which Odoo does for journals in the company currency
        const journals: OdooJournal[] = [{id: '1', name: 'Company Bank', code: '1', type: CONST.ODOO_JOURNAL_TYPE.BANK}];

        // When the USD journals are read for a USD company, and then for a EUR company
        const listedForUSDCompany = getOdooBankJournals(createPolicy(journals), CONST.CURRENCY.USD);
        const listedForEURCompany = getOdooBankJournals(createPolicy(journals, CONST.CURRENCY.EUR), CONST.CURRENCY.USD);

        // Then the journal is offered only for the USD company, because its currency comes from the company
        expect(listedForUSDCompany.map((journal) => journal.id)).toEqual(['1']);
        expect(listedForEURCompany).toEqual([]);
    });

    it('returns bank journals in every currency when no currency is given', () => {
        // Given an Odoo company with a USD bank journal and a EUR bank journal
        const policy = createPolicy([createJournal('1', 'USD Bank', CONST.ODOO_JOURNAL_TYPE.BANK), createJournal('2', 'EUR Bank', CONST.ODOO_JOURNAL_TYPE.BANK, CONST.CURRENCY.EUR)]);

        // When the journals for the bill payment picker, which passes no currency, are read
        const journals = getOdooBankJournals(policy);

        // Then both journals are offered, because bill payments can be made from a journal in any currency
        expect(journals.map((journal) => journal.id)).toEqual(['1', '2']);
    });
});
