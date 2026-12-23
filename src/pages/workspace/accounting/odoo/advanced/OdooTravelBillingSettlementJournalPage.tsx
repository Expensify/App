/** Lets an admin pick the Odoo bank journal that Consolidated Travel Billing settlements are recorded in. */
import useOnyx from '@hooks/useOnyx';
import useTravelBillingFundID from '@hooks/useTravelBillingFundID';

import {updateOdooTravelInvoicingSettlementsJournal} from '@libs/actions/connections/Odoo';
import {getCardSettings} from '@libs/CardUtils';
import {getIsTravelBillingEnabled, getTravelBillingCardSettingsKey} from '@libs/TravelBillingUtils';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';

import React from 'react';

import OdooBankJournalSelector from './OdooBankJournalSelector';

function OdooTravelBillingSettlementJournalPage({policy}: WithPolicyConnectionsProps) {
    const travelBillingFundID = useTravelBillingFundID(policy?.id);
    const [cardSettings] = useOnyx(getTravelBillingCardSettingsKey(travelBillingFundID));
    const isTravelBillingEnabled = getIsTravelBillingEnabled(getCardSettings(cardSettings, CONST.TRAVEL.PROGRAM_TRAVEL_US));
    const syncTravelInvoicingSettlements = policy?.connections?.odoo?.config?.sync?.syncTravelInvoicingSettlements ?? false;

    return (
        <OdooBankJournalSelector
            policy={policy}
            settingName={CONST.ODOO_CONFIG.TRAVEL_INVOICING_SETTLEMENTS_JOURNAL_ID}
            displayName="OdooTravelBillingSettlementJournalPage"
            title="workspace.odoo.travelBillingSettlementJournal.label"
            description="workspace.odoo.travelBillingSettlementJournal.description"
            shouldBeBlocked={!isTravelBillingEnabled || !syncTravelInvoicingSettlements}
            currency={CONST.CURRENCY.USD}
            onSelectJournal={updateOdooTravelInvoicingSettlementsJournal}
        />
    );
}

export default withPolicyConnections(OdooTravelBillingSettlementJournalPage);
