import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import type {CurrencyListItem} from '@components/CurrencySelectionList/types';
import {ModalActions} from '@components/Modal/Global/ModalContext';

import type * as CardUtils from '@libs/CardUtils';
import Navigation from '@libs/Navigation/Navigation';
import type * as PolicyPaymentsUtils from '@libs/PolicyUtils/payments';

import {WorkspaceOverviewCurrencyPage} from '@pages/workspace/WorkspaceOverviewCurrencyPage';
import type {WorkspaceOverviewCurrencyPageProps} from '@pages/workspace/WorkspaceOverviewCurrencyPage';

import {updateGeneralSettings} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {BankAccountList, GovernmentMileageRate, Policy, ReimbursementAccount} from '@src/types/onyx';

import type ReactNative from 'react-native';

import {useRoute} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'policy123';
const mockPolicy = createMock<Policy>({
    id: POLICY_ID,
    name: 'Acme',
    outputCurrency: CONST.CURRENCY.AUD,
});
const directReimbursementPolicy = createMock<Policy>({...mockPolicy, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES});
let mockEnrollmentRoute = '';
const mockGetExpensifyCardEnrollmentRoute = jest.fn<string, Parameters<typeof CardUtils.getExpensifyCardEnrollmentRoute>>(() => mockEnrollmentRoute);
const BANK_ACCOUNT_ID = 12345;
const BANK_ACCOUNT_LIST = createMock<BankAccountList>({[BANK_ACCOUNT_ID]: {methodID: BANK_ACCOUNT_ID}});
const CARD_SUPPORTED_COUNTRIES = {[CONST.CURRENCY.USD]: ['US']};
const REIMBURSEMENT_ACCOUNT = createMock<ReimbursementAccount>({achData: {bankAccountID: 98765}});
const GOVERNMENT_MILEAGE_RATES = [createMock<GovernmentMileageRate>({sourceRateID: 'US_2026-01-01', currency: CONST.CURRENCY.USD, name: '2026 United States'})];
let mockIsBetaEnabled = false;
let mockIsUkEuCurrencySupported = false;
const mockShowConfirmModal = jest.fn();
// The Connections page that opened the currency page on top of itself
const mockDynamicBackPath = `workspaces/${POLICY_ID}/connections`;

// What the page reported for the last Save: false means the save did not go through and Save can be pressed again
let mockLastSaveResult: Promise<boolean | void> | undefined;

jest.mock('@components/CurrencySelectionList/CurrencyConfirmedSelectionList', () => {
    const {Pressable, Text} = jest.requireActual<typeof ReactNative>('react-native');
    return ({onSave}: {onSave: (item: CurrencyListItem) => Promise<boolean | void>}) => (
        <>
            {['USD', 'GBP', 'EUR', 'AUD', 'HKD', 'NOK'].map((currencyCode) => (
                <Pressable
                    key={currencyCode}
                    testID={`currency-${currencyCode}`}
                    accessibilityRole="button"
                    onPress={() => {
                        mockLastSaveResult = onSave({
                            currencyCode,
                            currencyName: currencyCode,
                            keyForList: currencyCode,
                            text: currencyCode,
                        });
                    }}
                >
                    <Text>{currencyCode}</Text>
                </Pressable>
            ))}
        </>
    );
});
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => () => null);
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: mockShowConfirmModal}),
}));
jest.mock('@hooks/useDynamicBackPath', () => ({
    __esModule: true,
    default: () => mockDynamicBackPath,
}));
jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));
jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => ({isBetaEnabled: () => mockIsBetaEnabled}),
}));
jest.mock('@hooks/useReviewWorkspaceSettingsTaskCompletion', () => ({
    __esModule: true,
    default: () => jest.fn(),
}));
jest.mock('@hooks/useShouldBlockCurrencyChange', () => ({
    __esModule: true,
    default: () => false,
}));
jest.mock('@libs/CardUtils', () => ({
    getExpensifyCardEnrollmentRoute: (...args: Parameters<typeof mockGetExpensifyCardEnrollmentRoute>) => mockGetExpensifyCardEnrollmentRoute(...args),
    isCurrencySupportedForECards: () => mockIsUkEuCurrencySupported,
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        goBack: jest.fn(),
        navigate: jest.fn(),
        setNavigationActionToMicrotaskQueue: jest.fn(),
    },
}));
jest.mock('@libs/PolicyUtils', () => ({
    goBackFromInvalidPolicy: jest.fn(),
    // The real check runs so the tests cover the policy and currency the page passes in
    isCurrencyChangeBlockedByDirectReimbursement: (...args: Parameters<typeof PolicyPaymentsUtils.isCurrencyChangeBlockedByDirectReimbursement>) =>
        jest.requireActual<typeof PolicyPaymentsUtils>('@libs/PolicyUtils/payments').isCurrencyChangeBlockedByDirectReimbursement(...args),
}));
jest.mock('@libs/ReimbursementAccountUtils', () => ({
    hasInProgressUSDVBBA: () => false,
}));
jest.mock('@libs/WorkflowUtils', () => ({
    getEligibleExistingBusinessBankAccounts: () => [],
}));
jest.mock('@pages/workspace/AccessOrNotFoundWrapper', () => ({
    __esModule: true,
    default: ({children}: {children: React.ReactNode}) => children,
}));
jest.mock('@userActions/BankAccounts', () => ({
    clearCorpayBankAccountFields: jest.fn(),
}));
jest.mock('@userActions/FormActions', () => ({clearDraftValues: jest.fn()}));
jest.mock('@userActions/Policy/Policy', () => ({
    isCurrencySupportedForGlobalReimbursement: () => false,
    updateGeneralSettings: jest.fn(),
}));
jest.mock('@userActions/ReimbursementAccount', () => ({
    navigateToBankAccountRoute: jest.fn(),
}));
jest.mock('@react-navigation/native', () => ({
    createNavigationContainerRef: () => ({}),
    useRoute: jest.fn(),
}));

