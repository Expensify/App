import TravelBillingSettlementAccountSelector from '@components/accounting/advanced/TravelBillingSettlementAccountSelector';

import {clearCampfireErrorField, updateCampfireTravelBillingSettlementsAccount} from '@libs/actions/connections/Campfire';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

function CampfireTravelBillingSettlementAccountPage({policy}: WithPolicyConnectionsProps) {
    const campfireConfig = policy?.connections?.campfire?.config;
    const accounts =
        policy?.connections?.campfire?.data?.accounts
            ?.filter((accountItem) => accountItem.isActive && accountItem.accountSubtype === CONST.CAMPFIRE_ACCOUNT_SUBTYPE.BANK && accountItem.currency === CONST.CURRENCY.USD)
            .map((accountItem) => ({id: accountItem.id, name: `${accountItem.id} ${accountItem.name}`})) ?? [];

    return (
        <TravelBillingSettlementAccountSelector
            policy={policy}
            isSyncEnabled={campfireConfig?.sync?.syncTravelInvoicingSettlements ?? true}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE}
            config={campfireConfig}
            settingName={CONST.CAMPFIRE_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID}
            accounts={accounts}
            selectedAccountID={campfireConfig?.sync?.travelInvoicingSettlementsBankAccountID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            displayName="CampfireTravelBillingSettlementAccountPage"
            title="workspace.campfire.travelBillingSettlementAccount.label"
            description="workspace.campfire.travelBillingSettlementAccount.description"
            listEmptyTitle="workspace.campfire.noAccountsFound"
            listEmptySubtitle="workspace.campfire.noAccountsFoundDescription"
            backPath={policy?.id ? ROUTES.POLICY_ACCOUNTING_CAMPFIRE_ADVANCED.getRoute(policy.id) : undefined}
            onSelectAccount={updateCampfireTravelBillingSettlementsAccount}
            onClearError={clearCampfireErrorField}
        />
    );
}

export default withPolicyConnections(CampfireTravelBillingSettlementAccountPage);
