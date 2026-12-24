/** Lets an admin pick the Odoo bank journal that Expensify Card settlements are recorded in. */
import ExpensifyCardSettlementAccountSelector from '@components/accounting/advanced/ExpensifyCardSettlementAccountSelector';

import {clearOdooErrorField, updateOdooSettlementsJournal} from '@libs/actions/connections/Odoo';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

import getOdooBankJournals from './getOdooBankJournals';

function OdooExpensifyCardSettlementJournalPage({policy}: WithPolicyConnectionsProps) {
    const odooConfig = policy?.connections?.odoo?.config;

    return (
        <ExpensifyCardSettlementAccountSelector
            policy={policy}
            isSyncEnabled={odooConfig?.sync?.syncExpensifyCardSettlements ?? false}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
            config={odooConfig}
            settingName={CONST.ODOO_CONFIG.SETTLEMENTS_JOURNAL_ID}
            // Settlements are paid in USD
            accounts={getOdooBankJournals(policy, CONST.CURRENCY.USD)}
            selectedAccountID={odooConfig?.sync?.settlementsJournalID}
            displayName="OdooExpensifyCardSettlementJournalPage"
            title="workspace.odoo.settlementJournal.label"
            description="workspace.odoo.settlementJournal.description"
            listEmptyTitle="workspace.odoo.noJournalsFound"
            listEmptySubtitle="workspace.odoo.noJournalsFoundDescription"
            backPath={policy?.id ? ROUTES.POLICY_ACCOUNTING_ODOO_ADVANCED.getRoute(policy.id) : undefined}
            onSelectAccount={updateOdooSettlementsJournal}
            onClearError={clearOdooErrorField}
        />
    );
}

export default withPolicyConnections(OdooExpensifyCardSettlementJournalPage);
