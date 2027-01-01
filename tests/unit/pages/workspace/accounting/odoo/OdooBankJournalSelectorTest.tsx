import {act, render} from '@testing-library/react-native';

import OdooBankJournalSelector from '@pages/workspace/accounting/odoo/advanced/OdooBankJournalSelector';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {OdooJournal} from '@src/types/onyx/Policy';

import React from 'react';

import createRandomPolicy from '../../../../../utils/collections/policies';

type CapturedRow = {value: string; text: string; isSelected: boolean; keyForList?: string};

// Capture the rows and the select handler so the tests can check the picker without rendering the list
let mockListedJournals: CapturedRow[] = [];
let mockSelectRow: ((item: CapturedRow) => void) | undefined;
let mockConfirm: (() => void) | undefined;

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({})}));
jest.mock('@hooks/useSelectionListSearch', () => (data: unknown[]) => ({filteredData: data, textInputOptions: {value: ''}}));
jest.mock('@libs/actions/connections/Odoo', () => ({clearOdooErrorField: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock(
    '@components/SelectionScreen',
    () =>
        ({data, onSelectRow, confirmButtonOptions}: {data: CapturedRow[]; onSelectRow: (item: CapturedRow) => void; confirmButtonOptions?: {onConfirm?: () => void}}) => {
            mockListedJournals = data.map(({value, text, isSelected}) => ({value, text, isSelected}));
            mockSelectRow = onSelectRow;
            mockConfirm = confirmButtonOptions?.onConfirm;
            return null;
        },
);

const POLICY_ID = 'policy-1';

function createJournal(id: string, name: string, type: string, currency: string = CONST.CURRENCY.USD): OdooJournal {
    return {id, name, code: id, type, currency};
}

function renderSelector(journals: OdooJournal[], onSelectJournal = jest.fn(), billPaymentJournalID?: string, currency?: string, companyCurrency: string = CONST.CURRENCY.USD) {
    const policy: Policy = {
        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
        id: POLICY_ID,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The picker only reads the journals and the selected journal, so the rest of the connection config is left out.
        connections: {
            [CONST.POLICY.CONNECTIONS.NAME.ODOO]: {
                config: {subsidiaryID: '1', sync: {billPaymentJournalID}},
                data: {journals, subsidiaries: [{id: '1', name: 'Company', currency: companyCurrency}]},
            },
        } as Policy['connections'],
    };
    render(
        <OdooBankJournalSelector
            policy={policy}
            settingName={CONST.ODOO_CONFIG.BILL_PAYMENT_JOURNAL_ID}
            displayName="OdooBillPaymentJournalPage"
            title="workspace.odoo.billPaymentJournal.label"
            description="workspace.odoo.billPaymentJournal.description"
            shouldBeBlocked={false}
            currency={currency}
            onSelectJournal={onSelectJournal}
        />,
    );
    return onSelectJournal;
}

describe('OdooBankJournalSelector', () => {
    beforeEach(() => {
        mockListedJournals = [];
        mockSelectRow = undefined;
    });

    it('lists only bank journals and marks the saved one', () => {
        // Given an Odoo company with bank, cash, purchase and miscellaneous journals, and a bank journal already saved
        renderSelector(
            [
                createJournal('1', 'Bank', CONST.ODOO_JOURNAL_TYPE.BANK),
                createJournal('2', 'Cash', 'cash'),
                createJournal('3', 'Vendor Bills', 'purchase'),
                createJournal('4', 'Miscellaneous Operations', 'general'),
            ],
            jest.fn(),
            '1',
        );

        // When the admin opens the journal picker
        // Then only the bank journal is offered, since payments and settlements post to a bank journal's outstanding payments account
        expect(mockListedJournals).toEqual([{value: '1', text: 'Bank', isSelected: true}]);
    });

    it('lists only journals in the given currency for a settlement picker', () => {
        // Given an Odoo company with a USD bank journal and a EUR bank journal
        const journals = [createJournal('1', 'USD Bank', CONST.ODOO_JOURNAL_TYPE.BANK), createJournal('2', 'EUR Bank', CONST.ODOO_JOURNAL_TYPE.BANK, CONST.CURRENCY.EUR)];

        // When a settlement picker that only takes USD journals is opened
        renderSelector(journals, jest.fn(), undefined, CONST.CURRENCY.USD);

        // Then only the USD journal is offered, because settlements are paid in USD
        expect(mockListedJournals).toEqual([{value: '1', text: 'USD Bank', isSelected: false}]);
    });

    it('treats a journal without a currency as being in the selected company currency', () => {
        // Given a bank journal sent without a currency, which Odoo does for journals in the company currency
        const journals: OdooJournal[] = [{id: '1', name: 'Company Bank', code: '1', type: CONST.ODOO_JOURNAL_TYPE.BANK}];

        // When a USD settlement picker is opened for a USD company, and then for a EUR company
        renderSelector(journals, jest.fn(), undefined, CONST.CURRENCY.USD);
        const listedForUSDCompany = mockListedJournals;
        renderSelector(journals, jest.fn(), undefined, CONST.CURRENCY.USD, CONST.CURRENCY.EUR);

        // Then the journal is offered only for the USD company, because its currency comes from the company
        expect(listedForUSDCompany).toEqual([{value: '1', text: 'Company Bank', isSelected: false}]);
        expect(mockListedJournals).toEqual([]);
    });

    it('lists bank journals in every currency when no currency is given', () => {
        // Given an Odoo company with a USD bank journal and a EUR bank journal
        const journals = [createJournal('1', 'USD Bank', CONST.ODOO_JOURNAL_TYPE.BANK), createJournal('2', 'EUR Bank', CONST.ODOO_JOURNAL_TYPE.BANK, CONST.CURRENCY.EUR)];

        // When the bill payment picker, which passes no currency, is opened
        renderSelector(journals);

        // Then both journals are offered, because bill payments can be made from a journal in any currency
        expect(mockListedJournals).toEqual([
            {value: '1', text: 'USD Bank', isSelected: false},
            {value: '2', text: 'EUR Bank', isSelected: false},
        ]);
    });

    it('saves a newly picked journal with the old one so a failure can restore it', () => {
        // Given a picker with a saved bank journal and another bank journal
        const onSelectJournal = renderSelector([createJournal('1', 'Bank', CONST.ODOO_JOURNAL_TYPE.BANK), createJournal('2', 'Second Bank', CONST.ODOO_JOURNAL_TYPE.BANK)], jest.fn(), '1');

        // When the admin picks the other journal
        act(() => mockSelectRow?.({value: '2', keyForList: '2', text: 'Second Bank', isSelected: false}));
        expect(onSelectJournal).not.toHaveBeenCalled();
        act(() => mockConfirm?.());

        // Then the new journal is saved, and the old one is passed along for the failure data
        expect(onSelectJournal).toHaveBeenCalledWith(POLICY_ID, '2', '1');
    });
});
