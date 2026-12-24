/**
 * Lets an admin choose the Digits bank account that pays the vendor bills of reports reimbursed in Expensify. Until one
 * is picked, the sync uses the first active bank account, or the first bank account when none is active.
 */
import AccountSelectionScreen from '@components/accounting/AccountSelectionScreen';

import {clearDigitsErrorField, updateDigitsBillPaymentAccount} from '@libs/actions/connections/Digits';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

import {getDigitsBankAccount, getDigitsBankAccounts} from './DigitsAdvancedAccountUtils';

function DigitsBillPaymentAccountPage({policy}: WithPolicyConnectionsProps) {
    const digitsConfig = policy?.connections?.digits?.config;
    const savedAccountID = digitsConfig?.sync?.billPaymentAccountID;

    return (
        <AccountSelectionScreen
            policyID={policy?.id}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.DIGITS}
            config={digitsConfig}
            settingName={CONST.DIGITS_CONFIG.BILL_PAYMENT_ACCOUNT_ID}
            accounts={getDigitsBankAccounts(policy)}
            selectedAccountID={savedAccountID}
            displayedAccountID={getDigitsBankAccount(policy, savedAccountID)?.id}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            displayName="DigitsBillPaymentAccountPage"
            title="workspace.digits.billPaymentAccount.label"
            description="workspace.digits.billPaymentAccount.description"
            listEmptyTitle="workspace.digits.noAccountsFound"
            listEmptySubtitle="workspace.digits.noBankAccountsFoundDescription"
            shouldBeBlocked={!(digitsConfig?.sync?.syncReimbursedReports ?? true)}
            backPath={policy?.id ? ROUTES.POLICY_ACCOUNTING_DIGITS_ADVANCED.getRoute(policy.id) : undefined}
            onSelectAccount={updateDigitsBillPaymentAccount}
            onClearError={clearDigitsErrorField}
        />
    );
}

export default withPolicyConnections(DigitsBillPaymentAccountPage);
