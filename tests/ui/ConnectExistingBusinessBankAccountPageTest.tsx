import {act, render} from '@testing-library/react-native';

import usePermissions from '@hooks/usePermissions';

import PaymentMethodList from '@pages/settings/Wallet/PaymentMethodList';
import ConnectExistingBusinessBankAccountPage from '@pages/workspace/ConnectExistingBusinessBankAccountPage';

import {setWorkspaceCurrencyConversionFeesPreference, setWorkspaceReimbursement} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {AccountData, BankAccountList, Policy} from '@src/types/onyx';

import type {ReactNode} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'policy-1';
const EUR_BANK_ACCOUNT_ID = 1;
const NOK_BANK_ACCOUNT_ID = 2;

jest.mock('@components/ActivityIndicator', () => ({__esModule: true, default: () => null}));
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => ({__esModule: true, default: () => null}));
jest.mock('@components/ScreenWrapper', () => ({__esModule: true, default: ({children}: {children: ReactNode}) => children}));
jest.mock('@components/ScrollView', () => ({__esModule: true, default: ({children}: {children: ReactNode}) => children}));
jest.mock('@components/Text', () => ({__esModule: true, default: () => null}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({ArrowRight: undefined})}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@hooks/usePermissions', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useResponsiveLayout', () => ({__esModule: true, default: () => ({shouldUseNarrowLayout: false})}));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => new Proxy({}, {get: () => ({})})}));
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        closeRHPFlow: jest.fn(),
        goBack: jest.fn(),
        navigate: jest.fn(),
        setNavigationActionToMicrotaskQueue: jest.fn((callback: () => void) => callback()),
    },
}));
jest.mock('@pages/settings/Wallet/PaymentMethodList', () => jest.fn(() => null));
jest.mock('@userActions/BankAccounts', () => ({setReimbursementAccountLoading: jest.fn()}));
jest.mock('@userActions/Policy/Policy', () => ({
    setWorkspaceCurrencyConversionFeesPreference: jest.fn(),
    setWorkspaceReimbursement: jest.fn(),
}));
jest.mock('@userActions/ReimbursementAccount', () => ({navigateToBankAccountRoute: jest.fn(), prepareNewBankAccountSetup: jest.fn()}));

function renderPage() {
    const route = createMock<React.ComponentProps<typeof ConnectExistingBusinessBankAccountPage>['route']>({params: {policyID: POLICY_ID}});
    const navigation = createMock<React.ComponentProps<typeof ConnectExistingBusinessBankAccountPage>['navigation']>({});
    render(
        <ConnectExistingBusinessBankAccountPage
            route={route}
            navigation={navigation}
        />,
    );
}

function getSelectBankAccount() {
    return jest.mocked(PaymentMethodList).mock.calls.at(-1)?.[0].onPress;
}

function createCorpayAccount(bankAccountID: number, bankCurrency: string): BankAccountList {
    return createMock<BankAccountList>({
        [bankAccountID]: {
            methodID: bankAccountID,
            bankCurrency,
            bankCountry: 'DE',
            accountData: {
                bankAccountID,
                state: CONST.BANK_ACCOUNT.STATE.OPEN,
                type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                additionalData: {globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY},
            },
        },
    });
}

describe('ConnectExistingBusinessBankAccountPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
        jest.mocked(usePermissions).mockReturnValue(createMock<ReturnType<typeof usePermissions>>({isBetaEnabled: () => true}));
    });

    it('turns on company-paid FX before linking a mismatched currency account', async () => {
        // Given a NOK workspace and an open EUR Corpay account that the beta includes in the picker
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, createMock<Policy>({id: POLICY_ID, outputCurrency: 'NOK'}));
        await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, createCorpayAccount(EUR_BANK_ACCOUNT_ID, CONST.CURRENCY.EUR));
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the admin selects the EUR account
        const accountData = createMock<AccountData>({bankAccountID: EUR_BANK_ACCOUNT_ID, state: CONST.BANK_ACCOUNT.STATE.OPEN, type: CONST.BANK_ACCOUNT.TYPE.BUSINESS});
        await act(async () => {
            await getSelectBankAccount()?.({methodID: EUR_BANK_ACCOUNT_ID, accountData});
        });

        // Then company-paid FX turns on before the reimbursement write, so Auth accepts the link
        expect(setWorkspaceCurrencyConversionFeesPreference).toHaveBeenCalledWith(POLICY_ID, true, undefined);
        expect(setWorkspaceReimbursement).toHaveBeenCalled();
        expect(jest.mocked(setWorkspaceCurrencyConversionFeesPreference).mock.invocationCallOrder.at(0)).toBeLessThan(
            jest.mocked(setWorkspaceReimbursement).mock.invocationCallOrder.at(0) ?? 0,
        );
    });

    it('does not turn on company-paid FX when the account currency matches the workspace currency', async () => {
        // Given a NOK workspace and an open NOK Corpay account
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, createMock<Policy>({id: POLICY_ID, outputCurrency: 'NOK'}));
        await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, createCorpayAccount(NOK_BANK_ACCOUNT_ID, 'NOK'));
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the admin selects the NOK account
        const accountData = createMock<AccountData>({bankAccountID: NOK_BANK_ACCOUNT_ID, state: CONST.BANK_ACCOUNT.STATE.OPEN, type: CONST.BANK_ACCOUNT.TYPE.BUSINESS});
        await act(async () => {
            await getSelectBankAccount()?.({methodID: NOK_BANK_ACCOUNT_ID, accountData});
        });

        // Then the account links without changing the FX preference
        expect(setWorkspaceCurrencyConversionFeesPreference).not.toHaveBeenCalled();
        expect(setWorkspaceReimbursement).toHaveBeenCalled();
    });
});
