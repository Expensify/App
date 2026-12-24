/**
 * Lets an admin pick the workspace-level Zoho Books account that Consolidated Travel Billing settlements are created in.
 * Settlements are in USD, so it lists only active USD bank and cash accounts.
 */
import TravelBillingSettlementAccountSelector from '@components/accounting/advanced/TravelBillingSettlementAccountSelector';

import {clearZohoBooksErrorField, updateZohoBooksTravelBillingSettlementsAccount} from '@libs/actions/connections/ZohoBooks';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

function ZohoBooksTravelBillingSettlementAccountPage({policy}: WithPolicyConnectionsProps) {
    const zohoBooksConfig = policy?.connections?.zohoBooks?.config;
    const accounts =
        policy?.connections?.zohoBooks?.data?.bankAccounts?.filter(
            (accountItem) =>
                accountItem.isActive &&
                (accountItem.accountType === CONST.ZOHO_BOOKS_ACCOUNT_TYPE.BANK || accountItem.accountType === CONST.ZOHO_BOOKS_ACCOUNT_TYPE.CASH) &&
                accountItem.currency === CONST.CURRENCY.USD,
        ) ?? [];

    return (
        <TravelBillingSettlementAccountSelector
            policy={policy}
            isSyncEnabled={zohoBooksConfig?.sync?.syncTravelInvoicingSettlements ?? true}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS}
            config={zohoBooksConfig}
            settingName={CONST.ZOHO_BOOKS_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID}
            accounts={accounts}
            selectedAccountID={zohoBooksConfig?.sync?.travelInvoicingSettlementsBankAccountID}
            displayName="ZohoBooksTravelBillingSettlementAccountPage"
            title="workspace.zohoBooks.travelBillingSettlementAccount.label"
            description="workspace.zohoBooks.travelBillingSettlementAccount.description"
            listEmptyTitle="workspace.zohoBooks.noAccountsFound"
            listEmptySubtitle="workspace.zohoBooks.noAccountsFoundDescription"
            backPath={policy?.id ? ROUTES.POLICY_ACCOUNTING_ZOHO_BOOKS_ADVANCED.getRoute(policy.id) : undefined}
            onSelectAccount={updateZohoBooksTravelBillingSettlementsAccount}
            onClearError={clearZohoBooksErrorField}
        />
    );
}

export default withPolicyConnections(ZohoBooksTravelBillingSettlementAccountPage);
