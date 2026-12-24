import {render} from '@testing-library/react-native';

import type {AccountSelectionScreenProps} from '@components/accounting/AccountSelectionScreen';
import AccountSelectionScreen from '@components/accounting/AccountSelectionScreen';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';

import React from 'react';

type CapturedRow = {value: string; text: string; isSelected: boolean};

// Capture the rows and the select handler so the tests can check the picker without rendering the list
let mockListedAccounts: CapturedRow[] = [];
let mockSelectRow: ((item: CapturedRow) => void) | undefined;

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({})}));
jest.mock('@hooks/useSelectionListSearch', () => (data: unknown[]) => ({filteredData: data, textInputOptions: {value: ''}}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock('@components/SelectionScreen', () => ({data, onSelectRow}: {data: CapturedRow[]; onSelectRow: (item: CapturedRow) => void}) => {
    mockListedAccounts = data.map(({value, text, isSelected}) => ({value, text, isSelected}));
    mockSelectRow = onSelectRow;
    return null;
});

const POLICY_ID = 'policy-1';
const ACCOUNTS = [
    {id: '1', name: 'Checking'},
    {id: '2', name: 'Savings'},
];

function renderScreen(props: Partial<AccountSelectionScreenProps> = {}) {
    const onSelectAccount = jest.fn();
    render(
        <AccountSelectionScreen
            policyID={POLICY_ID}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
            config={undefined}
            settingName={CONST.ODOO_CONFIG.BILL_PAYMENT_JOURNAL_ID}
            accounts={ACCOUNTS}
            selectedAccountID={undefined}
            displayName="AccountSelectionScreenTest"
            title="workspace.odoo.billPaymentJournal.label"
            description="workspace.odoo.billPaymentJournal.description"
            listEmptyTitle="workspace.odoo.noJournalsFound"
            listEmptySubtitle="workspace.odoo.noJournalsFoundDescription"
            shouldBeBlocked={false}
            backPath={undefined}
            onSelectAccount={onSelectAccount}
            onClearError={jest.fn()}
            {...props}
        />,
    );
    return onSelectAccount;
}

describe('AccountSelectionScreen', () => {
    beforeEach(() => {
        mockListedAccounts = [];
        mockSelectRow = undefined;
        jest.clearAllMocks();
    });

    it('lists the accounts it is given and marks the selected one', () => {
        // Given a picker whose setting holds the first account
        renderScreen({selectedAccountID: '1'});

        // When the admin opens the picker
        // Then every account the integration offers is listed, with the saved one marked
        expect(mockListedAccounts).toEqual([
            {value: '1', text: 'Checking', isSelected: true},
            {value: '2', text: 'Savings', isSelected: false},
        ]);
    });

    it('saves a newly picked account with the old one so a failure can restore it', () => {
        // Given a picker whose setting holds the first account
        const onSelectAccount = renderScreen({selectedAccountID: '1'});

        // When the admin picks the other account
        mockSelectRow?.({value: '2', text: 'Savings', isSelected: false});

        // Then the new account is saved, the old one is passed along for the failure data, and the picker closes
        expect(onSelectAccount).toHaveBeenCalledWith(POLICY_ID, '2', '1');
        expect(Navigation.goBack).toHaveBeenCalled();
    });

    it('does not save when the admin picks the account that is already saved', () => {
        // Given a picker whose setting holds the first account
        const onSelectAccount = renderScreen({selectedAccountID: '1'});

        // When the admin picks that same account
        mockSelectRow?.({value: '1', text: 'Checking', isSelected: true});

        // Then nothing is sent, because the setting wouldn't change, and the picker still closes
        expect(onSelectAccount).not.toHaveBeenCalled();
        expect(Navigation.goBack).toHaveBeenCalled();
    });

    it('saves a default account that is shown as selected but not saved yet', () => {
        // Given an integration that marks a default account while nothing is saved, like Digits does
        const onSelectAccount = renderScreen({selectedAccountID: undefined, displayedAccountID: '1'});

        // When the admin picks the default account
        mockSelectRow?.({value: '1', text: 'Checking', isSelected: true});

        // Then the default is marked, and it is saved when picked, so a later change to the default doesn't move the admin's choice
        expect(mockListedAccounts.at(0)?.isSelected).toBe(true);
        expect(onSelectAccount).toHaveBeenCalledWith(POLICY_ID, '1', undefined);
    });
});
