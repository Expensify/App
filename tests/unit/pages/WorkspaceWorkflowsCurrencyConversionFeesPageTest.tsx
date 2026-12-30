import {render} from '@testing-library/react-native';

import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';
import useThemeStyles from '@hooks/useThemeStyles';

import WorkspaceWorkflowsCurrencyConversionFeesPage from '@pages/workspace/workflows/WorkspaceWorkflowsCurrencyConversionFeesPage';

import type {ThemeStyles} from '@styles/index';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BankAccountList, Policy} from '@src/types/onyx';

import type {ComponentType, ReactNode} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

type ListItem = {keyForList: string; isDisabled?: boolean};

let mockPolicy: Policy | undefined;
const mockListData: ListItem[][] = [];

jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => ({__esModule: true, default: () => null}));
jest.mock('@components/OfflineWithFeedback', () => ({__esModule: true, default: ({children}: {children: ReactNode}) => children}));
jest.mock('@components/ScreenWrapper', () => ({__esModule: true, default: ({children}: {children: ReactNode}) => children}));
jest.mock('@components/SelectionList', () => ({
    __esModule: true,
    default: ({data}: {data: ListItem[]}) => {
        mockListData.push(data);
        return null;
    },
}));
jest.mock('@components/SelectionList/ListItem/SingleSelectListItem', () => ({__esModule: true, default: () => null}));
jest.mock('@components/Text', () => ({__esModule: true, default: () => null}));
jest.mock('@components/TextLink', () => ({__esModule: true, default: () => null}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/usePermissions', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn()}}));
jest.mock('@pages/workspace/AccessOrNotFoundWrapper', () => ({__esModule: true, default: ({children}: {children: ReactNode}) => children}));
jest.mock('@pages/workspace/withPolicy', () => ({
    __esModule: true,
    default: (Component: ComponentType<{policy?: Policy}>) =>
        function WithMockedPolicy(props: Record<string, unknown>) {
            return (
                <Component
                    {...props}
                    policy={mockPolicy}
                />
            );
        },
}));

const POLICY_ID = 'policy-1';
const BANK_ACCOUNT_ID = 123;

function renderPage() {
    const route = createMock<React.ComponentProps<typeof WorkspaceWorkflowsCurrencyConversionFeesPage>['route']>({params: {policyID: POLICY_ID}});
    const navigation = createMock<React.ComponentProps<typeof WorkspaceWorkflowsCurrencyConversionFeesPage>['navigation']>({});
    render(
        <WorkspaceWorkflowsCurrencyConversionFeesPage
            route={route}
            navigation={navigation}
        />,
    );
}

function getEmployeePaysItem() {
    return mockListData.at(-1)?.find((item) => item.keyForList === CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE.EMPLOYEE);
}

describe('WorkspaceWorkflowsCurrencyConversionFeesPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        mockListData.length = 0;
        jest.mocked(useLocalize).mockReturnValue(createMock<ReturnType<typeof useLocalize>>({translate: (...args: unknown[]) => String(args[0])}));
        jest.mocked(useThemeStyles).mockReturnValue(createMock<ThemeStyles>(new Proxy({}, {get: () => ({})})));
        jest.mocked(usePermissions).mockReturnValue(createMock<ReturnType<typeof usePermissions>>({isBetaEnabled: (beta) => beta === CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY}));
    });

    it('keeps Employee pays enabled when the account currency comes from the bank account list and matches the workspace currency', async () => {
        // Given an EUR workspace whose achAccount has no bankCurrency, linked to an EUR Corpay account in the bank account list
        mockPolicy = createMock<Policy>({
            id: POLICY_ID,
            outputCurrency: CONST.CURRENCY.EUR,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
            achAccount: {bankAccountID: BANK_ACCOUNT_ID, state: CONST.BANK_ACCOUNT.STATE.OPEN},
        });
        await Onyx.merge(
            ONYXKEYS.BANK_ACCOUNT_LIST,
            createMock<BankAccountList>({
                [String(BANK_ACCOUNT_ID)]: {
                    methodID: BANK_ACCOUNT_ID,
                    bankCurrency: CONST.CURRENCY.EUR,
                    bankCountry: 'DE',
                    accountData: {
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                        additionalData: {globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY},
                    },
                },
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // When the page renders
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then Employee pays stays enabled, because the linked account currency equals the workspace currency
        expect(getEmployeePaysItem()?.isDisabled).toBe(false);
    });

    it.each([CONST.BANK_ACCOUNT.STATE.OPEN, CONST.BANK_ACCOUNT.STATE.LOCKED])(
        'disables Employee pays when the workspace currency differs from the linked account currency and the account is %s',
        async (state) => {
            // Given a NOK workspace linked to an EUR Corpay account in the given state
            mockPolicy = createMock<Policy>({
                id: POLICY_ID,
                outputCurrency: 'NOK',
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                achAccount: {bankAccountID: BANK_ACCOUNT_ID, state},
            });
            await Onyx.merge(
                ONYXKEYS.BANK_ACCOUNT_LIST,
                createMock<BankAccountList>({
                    [String(BANK_ACCOUNT_ID)]: {
                        methodID: BANK_ACCOUNT_ID,
                        bankCurrency: CONST.CURRENCY.EUR,
                        bankCountry: 'DE',
                        accountData: {
                            state,
                            type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                            additionalData: {globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY},
                        },
                    },
                }),
            );
            await waitForBatchedUpdatesWithAct();

            // When the page renders
            renderPage();
            await waitForBatchedUpdatesWithAct();

            // Then Employee pays is disabled, because the company must pay the conversion fees
            expect(getEmployeePaysItem()?.isDisabled).toBe(true);
        },
    );
});
