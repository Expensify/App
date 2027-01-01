import {act, render} from '@testing-library/react-native';

import {useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import DelegateNoAccessWrapper from '@components/DelegateNoAccessWrapper';

import Navigation from '@navigation/Navigation';

import DynamicAddNewCardPage from '@pages/workspace/companyCards/addNew/DynamicAddNewCardPage';

import {clearAddNewCardFlow, openPolicyAddCardFeedPage} from '@userActions/CompanyCards';

import CONST from '@src/CONST';

import type {ComponentProps} from 'react';

import React from 'react';

import createMock from '../utils/createMock';

const BACK_PATH = 'workspaces/policy1/company-cards';

jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: jest.fn(() => ({isActingAsDelegate: true, isDelegateAccessRestricted: true})),
}));
jest.mock('@components/DelegateNoAccessWrapper', () => jest.fn(() => null));
jest.mock('@components/ScreenWrapper', () => jest.fn(({children}: {children: React.ReactNode}) => children));
jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => BACK_PATH));
jest.mock('@navigation/Navigation', () => ({goBack: jest.fn(), navigate: jest.fn()}));
// A Limited Copilot never mounts the steps, and their native SDKs (Plaid) can't load under Jest
jest.mock('@pages/workspace/companyCards/addNew/PlaidConnectionStep', () => jest.fn(() => null));
jest.mock('@pages/workspace/companyCards/BankConnection', () => jest.fn(() => null));
jest.mock('@userActions/CompanyCards', () => ({clearAddNewCardFlow: jest.fn(), openPolicyAddCardFeedPage: jest.fn()}));

type DynamicAddNewCardPageProps = ComponentProps<typeof DynamicAddNewCardPage>;

describe('DynamicAddNewCardPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('shows a Limited Copilot the no-access screen without starting the add-card flow', () => {
        // Given a Limited Copilot, whom Auth rejects on the add-card commands
        jest.mocked(useDelegateNoAccessState).mockReturnValue({isActingAsDelegate: true, isDelegateAccessRestricted: true});

        // When they open the add-card page
        const {unmount} = render(<DynamicAddNewCardPage {...createMock<DynamicAddNewCardPageProps>({})} />);

        // Then the page never mounts, so it neither opens the add-card flow (which can enable Company cards) nor clears it on exit
        const noAccessProps = jest.mocked(DelegateNoAccessWrapper).mock.lastCall?.[0];
        expect(noAccessProps?.accessDeniedVariants).toEqual([CONST.DELEGATE.DENIED_ACCESS_VARIANTS.SUBMITTER]);
        unmount();
        expect(openPolicyAddCardFeedPage).not.toHaveBeenCalled();
        expect(clearAddNewCardFlow).not.toHaveBeenCalled();

        // And Back returns to the page the add-card route was opened from, which a deep link can't go back to otherwise
        act(() => noAccessProps?.onBackButtonPress?.());
        expect(Navigation.goBack).toHaveBeenCalledWith(BACK_PATH);
    });
});
