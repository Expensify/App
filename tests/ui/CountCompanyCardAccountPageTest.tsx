import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import {updateCountCreditCardAccount} from '@libs/actions/connections/Count';

import CountCompanyCardAccountPage from '@pages/workspace/accounting/count/export/CountCompanyCardAccountPage';

import type {Policy} from '@src/types/onyx';
import type {CountAccount} from '@src/types/onyx/Policy';

import React from 'react';

import createMock from '../utils/createMock';

let mockPolicy = createMock<Policy>({});

type CountCompanyCardAccountPageProps = React.ComponentProps<typeof CountCompanyCardAccountPage>;

jest.mock('@components/SelectionScreen', () => jest.fn(() => null));
jest.mock('@pages/workspace/withPolicyConnections', () => (WrappedComponent: React.ComponentType<{policy: Policy}>) => () => <WrappedComponent policy={mockPolicy} />);
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyIllustrations: jest.fn(() => ({Telescope: 'Telescope'})),
}));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
    })),
);
jest.mock('@libs/actions/connections/Count', () => ({
    clearCountErrorField: jest.fn(),
    updateCountCreditCardAccount: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
}));

const CASH_ON_HAND: CountAccount = {id: 'cash', name: 'Cash on Hand', isActive: true, isPhysicalAccount: true};
const COMPANY_VISA: CountAccount = {id: 'visa', name: 'Company Visa', isActive: true, isPhysicalAccount: true};
const CLOSED_CARD: CountAccount = {id: 'closed', name: 'Closed Card', isActive: false, isPhysicalAccount: true};
const ACCOUNTS_PAYABLE: CountAccount = {id: 'payable', name: 'Accounts Payable', isActive: true, isPhysicalAccount: false};

function renderPage(accounts: CountAccount[], creditCardAccountID?: string) {
    mockPolicy = createMock<Policy>({id: '1', connections: {count: {config: {export: {creditCardAccountID}}, data: {accounts}}}});
    render(<CountCompanyCardAccountPage {...createMock<CountCompanyCardAccountPageProps>({})} />);
}

describe('CountCompanyCardAccountPage', () => {
    const mockedSelectionScreen = jest.mocked(SelectionScreen);

    beforeEach(() => {
        mockedSelectionScreen.mockClear();
        jest.mocked(updateCountCreditCardAccount).mockClear();
    });

    it('lists only the active bank and card accounts, with the saved one selected', () => {
        // Given a COUNT chart of accounts with two active real accounts, an inactive one and a ledger-only one, and a saved company card account
        renderPage([CASH_ON_HAND, ACCOUNTS_PAYABLE, CLOSED_CARD, COMPANY_VISA], COMPANY_VISA.id);

        // When the page renders
        const props = mockedSelectionScreen.mock.lastCall?.[0];

        // Then the ledger-only and inactive accounts stay out, like the other integrations' company card account pickers
        expect(props?.data?.map((item) => item.text)).toEqual([CASH_ON_HAND.name, COMPANY_VISA.name]);
        expect(props?.data?.filter((item) => item.isSelected).map((item) => item.text)).toEqual([COMPANY_VISA.name]);
    });

    it('saves the picked account and keeps the previous one to roll back to', () => {
        // Given a saved company card account
        renderPage([CASH_ON_HAND, COMPANY_VISA], CASH_ON_HAND.id);
        const visaRow = mockedSelectionScreen.mock.lastCall?.[0].data?.find((item) => item.text === COMPANY_VISA.name);

        // When the admin picks another account
        if (visaRow) {
            act(() => mockedSelectionScreen.mock.lastCall?.[0].onSelectRow(visaRow));
        }
        expect(updateCountCreditCardAccount).not.toHaveBeenCalled();
        act(() => mockedSelectionScreen.mock.lastCall?.[0].confirmButtonOptions?.onConfirm?.());

        // Then the new account is saved, with the old one ready to restore if the server rejects it
        expect(updateCountCreditCardAccount).toHaveBeenCalledWith('1', COMPANY_VISA.id, CASH_ON_HAND.id);
    });

    it('asks to add accounts in COUNT when the workspace has no bank or card account', () => {
        // Given a COUNT connection that only imported ledger-only accounts
        // When the page renders
        renderPage([ACCOUNTS_PAYABLE]);

        // Then the empty list shows the message that tells the admin to add accounts in COUNT and sync again
        const props = mockedSelectionScreen.mock.lastCall?.[0];
        const emptyContent = props?.listEmptyContent;
        expect(props?.data).toHaveLength(0);
        expect(props?.shouldShowListEmptyContent).toBe(true);
        expect(React.isValidElement<{subtitle: string}>(emptyContent) ? emptyContent.props.subtitle : undefined).toBe('workspace.count.noAccountsFoundDescription');
    });
});
