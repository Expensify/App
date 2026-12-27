import type {SelectorType} from '@components/SelectionScreen';

import useOnyx from '@hooks/useOnyx';
import useTravelBillingFundID from '@hooks/useTravelBillingFundID';

import {clearBusinessCentralErrorField, updateBusinessCentralTravelBillingPayableAccount} from '@libs/actions/connections/BusinessCentral';
import {getCardSettings} from '@libs/CardUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import {settingsPendingAction} from '@libs/PolicyUtils';
import {getIsTravelBillingEnabled, getTravelBillingCardSettingsKey} from '@libs/TravelBillingUtils';

import Navigation from '@navigation/Navigation';

import TravelBillingPayableAccountSelectPage from '@pages/workspace/accounting/common/TravelBillingPayableAccountSelectPage';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

function BusinessCentralTravelBillingPayableAccountPage({policy}: WithPolicyConnectionsProps) {
    const policyID = policy?.id ?? String(CONST.DEFAULT_NUMBER_ID);
    const businessCentralConfig = policy?.connections?.businessCentral?.config;
    const travelInvoicingPayableAccountID = businessCentralConfig?.export?.travelInvoicingPayableAccountID;
    const backPath = ROUTES.POLICY_ACCOUNTING_BUSINESS_CENTRAL_ADVANCED.getRoute(policyID);

    const travelBillingFundID = useTravelBillingFundID(policyID);
    const [cardSettings] = useOnyx(getTravelBillingCardSettingsKey(travelBillingFundID));
    const travelSettings = getCardSettings(cardSettings, CONST.TRAVEL.PROGRAM_TRAVEL_US);
    const isTravelBillingEnabled = getIsTravelBillingEnabled(travelSettings);
    const syncTravelInvoicingSettlements = businessCentralConfig?.sync?.syncTravelInvoicingSettlements ?? false;
    const shouldBeBlocked = !isTravelBillingEnabled || !syncTravelInvoicingSettlements;

    const data: Array<SelectorType<string>> =
        policy?.connections?.businessCentral?.data?.bankAccounts?.map((bankAccount) => ({
            value: bankAccount.id,
            text: `${bankAccount.number} ${bankAccount.name}`,
            keyForList: bankAccount.id,
            isSelected: travelInvoicingPayableAccountID === bankAccount.id,
        })) ?? [];

    const setPayableAccount = (item: SelectorType<string>) => {
        if (item.value !== travelInvoicingPayableAccountID) {
            updateBusinessCentralTravelBillingPayableAccount(policyID, item.value, travelInvoicingPayableAccountID);
        }
        Navigation.goBack(backPath);
    };

    return (
        <TravelBillingPayableAccountSelectPage
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            shouldBeBlocked={shouldBeBlocked}
            title="workspace.businessCentral.advanced.travelBillingPayableAccount.label"
            displayName="BusinessCentralTravelBillingPayableAccountSelectPage"
            data={data}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL}
            emptyStateTitle="workspace.businessCentral.noBankAccountsFound"
            emptyStateSubtitle="workspace.businessCentral.noBankAccountsFoundDescription"
            onSelect={setPayableAccount}
            onBack={() => Navigation.goBack(backPath)}
            pendingAction={settingsPendingAction([CONST.BUSINESS_CENTRAL_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT_ID], businessCentralConfig?.pendingFields)}
            errors={getLatestErrorField(businessCentralConfig, CONST.BUSINESS_CENTRAL_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT_ID)}
            onClose={() => clearBusinessCentralErrorField(policyID, CONST.BUSINESS_CENTRAL_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT_ID)}
        />
    );
}

export default withPolicyConnections(BusinessCentralTravelBillingPayableAccountPage);
