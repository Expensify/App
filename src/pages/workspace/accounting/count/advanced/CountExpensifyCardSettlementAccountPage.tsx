/**
 * Lets an admin choose the COUNT bank account that Expensify Card settlements are paid from.
 */
import useExpensifyCardProgramFeeds from '@hooks/useExpensifyCardProgramFeeds';

import {updateCountSettlementsAccount} from '@libs/actions/connections/Count';
import {isExpensifyCardFullySetUp} from '@libs/CardUtils';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';

import React from 'react';

import {getCountSettlementBankAccounts} from './CountAdvancedAccountUtils';
import CountBankAccountSelectPage from './CountBankAccountSelectPage';

function CountExpensifyCardSettlementAccountPage({policy}: WithPolicyConnectionsProps) {
    const allCardSettings = useExpensifyCardProgramFeeds(policy?.id);
    const isExpensifyCardsEnabled = Object.values(allCardSettings ?? {})?.some((cardSetting) => isExpensifyCardFullySetUp(policy, cardSetting));
    const syncExpensifyCardSettlements = policy?.connections?.count?.config?.sync?.syncExpensifyCardSettlements ?? false;

    return (
        <CountBankAccountSelectPage
            policy={policy}
            settingName={CONST.COUNT_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID}
            accounts={getCountSettlementBankAccounts(policy)}
            title="workspace.count.settlementAccount.label"
            description="workspace.count.settlementAccount.description"
            displayName="CountExpensifyCardSettlementAccountPage"
            shouldBeBlocked={!isExpensifyCardsEnabled || !syncExpensifyCardSettlements}
            onSelectAccount={updateCountSettlementsAccount}
        />
    );
}

export default withPolicyConnections(CountExpensifyCardSettlementAccountPage);
