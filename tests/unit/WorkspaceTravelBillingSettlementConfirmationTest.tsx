/** Travel billing keeps setup and existing-account commits behind explicit confirmation. */
import {act, render} from '@testing-library/react-native';

import SelectionList from '@components/SelectionList';

import {configureTravelBillingForPolicy, setTravelBillingSettlementAccount} from '@libs/actions/TravelBilling';
import {getCardSettings, getEligibleBankAccountsForCard} from '@libs/CardUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackNavigationProp} from '@libs/Navigation/PlatformStackNavigation/types';
import {getIsTravelBillingEnabled} from '@libs/TravelBillingUtils';

import type {SettingsNavigatorParamList} from '@navigation/types';

import WorkspaceTravelBillingSettlementAccountPage from '@pages/workspace/travel/WorkspaceTravelBillingSettlementAccountPage';

import SCREENS from '@src/SCREENS';
import type {BankAccount} from '@src/types/onyx';

import type {ReactNode} from 'react';

import React from 'react';

import createMock from '../utils/createMock';

jest.mock('@components/SelectionList', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItem/SingleSelectListItem', () => () => null);
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock(
    '@components/BankAccountVerificationView',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock(
    '@components/BlockingViews/FullPageOfflineBlockingView',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock(
    '@components/DelegateNoAccessWrapper',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => () => null);
jest.mock(
    '@pages/workspace/AccessOrNotFoundWrapper',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@hooks/useOnyx', () => ({__esModule: true, default: () => [undefined]}));
jest.mock('@hooks/useTravelBillingFundID', () => ({__esModule: true, default: () => 123}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@libs/actions/TravelBilling', () => ({configureTravelBillingForPolicy: jest.fn(), setTravelBillingSettlementAccount: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn(), navigate: jest.fn()}}));
jest.mock('@libs/CardUtils', () => ({getCardSettings: jest.fn(), getEligibleBankAccountsForCard: jest.fn()}));
jest.mock('@libs/TravelBillingUtils', () => ({getIsTravelBillingEnabled: jest.fn(), getTravelBillingCardSettingsKey: () => 'private_expensifyCardSettings_123'}));

function getList() {
    const props = jest.mocked(SelectionList).mock.lastCall?.[0];
    if (!props) {
        throw new Error('Expected a rendered selection list');
    }
    return props;
}

function choose(key: string) {
    const list = getList();
    const row = list.data.find((item) => item.keyForList === key);
    if (!row) {
        throw new Error(`Missing account ${key}`);
    }
    act(() => list.onSelectRow(row));
}

function renderPage() {
    return render(
        <WorkspaceTravelBillingSettlementAccountPage
            route={{key: 'travel', name: SCREENS.WORKSPACE.TRAVEL_SETTINGS_ACCOUNT, params: {policyID: 'policy'}}}
            navigation={createMock<PlatformStackNavigationProp<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.TRAVEL_SETTINGS_ACCOUNT>>({})}
        />,
    );
}

describe('Travel Billing settlement confirmation', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(getCardSettings).mockReturnValue({paymentBankAccountID: 11, previousPaymentBankAccountID: 9});
        jest.mocked(getEligibleBankAccountsForCard).mockReturnValue([11, 22, 33].map((methodID) => createMock<BankAccount>({methodID, title: `Account ${methodID}`})));
    });

    it.each([false, true])('preserves the existing commit path when billing enabled is %s', (isEnabled) => {
        // Given either initial setup or an existing billing configuration.
        jest.mocked(getIsTravelBillingEnabled).mockReturnValue(isEnabled);
        renderPage();
        expect(getList().confirmButtonOptions?.isDisabled).toBe(true);
        // When choices change, no mutation or navigation happens before Save.
        choose('22');
        choose('33');
        expect(configureTravelBillingForPolicy).not.toHaveBeenCalled();
        expect(setTravelBillingSettlementAccount).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        act(() => getList().confirmButtonOptions?.onConfirm?.());
        act(() => getList().confirmButtonOptions?.onConfirm?.());
        // Then Save uses the final account once, retaining setup verification and the original rollback account.
        if (isEnabled) {
            expect(setTravelBillingSettlementAccount).toHaveBeenCalledTimes(1);
            expect(setTravelBillingSettlementAccount).toHaveBeenCalledWith('policy', 123, 33, 9);
            expect(configureTravelBillingForPolicy).not.toHaveBeenCalled();
            expect(Navigation.goBack).toHaveBeenCalledTimes(1);
        } else {
            expect(configureTravelBillingForPolicy).toHaveBeenCalledTimes(1);
            expect(configureTravelBillingForPolicy).toHaveBeenCalledWith('policy', 123, 33);
            expect(setTravelBillingSettlementAccount).not.toHaveBeenCalled();
            expect(Navigation.goBack).not.toHaveBeenCalled();
        }
    });

    it('discards an abandoned account choice when the page is reopened', () => {
        // Given an existing billing editor with a staged choice.
        jest.mocked(getIsTravelBillingEnabled).mockReturnValue(true);
        const page = renderPage();
        choose('22');
        // When leaving without Save and reopening the page.
        page.unmount();
        renderPage();
        // Then the persisted account is selected and no billing mutation has run.
        expect(getList().data.find((item) => item.isSelected)?.keyForList).toBe('11');
        expect(getList().confirmButtonOptions?.isDisabled).toBe(true);
        expect(setTravelBillingSettlementAccount).not.toHaveBeenCalled();
        expect(configureTravelBillingForPolicy).not.toHaveBeenCalled();
    });
});
