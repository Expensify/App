/**
 * Lets an admin pick the workspace-level Zoho Books account that Expensify Card settlements are created in.
 * Settlements are in USD, so it lists only active USD bank and cash accounts.
 */
import ExpensifyCardSettlementAccountSelector from '@components/accounting/advanced/ExpensifyCardSettlementAccountSelector';

import {clearZohoBooksErrorField, updateZohoBooksSettlementsAccount} from '@libs/actions/connections/ZohoBooks';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

function ZohoBooksExpensifyCardSettlementAccountPage({policy}: WithPolicyConnectionsProps) {
    const zohoBooksConfig = policy?.connections?.zohoBooks?.config;
    const accounts =
        policy?.connections?.zohoBooks?.data?.bankAccounts?.filter(
            (accountItem) =>
                accountItem.isActive &&
                (accountItem.accountType === CONST.ZOHO_BOOKS_ACCOUNT_TYPE.BANK || accountItem.accountType === CONST.ZOHO_BOOKS_ACCOUNT_TYPE.CASH) &&
                accountItem.currency === CONST.CURRENCY.USD,
        ) ?? [];

    return (
        <ExpensifyCardSettlementAccountSelector
            policy={policy}
            isSyncEnabled={zohoBooksConfig?.sync?.syncExpensifyCardSettlements ?? true}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS}
            config={zohoBooksConfig}
            settingName={CONST.ZOHO_BOOKS_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID}
            accounts={accounts}
            selectedAccountID={zohoBooksConfig?.sync?.settlementsBankAccountID}
            displayName="ZohoBooksExpensifyCardSettlementAccountPage"
            title="workspace.zohoBooks.settlementAccount.label"
            description="workspace.zohoBooks.settlementAccount.description"
            listEmptyTitle="workspace.zohoBooks.noAccountsFound"
            listEmptySubtitle="workspace.zohoBooks.noAccountsFoundDescription"
            backPath={policy?.id ? ROUTES.POLICY_ACCOUNTING_ZOHO_BOOKS_ADVANCED.getRoute(policy.id) : undefined}
            onSelectAccount={updateZohoBooksSettlementsAccount}
            onClearError={clearZohoBooksErrorField}
        />
    );
}

export default withPolicyConnections(ZohoBooksExpensifyCardSettlementAccountPage);
