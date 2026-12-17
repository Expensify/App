/**
 * Lets an admin choose the COUNT account that Consolidated Travel Billing charges are payable to. It has no default,
 * so the travel settlement sync waits until an admin picks one.
 */
import type {SelectorType} from '@components/SelectionScreen';

import useOnyx from '@hooks/useOnyx';
import useTravelBillingFundID from '@hooks/useTravelBillingFundID';

import {clearCountErrorField, updateCountTravelBillingPayableAccount} from '@libs/actions/connections/Count';
import {getLatestErrorField} from '@libs/ErrorUtils';
import {settingsPendingAction} from '@libs/PolicyUtils';
import {getTravelBillingCardSettingsKey} from '@libs/TravelBillingUtils';

import Navigation from '@navigation/Navigation';

import TravelBillingPayableAccountSelectPage from '@pages/workspace/accounting/common/TravelBillingPayableAccountSelectPage';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import {isTravelBillingEnabledSelector} from '@selectors/Card';
import React from 'react';

import {getCountTravelBillingPayableAccounts} from './CountAdvancedAccountUtils';

function CountTravelBillingPayableAccountPage({policy}: WithPolicyConnectionsProps) {
    const policyID = policy?.id ?? String(CONST.DEFAULT_NUMBER_ID);
    const countConfig = policy?.connections?.count?.config;
    const travelInvoicingPayableAccountID = countConfig?.export?.travelInvoicingPayableAccountID;
    const backPath = ROUTES.POLICY_ACCOUNTING_COUNT_ADVANCED.getRoute(policyID);

    const travelBillingFundID = useTravelBillingFundID(policyID);
    const [isTravelBillingEnabled = false] = useOnyx(getTravelBillingCardSettingsKey(travelBillingFundID), {selector: isTravelBillingEnabledSelector});
    const syncTravelInvoicingSettlements = countConfig?.sync?.syncTravelInvoicingSettlements ?? false;

    const data: Array<SelectorType<string>> = getCountTravelBillingPayableAccounts(policy).map((accountItem) => ({
        value: accountItem.id,
        text: accountItem.name,
        keyForList: accountItem.id,
        isSelected: travelInvoicingPayableAccountID === accountItem.id,
    }));

    const selectPayableAccount = (item: SelectorType<string>) => {
        if (item.value !== travelInvoicingPayableAccountID) {
            updateCountTravelBillingPayableAccount(policyID, item.value, travelInvoicingPayableAccountID);
        }
        Navigation.goBack(backPath);
    };

    return (
        <TravelBillingPayableAccountSelectPage
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            shouldBeBlocked={!isTravelBillingEnabled || !syncTravelInvoicingSettlements}
            title="workspace.count.travelBillingPayableAccount.label"
            displayName="CountTravelBillingPayableAccountPage"
            data={data}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.COUNT}
            emptyStateTitle="workspace.count.noAccountsFound"
            emptyStateSubtitle="workspace.count.noPayableAccountsFoundDescription"
            onSelect={selectPayableAccount}
            onBack={() => Navigation.goBack(backPath)}
            pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT_ID], countConfig?.pendingFields)}
            errors={getLatestErrorField(countConfig, CONST.COUNT_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT_ID)}
            onClose={() => clearCountErrorField(policyID, CONST.COUNT_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT_ID)}
        />
    );
}

export default withPolicyConnections(CountTravelBillingPayableAccountPage);
