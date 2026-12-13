import {render} from '@testing-library/react-native';

import OdooCompanyCardAccountPage from '@pages/workspace/accounting/odoo/export/OdooCompanyCardAccountPage';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {OdooAccount} from '@src/types/onyx/Policy';

import React from 'react';

import createRandomPolicy from '../../../../../utils/collections/policies';

// Capture the accounts the picker offers so the tests can check the filter without rendering the list
let mockListedAccountIDs: string[] = [];

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({})}));
jest.mock('@hooks/useSelectionListSearch', () => (data: unknown[]) => ({filteredData: data, textInputOptions: {value: ''}}));
jest.mock('@libs/actions/connections/Odoo', () => ({clearOdooErrorField: jest.fn(), updateOdooCreditCardAccount: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock('@pages/workspace/withPolicyConnections', () => (Component: React.ComponentType) => Component);
jest.mock('@components/SelectionScreen', () => ({data}: {data: Array<{value: string}>}) => {
    mockListedAccountIDs = data.map((item) => item.value);
    return null;
});

function createAccount(id: string, type: string, isReconcilable = false): OdooAccount {
    return {id, code: id, name: `Account ${id}`, displayName: `${id} Account ${id}`, type, isReconcilable};
}

function renderPage(accounts: OdooAccount[]) {
    const policy: Policy = {
        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The picker only reads the accounts and the selected account, so the rest of the connection config is left out.
        connections: {[CONST.POLICY.CONNECTIONS.NAME.ODOO]: {config: {}, data: {accounts}}} as Policy['connections'],
    };
    // @ts-expect-error - withPolicyConnections is mocked out, so the page only needs the policy
    render(<OdooCompanyCardAccountPage policy={policy} />);
}

describe('OdooCompanyCardAccountPage', () => {
    beforeEach(() => {
        mockListedAccountIDs = [];
    });

    it('offers credit card, bank and cash, and reconcilable current liability accounts only', () => {
        // Given an Odoo chart of accounts with every kind of account the picker has to sort through
        renderPage([
            createAccount('credit-card', CONST.ODOO_ACCOUNT_TYPE.CREDIT_CARD),
            createAccount('bank', CONST.ODOO_ACCOUNT_TYPE.BANK_AND_CASH),
            createAccount('clearing', CONST.ODOO_ACCOUNT_TYPE.CURRENT_LIABILITIES, true),
            createAccount('payroll-liability', CONST.ODOO_ACCOUNT_TYPE.CURRENT_LIABILITIES),
            createAccount('expense', 'expense'),
        ]);

        // When the admin opens the company card account picker
        // Then a current liability shows only when Odoo can reconcile it, since only those work as card clearing accounts, and expense accounts never show
        expect(mockListedAccountIDs).toEqual(['credit-card', 'bank', 'clearing']);
    });
});
