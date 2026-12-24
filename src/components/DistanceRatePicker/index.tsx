/**
 * The list of a workspace's distance rates for an expense, as the full-page rate selector and the rate pop-over show it.
 * The rate picked when the list opens is pinned to the top, so it doesn't move while the user browses.
 */
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import type {ConfirmButtonOptions} from '@components/SelectionList/types';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useInitialSelection from '@hooks/useInitialSelection';
import useLocalize from '@hooks/useLocalize';

import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import type {DistanceRateListItem} from '@libs/DistanceRequestUtils';
import moveInitialSelectionToTop from '@libs/SelectionListOrderUtils';
import {getCurrency, getRateID} from '@libs/TransactionUtils';

import type {Policy, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';

type DistanceRatePickerProps = {
    /** The workspace whose rates the list offers */
    policy: OnyxEntry<Policy>;

    /** The distance expense the rate is picked for. Its own rate is listed even when the workspace has disabled it. */
    transaction: OnyxEntry<Transaction>;

    /** The rate the list marks as picked. Without one, the list marks the workspace's default rate. */
    selectedRateID: string | undefined;

    /** Called with the rate of the row the user taps */
    onSelectRow: (customUnitRateID: string) => void;

    /**
     * Whether only rates in the expense's unit can show as picked, for a tracked expense moved to a workspace. Its
     * distance was recorded in that unit, so a rate in the other unit always counts as a change.
     */
    shouldMatchExpenseUnit?: boolean;

    /** A button under the list that saves the rate picked, for a list that saves on confirm rather than on tap */
    confirmButtonOptions?: ConfirmButtonOptions<DistanceRateListItem>;
};

function DistanceRatePicker({policy, transaction, selectedRateID, onSelectRow, shouldMatchExpenseUnit = false, confirmButtonOptions}: DistanceRatePickerProps) {
    const {translate, toLocaleDigit, localeCompare, dateFnsLocale} = useLocalize();
    const {getCurrencySymbol} = useCurrencyListActions();
    const expenseRateID = getRateID(transaction);
    const expenseUnit = transaction?.comment?.customUnit?.distanceUnit;
    const markedRateID = selectedRateID || DistanceRequestUtils.getDefaultMileageRate(policy)?.customUnitRateID;
    const rates = DistanceRequestUtils.getMileageRates(policy, false, expenseRateID);

    const options = Object.values(rates)
        .sort((a, b) => DistanceRequestUtils.compareRatesByDisplayName(a, b, localeCompare))
        .map((rate) => {
            const hasUnitMismatch = shouldMatchExpenseUnit && expenseUnit !== rate.unit;
            // The expense's own rate shows in the unit and currency the expense stored, any other in its own.
            const isExpenseRate = expenseRateID === rate.customUnitRateID && !hasUnitMismatch;
            return DistanceRequestUtils.getDistanceRateListItem({
                rate,
                unit: isExpenseRate ? DistanceRequestUtils.getDistanceUnit(transaction, rate) : rate.unit,
                currency: isExpenseRate ? getCurrency(transaction) : rate.currency,
                isSelected: markedRateID === rate.customUnitRateID && !hasUnitMismatch,
                translate,
                toLocaleDigit,
                getCurrencySymbol,
                dateFnsLocale,
            });
        });

    // Frozen for the open cycle, so picking a rate the list then refuses (over the amount limit) doesn't repin the list.
    const pinnedRateID = useInitialSelection(markedRateID, {resetOnFocus: true});
    const orderedOptions = moveInitialSelectionToTop(options, pinnedRateID ? [pinnedRateID] : []);

    return (
        <SelectionList
            data={orderedOptions}
            ListItem={SingleSelectListItem}
            onSelectRow={({value}) => onSelectRow(value ?? '')}
            confirmButtonOptions={confirmButtonOptions}
            shouldSingleExecuteRowSelect
            initiallyFocusedItemKey={pinnedRateID}
            shouldScrollToFocusedIndexOnMount={false}
            shouldUpdateFocusedIndex
        />
    );
}

export default DistanceRatePicker;
