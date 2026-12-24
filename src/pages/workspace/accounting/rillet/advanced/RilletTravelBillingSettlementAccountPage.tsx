import AccountSelectionScreen from '@components/accounting/AccountSelectionScreen';

import {clearRilletErrorField, updateRilletTravelBillingSettlementsAccount} from '@libs/actions/connections/Rillet';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

function RilletTravelBillingSettlementAccountPage({policy}: WithPolicyConnectionsProps) {
    const rilletConfig = policy?.connections?.rillet?.config;
    const accounts =
        policy?.connections?.rillet?.data?.bankAccounts
            ?.filter((bankAccountItem) => bankAccountItem.status === CONST.RILLET_ACCOUNT_STATUS.ACTIVE)
            .map((bankAccountItem) => ({id: bankAccountItem.id, name: `${bankAccountItem.accountCode} ${bankAccountItem.name}`})) ?? [];

    return (
        <AccountSelectionScreen
            policyID={policy?.id}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.RILLET}
            config={rilletConfig}
            settingName={CONST.RILLET_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID}
            accounts={accounts}
            selectedAccountID={rilletConfig?.sync?.travelInvoicingSettlementsBankAccountID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            displayName="RilletTravelBillingSettlementAccountPage"
            title="workspace.rillet.travelBillingSettlementAccount.label"
            description="workspace.rillet.travelBillingSettlementAccount.description"
            listEmptyTitle="workspace.rillet.noBankAccountsFound"
            listEmptySubtitle="workspace.rillet.noBankAccountsFoundDescription"
            shouldBeBlocked={!(rilletConfig?.sync?.syncTravelInvoicingSettlements ?? true)}
            backPath={policy?.id ? ROUTES.POLICY_ACCOUNTING_RILLET_ADVANCED.getRoute(policy.id) : undefined}
            onSelectAccount={updateRilletTravelBillingSettlementsAccount}
            onClearError={clearRilletErrorField}
        />
    );
}

export default withPolicyConnections(RilletTravelBillingSettlementAccountPage);
