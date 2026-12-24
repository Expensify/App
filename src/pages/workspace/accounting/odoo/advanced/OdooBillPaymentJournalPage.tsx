/** Lets an admin pick the Odoo bank journal that bill payments are registered in when Expensify reimburses a report. */
import AccountSelectionScreen from '@components/accounting/AccountSelectionScreen';

import {clearOdooErrorField, updateOdooBillPaymentJournal} from '@libs/actions/connections/Odoo';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

import getOdooBankJournals from './getOdooBankJournals';

function OdooBillPaymentJournalPage({policy}: WithPolicyConnectionsProps) {
    const odooConfig = policy?.connections?.odoo?.config;

    return (
        <AccountSelectionScreen
            policyID={policy?.id}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
            config={odooConfig}
            settingName={CONST.ODOO_CONFIG.BILL_PAYMENT_JOURNAL_ID}
            // Bill payments can be made from a journal in any currency
            accounts={getOdooBankJournals(policy)}
            selectedAccountID={odooConfig?.sync?.billPaymentJournalID}
            displayName="OdooBillPaymentJournalPage"
            title="workspace.odoo.billPaymentJournal.label"
            description="workspace.odoo.billPaymentJournal.description"
            listEmptyTitle="workspace.odoo.noJournalsFound"
            listEmptySubtitle="workspace.odoo.noJournalsFoundDescription"
            shouldBeBlocked={!(odooConfig?.sync?.syncReimbursedReports ?? true)}
            backPath={policy?.id ? ROUTES.POLICY_ACCOUNTING_ODOO_ADVANCED.getRoute(policy.id) : undefined}
            onSelectAccount={updateOdooBillPaymentJournal}
            onClearError={clearOdooErrorField}
        />
    );
}

export default withPolicyConnections(OdooBillPaymentJournalPage);
