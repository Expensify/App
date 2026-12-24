/**
 * The Expensify Card settlement account picker that the integrations' Advanced pages share. It blocks the page until
 * the workspace has an Expensify Card program and the integration syncs card settlements.
 */
import type {AccountSelectionScreenProps} from '@components/accounting/AccountSelectionScreen';
import AccountSelectionScreen from '@components/accounting/AccountSelectionScreen';

import useExpensifyCardFeeds from '@hooks/useExpensifyCardFeeds';

import {hasUSExpensifyCardProgram} from '@libs/AccountingSettlementStreamUtils';
import {isExpensifyCardFullySetUp} from '@libs/CardUtils';

import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';

type ExpensifyCardSettlementAccountSelectorProps = Omit<AccountSelectionScreenProps, 'policyID' | 'shouldBeBlocked'> & {
    policy: OnyxEntry<Policy>;

    /** The integration's syncExpensifyCardSettlements setting, resolved to its own default when unset */
    isSyncEnabled: boolean;

    /**
     * Require a US card program instead of any fully set up one, because settlements are paid in USD. Only Rillet and
     * DualEntry check this today; the others still accept any card program.
     */
    shouldRequireUSCardProgram?: boolean;
};

function ExpensifyCardSettlementAccountSelector({policy, isSyncEnabled, shouldRequireUSCardProgram = false, ...accountSelectionScreenProps}: ExpensifyCardSettlementAccountSelectorProps) {
    const allCardSettings = useExpensifyCardFeeds(policy?.id);
    const hasCardProgram = shouldRequireUSCardProgram
        ? hasUSExpensifyCardProgram(policy?.areExpensifyCardsEnabled, allCardSettings)
        : Object.values(allCardSettings ?? {}).some((cardSetting) => isExpensifyCardFullySetUp(policy, cardSetting));

    return (
        <AccountSelectionScreen
            {...accountSelectionScreenProps}
            policyID={policy?.id}
            shouldBeBlocked={!hasCardProgram || !isSyncEnabled}
        />
    );
}

export default ExpensifyCardSettlementAccountSelector;
