/**
 * Lets an admin choose the COUNT bank account that pays the vendor bills of reports reimbursed in Expensify.
 */
import {updateCountBillPaymentAccount} from '@libs/actions/connections/Count';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';

import React from 'react';

import {getCountBankAccounts} from './CountAdvancedAccountUtils';
import CountBankAccountSelectPage from './CountBankAccountSelectPage';

function CountBillPaymentAccountPage({policy}: WithPolicyConnectionsProps) {
    const syncReimbursedReports = policy?.connections?.count?.config?.sync?.syncReimbursedReports ?? true;

    return (
        <CountBankAccountSelectPage
            policy={policy}
            settingName={CONST.COUNT_CONFIG.BILL_PAYMENT_ACCOUNT_ID}
            accounts={getCountBankAccounts(policy)}
            title="workspace.count.billPaymentAccount.label"
            description="workspace.count.billPaymentAccount.description"
            displayName="CountBillPaymentAccountPage"
            shouldBeBlocked={!syncReimbursedReports}
            onSelectAccount={updateCountBillPaymentAccount}
        />
    );
}

export default withPolicyConnections(CountBillPaymentAccountPage);
