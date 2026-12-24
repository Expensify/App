import TravelBillingSettlementAccountSelector from '@components/accounting/advanced/TravelBillingSettlementAccountSelector';

import {clearDualEntryErrorField, updateDualEntryTravelBillingSettlementsAccount} from '@libs/actions/connections/DualEntry';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

function DualEntryTravelBillingSettlementAccountPage({policy}: WithPolicyConnectionsProps) {
    const dualEntryConfig = policy?.connections?.dualEntry?.config;
    const accounts =
        policy?.connections?.dualEntry?.data?.accounts
            ?.filter((accountItem) => accountItem.isActive && accountItem.accountType === CONST.DUALENTRY_ACCOUNT_TYPE.BANK && accountItem.currency === CONST.CURRENCY.USD)
            .map((accountItem) => ({id: accountItem.id, name: `${accountItem.id} ${accountItem.name}`})) ?? [];

    return (
        <TravelBillingSettlementAccountSelector
            policy={policy}
            isSyncEnabled={dualEntryConfig?.sync?.syncTravelInvoicingSettlements ?? true}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.DUALENTRY}
            config={dualEntryConfig}
            settingName={CONST.DUALENTRY_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID}
            accounts={accounts}
            selectedAccountID={dualEntryConfig?.sync?.travelInvoicingSettlementsBankAccountID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            displayName="DualEntryTravelBillingSettlementAccountPage"
            title="workspace.dualEntry.travelBillingSettlementAccount.label"
            description="workspace.dualEntry.travelBillingSettlementAccount.description"
            listEmptyTitle="workspace.dualEntry.noAccountsFound"
            listEmptySubtitle="workspace.dualEntry.noAccountsFoundDescription"
            backPath={policy?.id ? ROUTES.POLICY_ACCOUNTING_DUALENTRY_ADVANCED.getRoute(policy.id) : undefined}
            onSelectAccount={updateDualEntryTravelBillingSettlementsAccount}
            onClearError={clearDualEntryErrorField}
        />
    );
}

export default withPolicyConnections(DualEntryTravelBillingSettlementAccountPage);
