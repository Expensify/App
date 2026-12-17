/**
 * Lets an admin choose the COUNT bank account that Consolidated Travel Billing settlements are paid from.
 */
import useOnyx from '@hooks/useOnyx';
import useTravelBillingFundID from '@hooks/useTravelBillingFundID';

import {updateCountTravelBillingSettlementsAccount} from '@libs/actions/connections/Count';
import {getTravelBillingCardSettingsKey} from '@libs/TravelBillingUtils';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';

import {isTravelBillingEnabledSelector} from '@selectors/Card';
import React from 'react';

import {getCountSettlementBankAccounts} from './CountAdvancedAccountUtils';
import CountBankAccountSelectPage from './CountBankAccountSelectPage';

function CountTravelBillingSettlementAccountPage({policy}: WithPolicyConnectionsProps) {
    const travelBillingFundID = useTravelBillingFundID(policy?.id);
    const [isTravelBillingEnabled = false] = useOnyx(getTravelBillingCardSettingsKey(travelBillingFundID), {selector: isTravelBillingEnabledSelector});
    const syncTravelInvoicingSettlements = policy?.connections?.count?.config?.sync?.syncTravelInvoicingSettlements ?? false;

    return (
        <CountBankAccountSelectPage
            policy={policy}
            settingName={CONST.COUNT_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID}
            accounts={getCountSettlementBankAccounts(policy)}
            title="workspace.count.travelBillingSettlementAccount.label"
            description="workspace.count.travelBillingSettlementAccount.description"
            displayName="CountTravelBillingSettlementAccountPage"
            shouldBeBlocked={!isTravelBillingEnabled || !syncTravelInvoicingSettlements}
            onSelectAccount={updateCountTravelBillingSettlementsAccount}
        />
    );
}

export default withPolicyConnections(CountTravelBillingSettlementAccountPage);
