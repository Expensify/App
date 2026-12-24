/**
 * Lets an admin choose the COUNT bank account that pays the vendor bills of reports reimbursed in Expensify.
 */
import AccountSelectionScreen from '@components/accounting/AccountSelectionScreen';

import {clearCountErrorField, updateCountBillPaymentAccount} from '@libs/actions/connections/Count';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

import {getCountBankAccounts} from './CountAdvancedAccountUtils';

function CountBillPaymentAccountPage({policy}: WithPolicyConnectionsProps) {
    const countConfig = policy?.connections?.count?.config;

    return (
        <AccountSelectionScreen
            policyID={policy?.id}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.COUNT}
            config={countConfig}
            settingName={CONST.COUNT_CONFIG.BILL_PAYMENT_ACCOUNT_ID}
            accounts={getCountBankAccounts(policy)}
            selectedAccountID={countConfig?.sync?.billPaymentAccountID}
            displayName="CountBillPaymentAccountPage"
            title="workspace.count.billPaymentAccount.label"
            description="workspace.count.billPaymentAccount.description"
            listEmptyTitle="workspace.count.noAccountsFound"
            listEmptySubtitle="workspace.count.noBankAccountsFoundDescription"
            shouldBeBlocked={!(countConfig?.sync?.syncReimbursedReports ?? true)}
            backPath={policy?.id ? ROUTES.POLICY_ACCOUNTING_COUNT_ADVANCED.getRoute(policy.id) : undefined}
            onSelectAccount={updateCountBillPaymentAccount}
            onClearError={clearCountErrorField}
        />
    );
}

export default withPolicyConnections(CountBillPaymentAccountPage);
