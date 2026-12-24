import ExpensifyCardSettlementAccountSelector from '@components/accounting/advanced/ExpensifyCardSettlementAccountSelector';

import {clearRilletErrorField, updateRilletSettlementsAccount} from '@libs/actions/connections/Rillet';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

function RilletExpensifyCardSettlementAccountPage({policy}: WithPolicyConnectionsProps) {
    const rilletConfig = policy?.connections?.rillet?.config;
    const accounts =
        policy?.connections?.rillet?.data?.bankAccounts
            ?.filter((bankAccountItem) => bankAccountItem.status === CONST.RILLET_ACCOUNT_STATUS.ACTIVE)
            .map((bankAccountItem) => ({id: bankAccountItem.id, name: `${bankAccountItem.accountCode} ${bankAccountItem.name}`})) ?? [];

    return (
        <ExpensifyCardSettlementAccountSelector
            policy={policy}
            isSyncEnabled={rilletConfig?.sync?.syncExpensifyCardSettlements ?? true}
            shouldRequireUSCardProgram
            connectionName={CONST.POLICY.CONNECTIONS.NAME.RILLET}
            config={rilletConfig}
            settingName={CONST.RILLET_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID}
            accounts={accounts}
            selectedAccountID={rilletConfig?.sync?.settlementsBankAccountID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            displayName="RilletExpensifyCardSettlementAccountPage"
            title="workspace.rillet.settlementAccount.label"
            description="workspace.rillet.settlementAccount.description"
            listEmptyTitle="workspace.rillet.noBankAccountsFound"
            listEmptySubtitle="workspace.rillet.noBankAccountsFoundDescription"
            backPath={policy?.id ? ROUTES.POLICY_ACCOUNTING_RILLET_ADVANCED.getRoute(policy.id) : undefined}
            onSelectAccount={updateRilletSettlementsAccount}
            onClearError={clearRilletErrorField}
        />
    );
}

export default withPolicyConnections(RilletExpensifyCardSettlementAccountPage);
