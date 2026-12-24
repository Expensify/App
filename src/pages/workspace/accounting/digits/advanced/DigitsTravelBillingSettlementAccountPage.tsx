/**
 * Lets an admin choose the Digits bank account that Consolidated Travel Billing settlements are paid from. Until one is
 * picked, the sync uses the first active bank account, or the first bank account when none is active.
 */
import TravelBillingSettlementAccountSelector from '@components/accounting/advanced/TravelBillingSettlementAccountSelector';

import {clearDigitsErrorField, updateDigitsTravelBillingSettlementsAccount} from '@libs/actions/connections/Digits';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

import {getDigitsBankAccount, getDigitsBankAccounts} from './DigitsAdvancedAccountUtils';

function DigitsTravelBillingSettlementAccountPage({policy}: WithPolicyConnectionsProps) {
    const digitsConfig = policy?.connections?.digits?.config;
    const savedAccountID = digitsConfig?.sync?.travelInvoicingSettlementsBankAccountID;

    return (
        <TravelBillingSettlementAccountSelector
            policy={policy}
            isSyncEnabled={digitsConfig?.sync?.syncTravelInvoicingSettlements ?? true}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.DIGITS}
            config={digitsConfig}
            settingName={CONST.DIGITS_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID}
            accounts={getDigitsBankAccounts(policy)}
            selectedAccountID={savedAccountID}
            displayedAccountID={getDigitsBankAccount(policy, savedAccountID)?.id}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            displayName="DigitsTravelBillingSettlementAccountPage"
            title="workspace.digits.travelBillingSettlementAccount.label"
            description="workspace.digits.travelBillingSettlementAccount.description"
            listEmptyTitle="workspace.digits.noAccountsFound"
            listEmptySubtitle="workspace.digits.noBankAccountsFoundDescription"
            backPath={policy?.id ? ROUTES.POLICY_ACCOUNTING_DIGITS_ADVANCED.getRoute(policy.id) : undefined}
            onSelectAccount={updateDigitsTravelBillingSettlementsAccount}
            onClearError={clearDigitsErrorField}
        />
    );
}

export default withPolicyConnections(DigitsTravelBillingSettlementAccountPage);
