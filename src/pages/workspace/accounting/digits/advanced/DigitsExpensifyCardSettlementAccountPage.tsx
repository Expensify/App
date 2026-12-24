/**
 * Lets an admin choose the Digits bank account that Expensify Card settlements are paid from. Until one is picked, the
 * sync uses the first active bank account, or the first bank account when none is active.
 */
import ExpensifyCardSettlementAccountSelector from '@components/accounting/advanced/ExpensifyCardSettlementAccountSelector';

import {clearDigitsErrorField, updateDigitsSettlementsAccount} from '@libs/actions/connections/Digits';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

import {getDigitsBankAccount, getDigitsBankAccounts} from './DigitsAdvancedAccountUtils';

function DigitsExpensifyCardSettlementAccountPage({policy}: WithPolicyConnectionsProps) {
    const digitsConfig = policy?.connections?.digits?.config;
    const savedAccountID = digitsConfig?.sync?.settlementsBankAccountID;

    return (
        <ExpensifyCardSettlementAccountSelector
            policy={policy}
            isSyncEnabled={digitsConfig?.sync?.syncExpensifyCardSettlements ?? true}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.DIGITS}
            config={digitsConfig}
            settingName={CONST.DIGITS_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID}
            accounts={getDigitsBankAccounts(policy)}
            selectedAccountID={savedAccountID}
            displayedAccountID={getDigitsBankAccount(policy, savedAccountID)?.id}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            displayName="DigitsExpensifyCardSettlementAccountPage"
            title="workspace.digits.settlementAccount.label"
            description="workspace.digits.settlementAccount.description"
            listEmptyTitle="workspace.digits.noAccountsFound"
            listEmptySubtitle="workspace.digits.noBankAccountsFoundDescription"
            backPath={policy?.id ? ROUTES.POLICY_ACCOUNTING_DIGITS_ADVANCED.getRoute(policy.id) : undefined}
            onSelectAccount={updateDigitsSettlementsAccount}
            onClearError={clearDigitsErrorField}
        />
    );
}

export default withPolicyConnections(DigitsExpensifyCardSettlementAccountPage);
