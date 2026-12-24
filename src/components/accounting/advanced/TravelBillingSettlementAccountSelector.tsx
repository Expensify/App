/**
 * The Consolidated Travel Billing settlement account picker that the integrations' Advanced pages share. It blocks the
 * page until the workspace's US travel program has Consolidated Travel Billing on and the integration syncs travel
 * billing settlements.
 */
import type {AccountSelectionScreenProps} from '@components/accounting/AccountSelectionScreen';
import AccountSelectionScreen from '@components/accounting/AccountSelectionScreen';

import useOnyx from '@hooks/useOnyx';
import useTravelBillingFundID from '@hooks/useTravelBillingFundID';

import {getTravelBillingCardSettingsKey} from '@libs/TravelBillingUtils';

import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {isTravelBillingEnabledSelector} from '@selectors/Card';
import React from 'react';

type TravelBillingSettlementAccountSelectorProps = Omit<AccountSelectionScreenProps, 'policyID' | 'shouldBeBlocked'> & {
    policy: OnyxEntry<Policy>;

    /** The integration's syncTravelInvoicingSettlements setting, resolved to its own default when unset */
    isSyncEnabled: boolean;
};

function TravelBillingSettlementAccountSelector({policy, isSyncEnabled, ...accountSelectionScreenProps}: TravelBillingSettlementAccountSelectorProps) {
    const travelBillingFundID = useTravelBillingFundID(policy?.id);
    const [isTravelBillingEnabled = false] = useOnyx(getTravelBillingCardSettingsKey(travelBillingFundID), {selector: isTravelBillingEnabledSelector});

    return (
        <AccountSelectionScreen
            {...accountSelectionScreenProps}
            policyID={policy?.id}
            shouldBeBlocked={!isTravelBillingEnabled || !isSyncEnabled}
        />
    );
}

export default TravelBillingSettlementAccountSelector;
