import {render} from '@testing-library/react-native';

import OdooBankJournalSelector from '@pages/workspace/accounting/odoo/advanced/OdooBankJournalSelector';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {OdooJournal} from '@src/types/onyx/Policy';

import React from 'react';

import createRandomPolicy from '../../../../../utils/collections/policies';

type CapturedRow = {value: string; text: string; isSelected: boolean};

// Capture the rows and the select handler so the tests can check the picker without rendering the list
let mockListedJournals: CapturedRow[] = [];
let mockSelectRow: ((item: CapturedRow) => void) | undefined;

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({})}));
jest.mock('@hooks/useSelectionListSearch', () => (data: unknown[]) => ({filteredData: data, textInputOptions: {value: ''}}));
jest.mock('@libs/actions/connections/Odoo', () => ({clearOdooErrorField: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock('@components/SelectionScreen', () => ({data, onSelectRow}: {data: CapturedRow[]; onSelectRow: (item: CapturedRow) => void}) => {
    mockListedJournals = data.map(({value, text, isSelected}) => ({value, text, isSelected}));
    mockSelectRow = onSelectRow;
    return null;
});

const POLICY_ID = 'policy-1';

function createJournal(id: string, name: string, type: string): OdooJournal {
    return {id, name, code: id, type};
}

function renderSelector(journals: OdooJournal[], onSelectJournal = jest.fn(), billPaymentJournalID?: string) {
    const policy: Policy = {
        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
        id: POLICY_ID,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The picker only reads the journals and the selected journal, so the rest of the connection config is left out.
        connections: {[CONST.POLICY.CONNECTIONS.NAME.ODOO]: {config: {sync: {billPaymentJournalID}}, data: {journals}}} as Policy['connections'],
    };
    render(
        <OdooBankJournalSelector
            policy={policy}
            settingName={CONST.ODOO_CONFIG.BILL_PAYMENT_JOURNAL_ID}
            displayName="OdooBillPaymentJournalPage"
            title="workspace.odoo.billPaymentJournal.label"
            description="workspace.odoo.billPaymentJournal.description"
            shouldBeBlocked={false}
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

    it('saves a newly picked journal with the old one so a failure can restore it', () => {
        // Given a picker with a saved bank journal and another bank journal
        const onSelectJournal = renderSelector([createJournal('1', 'Bank', CONST.ODOO_JOURNAL_TYPE.BANK), createJournal('2', 'Second Bank', CONST.ODOO_JOURNAL_TYPE.BANK)], jest.fn(), '1');

        // When the admin picks the other journal
        mockSelectRow?.({value: '2', text: 'Second Bank', isSelected: false});

        // Then the new journal is saved, and the old one is passed along for the failure data
        expect(onSelectJournal).toHaveBeenCalledWith(POLICY_ID, '2', '1');
    });
});
