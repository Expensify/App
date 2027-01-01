/** Lets an admin pick the Odoo bank journal that Expensify Card settlements are recorded in. */
import useExpensifyCardProgramFeeds from '@hooks/useExpensifyCardProgramFeeds';

import {updateOdooSettlementsJournal} from '@libs/actions/connections/Odoo';
import {isExpensifyCardFullySetUp} from '@libs/CardUtils';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';

import React from 'react';

import OdooBankJournalSelector from './OdooBankJournalSelector';

function OdooExpensifyCardSettlementJournalPage({policy}: WithPolicyConnectionsProps) {
    const allCardSettings = useExpensifyCardProgramFeeds(policy?.id);
    const isExpensifyCardsEnabled = Object.values(allCardSettings ?? {}).some((cardSetting) => isExpensifyCardFullySetUp(policy, cardSetting));
    const syncExpensifyCardSettlements = policy?.connections?.odoo?.config?.sync?.syncExpensifyCardSettlements ?? false;

    return (
        <OdooBankJournalSelector
            policy={policy}
            settingName={CONST.ODOO_CONFIG.SETTLEMENTS_JOURNAL_ID}
            displayName="OdooExpensifyCardSettlementJournalPage"
            title="workspace.odoo.settlementJournal.label"
            description="workspace.odoo.settlementJournal.description"
            shouldBeBlocked={!isExpensifyCardsEnabled || !syncExpensifyCardSettlements}
            currency={CONST.CURRENCY.USD}
            onSelectJournal={updateOdooSettlementsJournal}
        />
    );
}

export default withPolicyConnections(OdooExpensifyCardSettlementJournalPage);
