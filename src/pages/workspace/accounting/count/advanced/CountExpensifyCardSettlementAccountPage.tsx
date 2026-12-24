/**
 * Lets an admin choose the COUNT bank account that Expensify Card settlements are paid from.
 */
import ExpensifyCardSettlementAccountSelector from '@components/accounting/advanced/ExpensifyCardSettlementAccountSelector';

import {clearCountErrorField, updateCountSettlementsAccount} from '@libs/actions/connections/Count';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

import {getCountSettlementBankAccounts} from './CountAdvancedAccountUtils';

function CountExpensifyCardSettlementAccountPage({policy}: WithPolicyConnectionsProps) {
    const countConfig = policy?.connections?.count?.config;

    return (
        <ExpensifyCardSettlementAccountSelector
            policy={policy}
            isSyncEnabled={countConfig?.sync?.syncExpensifyCardSettlements ?? false}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.COUNT}
            config={countConfig}
            settingName={CONST.COUNT_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID}
            accounts={getCountSettlementBankAccounts(policy)}
            selectedAccountID={countConfig?.sync?.settlementsBankAccountID}
            displayName="CountExpensifyCardSettlementAccountPage"
            title="workspace.count.settlementAccount.label"
            description="workspace.count.settlementAccount.description"
            listEmptyTitle="workspace.count.noAccountsFound"
            listEmptySubtitle="workspace.count.noBankAccountsFoundDescription"
            backPath={policy?.id ? ROUTES.POLICY_ACCOUNTING_COUNT_ADVANCED.getRoute(policy.id) : undefined}
            onSelectAccount={updateCountSettlementsAccount}
            onClearError={clearCountErrorField}
        />
    );
}

export default withPolicyConnections(CountExpensifyCardSettlementAccountPage);
