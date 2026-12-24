/**
 * Lets an admin choose the COUNT bank account that Consolidated Travel Billing settlements are paid from.
 */
import TravelBillingSettlementAccountSelector from '@components/accounting/advanced/TravelBillingSettlementAccountSelector';

import {clearCountErrorField, updateCountTravelBillingSettlementsAccount} from '@libs/actions/connections/Count';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

import {getCountSettlementBankAccounts} from './CountAdvancedAccountUtils';

function CountTravelBillingSettlementAccountPage({policy}: WithPolicyConnectionsProps) {
    const countConfig = policy?.connections?.count?.config;

    return (
        <TravelBillingSettlementAccountSelector
            policy={policy}
            isSyncEnabled={countConfig?.sync?.syncTravelInvoicingSettlements ?? false}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.COUNT}
            config={countConfig}
            settingName={CONST.COUNT_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID}
            accounts={getCountSettlementBankAccounts(policy)}
            selectedAccountID={countConfig?.sync?.travelInvoicingSettlementsBankAccountID}
            displayName="CountTravelBillingSettlementAccountPage"
            title="workspace.count.travelBillingSettlementAccount.label"
            description="workspace.count.travelBillingSettlementAccount.description"
            listEmptyTitle="workspace.count.noAccountsFound"
            listEmptySubtitle="workspace.count.noBankAccountsFoundDescription"
            backPath={policy?.id ? ROUTES.POLICY_ACCOUNTING_COUNT_ADVANCED.getRoute(policy.id) : undefined}
            onSelectAccount={updateCountTravelBillingSettlementsAccount}
            onClearError={clearCountErrorField}
        />
    );
}

export default withPolicyConnections(CountTravelBillingSettlementAccountPage);
