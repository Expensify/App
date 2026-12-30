/** Lets an admin pick the Odoo bank journal that bill payments are registered in when Expensify reimburses a report. */
import {updateOdooBillPaymentJournal} from '@libs/actions/connections/Odoo';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';

import React from 'react';

import OdooBankJournalSelector from './OdooBankJournalSelector';

function OdooBillPaymentJournalPage({policy}: WithPolicyConnectionsProps) {
    const syncReimbursedReports = policy?.connections?.odoo?.config?.sync?.syncReimbursedReports ?? true;

    return (
        <OdooBankJournalSelector
            policy={policy}
            settingName={CONST.ODOO_CONFIG.BILL_PAYMENT_JOURNAL_ID}
            displayName="OdooBillPaymentJournalPage"
            title="workspace.odoo.billPaymentJournal.label"
            description="workspace.odoo.billPaymentJournal.description"
            shouldBeBlocked={!syncReimbursedReports}
            onSelectJournal={updateOdooBillPaymentJournal}
        />
    );
}

export default withPolicyConnections(OdooBillPaymentJournalPage);
