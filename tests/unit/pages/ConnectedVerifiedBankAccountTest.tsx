import {render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useChangeBankAccount from '@hooks/useChangeBankAccount';
import usePermissions from '@hooks/usePermissions';

import ConnectedVerifiedBankAccount from '@pages/ReimbursementAccount/ConnectedVerifiedBankAccount';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, ReimbursementAccount} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof ReactNavigation>('@react-navigation/native');
    return {
        ...actualNav,
        useIsFocused: () => true,
        usePreventRemove: jest.fn(),
    };
});

jest.mock('@src/hooks/useResponsiveLayout');

jest.mock('@hooks/useScreenWrapperTransitionStatus', () => ({
    __esModule: true,
    default: () => ({didScreenTransitionEnd: true}),
}));

jest.mock('@hooks/useResetBankAccountModal', () => ({
    __esModule: true,
    default: jest.fn(),
}));

jest.mock('@hooks/usePermissions', () => ({__esModule: true, default: jest.fn()}));

jest.mock('@hooks/useChangeBankAccount', () => ({
    __esModule: true,
    default: jest.fn(() => jest.fn()),
}));

const POLICY_ID = '1';
const BANK_ACCOUNT_ID = 123;

describe('ConnectedVerifiedBankAccount', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        jest.mocked(useChangeBankAccount).mockClear();
    });

    async function renderWithBeta(isEnabled: boolean) {
        jest.mocked(usePermissions).mockReturnValue(
            createMock<ReturnType<typeof usePermissions>>({isBetaEnabled: (beta) => isEnabled && beta === CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY}),
        );
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, createMock<Policy>({id: POLICY_ID, outputCurrency: 'NOK'}));
        const reimbursementAccount = createMock<ReimbursementAccount>({
            achData: {policyID: POLICY_ID, currency: CONST.CURRENCY.EUR, bankAccountID: BANK_ACCOUNT_ID, state: CONST.BANK_ACCOUNT.STATE.OPEN},
        });
        await waitForBatchedUpdatesWithAct();
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <ConnectedVerifiedBankAccount
                    reimbursementAccount={reimbursementAccount}
                    onBackButtonPress={jest.fn()}
                    isNonUSDWorkspace
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
    }

    it('passes the workspace currency, not the linked account currency, to the change bank account hook when the beta is on', async () => {
        // Given a NOK workspace linked to an EUR account and the beta on
        // When the connected account view renders
        await renderWithBeta(true);

        // Then the hook filters replacement accounts by the workspace currency, as the picker does
        expect(useChangeBankAccount).toHaveBeenLastCalledWith(POLICY_ID, 'NOK', BANK_ACCOUNT_ID);
    });

    it('passes the linked account currency to the change bank account hook when the beta is off', async () => {
        // Given a NOK workspace linked to an EUR account and the beta off
        // When the connected account view renders
        await renderWithBeta(false);

        // Then the hook receives the account currency, as on main
        expect(useChangeBankAccount).toHaveBeenLastCalledWith(POLICY_ID, CONST.CURRENCY.EUR, BANK_ACCOUNT_ID);
    });
});
