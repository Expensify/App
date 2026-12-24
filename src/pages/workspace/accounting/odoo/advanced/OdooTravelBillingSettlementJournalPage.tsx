/** Lets an admin pick the Odoo bank journal that Consolidated Travel Billing settlements are recorded in. */
import TravelBillingSettlementAccountSelector from '@components/accounting/advanced/TravelBillingSettlementAccountSelector';

import {clearOdooErrorField, updateOdooTravelInvoicingSettlementsJournal} from '@libs/actions/connections/Odoo';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

import getOdooBankJournals from './getOdooBankJournals';

function OdooTravelBillingSettlementJournalPage({policy}: WithPolicyConnectionsProps) {
    const odooConfig = policy?.connections?.odoo?.config;

    return (
        <TravelBillingSettlementAccountSelector
            policy={policy}
            isSyncEnabled={odooConfig?.sync?.syncTravelInvoicingSettlements ?? false}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
            config={odooConfig}
            settingName={CONST.ODOO_CONFIG.TRAVEL_INVOICING_SETTLEMENTS_JOURNAL_ID}
            // Settlements are paid in USD
            accounts={getOdooBankJournals(policy, CONST.CURRENCY.USD)}
            selectedAccountID={odooConfig?.sync?.travelInvoicingSettlementsJournalID}
            displayName="OdooTravelBillingSettlementJournalPage"
            title="workspace.odoo.travelBillingSettlementJournal.label"
            description="workspace.odoo.travelBillingSettlementJournal.description"
            listEmptyTitle="workspace.odoo.noJournalsFound"
            listEmptySubtitle="workspace.odoo.noJournalsFoundDescription"
            backPath={policy?.id ? ROUTES.POLICY_ACCOUNTING_ODOO_ADVANCED.getRoute(policy.id) : undefined}
            onSelectAccount={updateOdooTravelInvoicingSettlementsJournal}
            onClearError={clearOdooErrorField}
        />
    );
}

export default withPolicyConnections(OdooTravelBillingSettlementJournalPage);
