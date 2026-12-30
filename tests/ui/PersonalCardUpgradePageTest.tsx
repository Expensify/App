import {act, render} from '@testing-library/react-native';

import Navigation from '@navigation/Navigation';

import PersonalCardUpgradePage from '@pages/settings/Wallet/PersonalCards/upgrade/PersonalCardUpgradePage';
import UpgradeConfirmation from '@pages/settings/Wallet/PersonalCards/upgrade/UpgradeConfirmation';
import UpgradeIntro from '@pages/settings/Wallet/PersonalCards/upgrade/UpgradeIntro';

import {createWorkspaceWithPolicyDraft} from '@userActions/Policy/CreateWorkspaceFlow';

import ROUTES from '@src/ROUTES';

import React from 'react';

jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => () => null);
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/ScrollView',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@pages/settings/Wallet/PersonalCards/upgrade/UpgradeIntro', () => jest.fn(() => null));
jest.mock('@pages/settings/Wallet/PersonalCards/upgrade/UpgradeConfirmation', () => jest.fn(() => null));
jest.mock('@hooks/useActivePolicy', () => () => undefined);
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1, email: 'test@expensifail.com'}));
jest.mock('@hooks/useDelegateAccountID', () => () => undefined);
jest.mock('@hooks/useHasActiveAdminPolicies', () => () => false);
jest.mock('@hooks/useHasOwnedPaidPolicy', () => () => false);
jest.mock('@hooks/useLastWorkspaceNumber', () => () => 0);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/useOnyx', () => () => [undefined]);
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@navigation/Navigation', () => ({navigate: jest.fn(), closeRHPFlow: jest.fn()}));
jest.mock('@userActions/Policy/CreateWorkspaceFlow', () => ({createWorkspaceWithPolicyDraft: jest.fn()}));

describe('PersonalCardUpgradePage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('uses a fresh workspace ID when the upgrade flow is reopened in the same session', () => {
        // Given a workspace already created through Wallet in this JavaScript session
        const firstFlow = render(<PersonalCardUpgradePage />);
        act(() => jest.mocked(UpgradeIntro).mock.lastCall?.[0].onUpgrade());
        const firstPolicyID = jest.mocked(createWorkspaceWithPolicyDraft).mock.lastCall?.[0].policyID;
        expect(firstPolicyID).toBeTruthy();
        firstFlow.unmount();

        // When another upgrade flow creates a workspace without reloading the module
        render(<PersonalCardUpgradePage />);
        act(() => jest.mocked(UpgradeIntro).mock.lastCall?.[0].onUpgrade());
        const secondPolicyID = jest.mocked(createWorkspaceWithPolicyDraft).mock.lastCall?.[0].policyID;

        // Then the new request cannot overwrite the earlier workspace through ID reuse
        expect(createWorkspaceWithPolicyDraft).toHaveBeenCalledTimes(2);
        expect(secondPolicyID).toBeTruthy();
        expect(secondPolicyID).not.toBe(firstPolicyID);
    });

    it('keeps the submitted workspace ID for company-card navigation after rerenders', () => {
        // Given an upgrade page that rerenders before workspace creation
        const flow = render(<PersonalCardUpgradePage />);
        flow.rerender(<PersonalCardUpgradePage />);

        // When the user creates a workspace and the confirmation rerenders
        act(() => jest.mocked(UpgradeIntro).mock.lastCall?.[0].onUpgrade());
        const policyID = jest.mocked(createWorkspaceWithPolicyDraft).mock.lastCall?.[0].policyID;
        flow.rerender(<PersonalCardUpgradePage />);
        act(() => jest.mocked(UpgradeConfirmation).mock.lastCall?.[0].addCompanyCard());

        // Then the card destination still belongs to the workspace that was submitted
        expect(policyID).toBeTruthy();
        expect(createWorkspaceWithPolicyDraft).toHaveBeenCalledTimes(1);
        expect(Navigation.closeRHPFlow).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID));
    });
});
