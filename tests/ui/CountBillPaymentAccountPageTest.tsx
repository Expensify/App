import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';
import type {SelectorType} from '@components/SelectionScreen';

import {updateCountBillPaymentAccount} from '@libs/actions/connections/Count';

import CountBillPaymentAccountPage from '@pages/workspace/accounting/count/advanced/CountBillPaymentAccountPage';

import type {Policy} from '@src/types/onyx';
import type {CountAccount} from '@src/types/onyx/Policy';

import React from 'react';

import createMock from '../utils/createMock';

let mockPolicy = createMock<Policy>({});

type CountBillPaymentAccountPageProps = React.ComponentProps<typeof CountBillPaymentAccountPage>;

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
    updateCountBillPaymentAccount: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
}));

const ACCOUNTS: CountAccount[] = [
    {id: 'bank', name: 'Operating Bank', type: 'Assets', subType: 'Cash & Bank', isActive: true, isPostable: true},
    {id: 'savings', name: 'Savings', type: 'Assets', subType: 'Cash & Bank', isActive: true, isPostable: true},
    {id: 'payable', name: 'Accounts Payable', type: 'Liabilities', subType: 'Accounts Payable', isActive: true, isPostable: true},
];

function renderPage(billPaymentAccountID?: string) {
    mockPolicy = createMock<Policy>({id: '1', connections: {count: {config: {sync: {billPaymentAccountID}}, data: {accounts: ACCOUNTS}}}});
    render(<CountBillPaymentAccountPage {...createMock<CountBillPaymentAccountPageProps>({})} />);
}

describe('CountBillPaymentAccountPage', () => {
    const mockedSelectionScreen = jest.mocked(SelectionScreen);

    beforeEach(() => {
        mockedSelectionScreen.mockClear();
        jest.mocked(updateCountBillPaymentAccount).mockClear();
    });

    it('lists the bank accounts with nothing selected until the admin picks one', () => {
        // Given a COUNT connection with two bank accounts, a payable account, and no saved bill payment account
        renderPage();

        // When the page renders
        const props = mockedSelectionScreen.mock.lastCall?.[0];

        // Then only the bank accounts are listed, and none is selected because COUNT has no default bill payment account
        expect(props?.data?.map((item) => item.text)).toEqual(['Operating Bank', 'Savings']);
        expect(props?.data?.some((item) => item.isSelected)).toBe(false);
    });

    it('saves the picked account and keeps the saved one to roll back to', () => {
        // Given a saved bill payment account
        renderPage('bank');

        // When the admin picks another bank account
        act(() => {
            mockedSelectionScreen.mock.lastCall?.[0].onSelectRow?.(createMock<SelectorType>({value: 'savings', keyForList: 'savings'}));
        });
        expect(updateCountBillPaymentAccount).not.toHaveBeenCalled();
        act(() => mockedSelectionScreen.mock.lastCall?.[0].confirmButtonOptions?.onConfirm?.());

        // Then the new account is saved, with the old one ready to restore if the server rejects it
        expect(updateCountBillPaymentAccount).toHaveBeenCalledWith('1', 'savings', 'bank');
    });
});
