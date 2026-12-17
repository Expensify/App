/**
 * Lets an admin pick the Odoo liability account that Consolidated Travel Billing amounts owed are recorded in.
 * It lists credit card and current liability accounts.
 */
import type {SelectorType} from '@components/SelectionScreen';

import useOnyx from '@hooks/useOnyx';
import useTravelBillingFundID from '@hooks/useTravelBillingFundID';

import {clearOdooErrorField, updateOdooTravelInvoicingPayableAccount} from '@libs/actions/connections/Odoo';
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

function OdooTravelBillingPayableAccountPage({policy}: WithPolicyConnectionsProps) {
    const policyID = policy?.id ?? String(CONST.DEFAULT_NUMBER_ID);
    const odooConfig = policy?.connections?.odoo?.config;
    const travelInvoicingPayableAccountID = odooConfig?.export?.travelInvoicingPayableAccountID;
    const backPath = ROUTES.POLICY_ACCOUNTING_ODOO_ADVANCED.getRoute(policyID);

    const travelBillingFundID = useTravelBillingFundID(policyID);
    const [cardSettings] = useOnyx(getTravelBillingCardSettingsKey(travelBillingFundID));
    const isTravelBillingEnabled = getIsTravelBillingEnabled(getCardSettings(cardSettings, CONST.TRAVEL.PROGRAM_TRAVEL_US));
    const syncTravelInvoicingSettlements = odooConfig?.sync?.syncTravelInvoicingSettlements ?? false;
    const shouldBeBlocked = !isTravelBillingEnabled || !syncTravelInvoicingSettlements;

    const data: Array<SelectorType<string>> = (policy?.connections?.odoo?.data?.accounts ?? [])
        .filter((account) => account.type === CONST.ODOO_ACCOUNT_TYPE.CREDIT_CARD || account.type === CONST.ODOO_ACCOUNT_TYPE.CURRENT_LIABILITIES)
        .map((account) => ({
            value: account.id,
            text: account.displayName,
            keyForList: account.id,
            isSelected: travelInvoicingPayableAccountID === account.id,
        }));

    const setPayableAccount = (item: SelectorType<string>) => {
        if (item.value !== travelInvoicingPayableAccountID) {
            updateOdooTravelInvoicingPayableAccount(policyID, item.value, travelInvoicingPayableAccountID);
        }
        Navigation.goBack(backPath);
    };

    return (
        <TravelBillingPayableAccountSelectPage
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            shouldBeBlocked={shouldBeBlocked}
            title="workspace.odoo.travelBillingPayableAccount.label"
            displayName="OdooTravelBillingPayableAccountPage"
            data={data}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
            emptyStateTitle="workspace.odoo.noAccountsFound"
            emptyStateSubtitle="workspace.odoo.noAccountsFoundDescription"
            onSelect={setPayableAccount}
            onBack={() => Navigation.goBack(backPath)}
            pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.TRAVEL_INVOICING_PAYABLE_ACCOUNT_ID], odooConfig?.pendingFields)}
            errors={getLatestErrorField(odooConfig, CONST.ODOO_CONFIG.TRAVEL_INVOICING_PAYABLE_ACCOUNT_ID)}
            onClose={() => clearOdooErrorField(policyID, CONST.ODOO_CONFIG.TRAVEL_INVOICING_PAYABLE_ACCOUNT_ID)}
        />
    );
}

export default withPolicyConnections(OdooTravelBillingPayableAccountPage);
