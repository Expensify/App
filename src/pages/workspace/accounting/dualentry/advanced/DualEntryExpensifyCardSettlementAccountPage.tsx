import ExpensifyCardSettlementAccountSelector from '@components/accounting/advanced/ExpensifyCardSettlementAccountSelector';

import {clearDualEntryErrorField, updateDualEntrySettlementsAccount} from '@libs/actions/connections/DualEntry';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

function DualEntryExpensifyCardSettlementAccountPage({policy}: WithPolicyConnectionsProps) {
    const dualEntryConfig = policy?.connections?.dualEntry?.config;
    const accounts =
        policy?.connections?.dualEntry?.data?.accounts
            ?.filter((accountItem) => accountItem.isActive && accountItem.accountType === CONST.DUALENTRY_ACCOUNT_TYPE.BANK && accountItem.currency === CONST.CURRENCY.USD)
            .map((accountItem) => ({id: accountItem.id, name: `${accountItem.id} ${accountItem.name}`})) ?? [];

    return (
        <ExpensifyCardSettlementAccountSelector
            policy={policy}
            isSyncEnabled={dualEntryConfig?.sync?.syncExpensifyCardSettlements ?? true}
            shouldRequireUSCardProgram
            connectionName={CONST.POLICY.CONNECTIONS.NAME.DUALENTRY}
            config={dualEntryConfig}
            settingName={CONST.DUALENTRY_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID}
            accounts={accounts}
            selectedAccountID={dualEntryConfig?.sync?.settlementsBankAccountID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            displayName="DualEntryExpensifyCardSettlementAccountPage"
            title="workspace.dualEntry.settlementAccount.label"
            description="workspace.dualEntry.settlementAccount.description"
            listEmptyTitle="workspace.dualEntry.noAccountsFound"
            listEmptySubtitle="workspace.dualEntry.noAccountsFoundDescription"
            backPath={policy?.id ? ROUTES.POLICY_ACCOUNTING_DUALENTRY_ADVANCED.getRoute(policy.id) : undefined}
            onSelectAccount={updateDualEntrySettlementsAccount}
            onClearError={clearDualEntryErrorField}
        />
    );
}

export default withPolicyConnections(DualEntryExpensifyCardSettlementAccountPage);