const mockUseRoute = jest.mocked(useRoute);
const mockNavigate = jest.mocked(Navigation.navigate);

function renderPage(shouldStartExpensifyCardEnrollment = true, screenName: string = SCREENS.WORKSPACE.CURRENCY, policy: Policy = mockPolicy) {
    mockUseRoute.mockReturnValue(createMock<ReturnType<typeof useRoute>>({name: screenName, params: {shouldStartExpensifyCardEnrollment}}));
    const props = createMock<WorkspaceOverviewCurrencyPageProps>({policy});
    render(<WorkspaceOverviewCurrencyPage {...props} />);
}

describe('WorkspaceOverviewCurrencyPage', () => {
    beforeEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
        mockEnrollmentRoute = ROUTES.BANK_ACCOUNT_WITH_STEP_TO_OPEN.getRoute({policyID: POLICY_ID, backTo: ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(POLICY_ID)});
        mockIsBetaEnabled = false;
        mockIsUkEuCurrencySupported = false;
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
    });

    it('opens the add bank account flow after selecting USD when no eligible account exists', async () => {
        renderPage();

        fireEvent.press(screen.getByTestId(`currency-${CONST.CURRENCY.USD}`));
        await waitForBatchedUpdatesWithAct();

        expect(mockNavigate).toHaveBeenCalledWith(
            ROUTES.BANK_ACCOUNT_WITH_STEP_TO_OPEN.getRoute({
                policyID: POLICY_ID,
                backTo: ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(POLICY_ID),
            }),
            {forceReplace: true},
        );
    });

    it('opens the bank account selector after selecting a supported currency when an eligible account exists', async () => {
        mockEnrollmentRoute = ROUTES.WORKSPACE_EXPENSIFY_CARD_BANK_ACCOUNT.getRoute(POLICY_ID);
        mockIsBetaEnabled = true;
        mockIsUkEuCurrencySupported = true;
        renderPage();

        fireEvent.press(screen.getByTestId(`currency-${CONST.CURRENCY.GBP}`));
        await waitForBatchedUpdatesWithAct();

        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_EXPENSIFY_CARD_BANK_ACCOUNT.getRoute(POLICY_ID), {forceReplace: true});
    });

    it('does not start enrollment after selecting an unsupported currency', async () => {
        renderPage();

        fireEvent.press(screen.getByTestId(`currency-${CONST.CURRENCY.AUD}`));
        await waitForBatchedUpdatesWithAct();

        expect(mockNavigate).not.toHaveBeenCalled();
        expect(Navigation.setNavigationActionToMicrotaskQueue).toHaveBeenCalledWith(Navigation.goBack);
    });

    it('preserves the normal currency selection behavior outside Expensify Card enrollment', async () => {
        renderPage(false);

        fireEvent.press(screen.getByTestId(`currency-${CONST.CURRENCY.USD}`));
        await waitForBatchedUpdatesWithAct();

        expect(mockNavigate).not.toHaveBeenCalled();
        expect(Navigation.setNavigationActionToMicrotaskQueue).toHaveBeenCalledWith(Navigation.goBack);
    });

    describe('with an EUR VBA linked to the workspace', () => {
        const policyWithEurVBA = createMock<Policy>({
            ...mockPolicy,
            outputCurrency: CONST.CURRENCY.EUR,
            achAccount: {bankAccountID: 1, state: CONST.BANK_ACCOUNT.STATE.OPEN, bankCurrency: CONST.CURRENCY.EUR},
        });

        it('changes the workspace currency to a currency that differs from the VBA currency', async () => {
            // Given the beta is on and an open EUR VBA is linked to the workspace
            mockIsBetaEnabled = true;
            renderPage(false, SCREENS.WORKSPACE.CURRENCY, policyWithEurVBA);

            // When the admin changes the workspace currency to NOK
            fireEvent.press(screen.getByTestId('currency-NOK'));
            await waitForBatchedUpdatesWithAct();

            // Then the currency change is sent, and the server handles the company-paid FX preference
            expect(updateGeneralSettings).toHaveBeenCalledWith(policyWithEurVBA, policyWithEurVBA.name, 'NOK', undefined, expect.anything());
        });
    });

    it('sends the admin to Workflows instead of changing a currency that Direct reimbursement blocks', async () => {
        // Given a workspace on Direct reimbursement, which the server won't let switch to HKD
        renderPage(false, SCREENS.WORKSPACE.CURRENCY, directReimbursementPolicy);

        // When the admin picks HKD and confirms the explanation
        fireEvent.press(screen.getByTestId('currency-HKD'));
        await waitFor(() => expect(mockNavigate).toHaveBeenCalled());

        // Then the admin lands on the Payments tab of Workflows to change reimbursement, and no currency change reaches the server
        expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({title: 'workspace.editor.directReimbursementCurrencyTitle'}));
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS.getRoute(POLICY_ID, CONST.TAB.WORKFLOWS.PAYMENTS));
        expect(updateGeneralSettings).not.toHaveBeenCalled();
    });

    it('keeps the currency unchanged when the admin dismisses the Direct reimbursement explanation', async () => {
        // Given a workspace on Direct reimbursement and an admin who cancels the explanation
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CLOSE});
        renderPage(false, SCREENS.WORKSPACE.CURRENCY, directReimbursementPolicy);

        // When the admin picks HKD
        fireEvent.press(screen.getByTestId('currency-HKD'));
        await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalled());

        // Then the admin stays on the picker, nothing is sent, and the page reports that the save did not go through so Save can be pressed again
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(updateGeneralSettings).not.toHaveBeenCalled();
        await expect(mockLastSaveResult).resolves.toBe(false);
    });

    it('passes the stored bank accounts, card countries, ACH data and mileage rates to the currency change', async () => {
        // Given stored bank accounts, card countries, an in-progress bank account setup and mileage rates, which decide where Expensify Card enrollment continues
        await Onyx.multiSet({
            [ONYXKEYS.BANK_ACCOUNT_LIST]: BANK_ACCOUNT_LIST,
            [ONYXKEYS.CARD_SUPPORTED_COUNTRIES]: CARD_SUPPORTED_COUNTRIES,
            [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: REIMBURSEMENT_ACCOUNT,
            [ONYXKEYS.GOVERNMENT_MILEAGE_RATES]: GOVERNMENT_MILEAGE_RATES,
        });
        renderPage();

        // When the admin picks USD to start Expensify Card enrollment
        fireEvent.press(screen.getByTestId(`currency-${CONST.CURRENCY.USD}`));
        await waitForBatchedUpdatesWithAct();

        // Then the stored mileage rates reach the currency write, and the stored bank accounts, card countries and ACH data reach the enrollment route
        expect(updateGeneralSettings).toHaveBeenCalledWith(
            mockPolicy,
            mockPolicy.name,
            CONST.CURRENCY.USD,
            undefined,
            expect.objectContaining({governmentMileageRates: GOVERNMENT_MILEAGE_RATES}),
        );
        expect(mockGetExpensifyCardEnrollmentRoute).toHaveBeenCalledWith(
            expect.objectContaining({bankAccountsList: BANK_ACCOUNT_LIST, supportedCountriesByCurrency: CARD_SUPPORTED_COUNTRIES, achData: REIMBURSEMENT_ACCOUNT.achData}),
        );
    });

    it('changes the currency without the explanation when Direct reimbursement supports it', async () => {
        // Given a workspace on Direct reimbursement, where the server accepts GBP
        renderPage(false, SCREENS.WORKSPACE.CURRENCY, directReimbursementPolicy);

        // When the admin picks GBP
        fireEvent.press(screen.getByTestId(`currency-${CONST.CURRENCY.GBP}`));
        await waitForBatchedUpdatesWithAct();

        // Then the change is sent with no explanation, so supported currencies are not blocked
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(updateGeneralSettings).toHaveBeenCalledWith(directReimbursementPolicy, directReimbursementPolicy.name, CONST.CURRENCY.GBP, undefined, expect.anything());
    });

    describe('with a Direct workspace and an EUR VBA linked', () => {
        const directPolicyWithEurVBA = createMock<Policy>({
            ...directReimbursementPolicy,
            outputCurrency: CONST.CURRENCY.EUR,
            achAccount: {bankAccountID: 1, state: CONST.BANK_ACCOUNT.STATE.OPEN, bankCurrency: CONST.CURRENCY.EUR},
        });

        it('changes to NOK without the Direct reimbursement block when the mismatched currency beta is on', async () => {
            // Given the beta is on and a Direct workspace has an open EUR VBA
            mockIsBetaEnabled = true;
            renderPage(false, SCREENS.WORKSPACE.CURRENCY, directPolicyWithEurVBA);

            // When the admin picks NOK
            fireEvent.press(screen.getByTestId('currency-NOK'));
            await waitForBatchedUpdatesWithAct();

            // Then the change is sent with no explanation, because the server accepts it
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
            expect(updateGeneralSettings).toHaveBeenCalledWith(directPolicyWithEurVBA, directPolicyWithEurVBA.name, 'NOK', undefined, expect.anything());
        });

        it('changes to NOK when the policy ACH state is absent but the reimbursement account is open', async () => {
            // Given the beta is on, a Direct workspace has an EUR VBA without an ACH state, and the reimbursement account is open
            mockIsBetaEnabled = true;
            const policyWithStateOnReimbursementAccount = createMock<Policy>({
                ...directReimbursementPolicy,
                outputCurrency: CONST.CURRENCY.EUR,
                achAccount: {bankAccountID: 1, bankCurrency: CONST.CURRENCY.EUR},
            });
            await Onyx.set(ONYXKEYS.REIMBURSEMENT_ACCOUNT, createMock<ReimbursementAccount>({achData: {state: CONST.BANK_ACCOUNT.STATE.OPEN}}));
            renderPage(false, SCREENS.WORKSPACE.CURRENCY, policyWithStateOnReimbursementAccount);

            // When the admin picks NOK
            fireEvent.press(screen.getByTestId('currency-NOK'));
            await waitForBatchedUpdatesWithAct();

            // Then the change is sent with no explanation, because the effective ACH state is open
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
            expect(updateGeneralSettings).toHaveBeenCalledWith(policyWithStateOnReimbursementAccount, policyWithStateOnReimbursementAccount.name, 'NOK', undefined, expect.anything());
        });

        it('keeps the Direct reimbursement block for NOK when the beta is off', async () => {
            // Given the beta is off and a Direct workspace has an open EUR VBA
            renderPage(false, SCREENS.WORKSPACE.CURRENCY, directPolicyWithEurVBA);

            // When the admin picks NOK
            fireEvent.press(screen.getByTestId('currency-NOK'));
            await waitForBatchedUpdatesWithAct();

            // Then the explanation shows and no change is sent
            expect(mockShowConfirmModal).toHaveBeenCalled();
            expect(updateGeneralSettings).not.toHaveBeenCalled();
        });
    });

    it('goes back to the page that opened it once a currency is chosen on top of that page', async () => {
        // Given the currency page opened on top of the Connections page by the Digits currency prompt
        renderPage(false, SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_CURRENCY);

        // When the admin picks USD
        fireEvent.press(screen.getByTestId(`currency-${CONST.CURRENCY.USD}`));
        await waitForBatchedUpdatesWithAct();
        jest.mocked(Navigation.setNavigationActionToMicrotaskQueue).mock.calls.at(0)?.at(0)?.();

        // Then the page closes back to the Connections page, the same page a reload keeps under it
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(Navigation.goBack).toHaveBeenCalledWith(mockDynamicBackPath);
    });
});
