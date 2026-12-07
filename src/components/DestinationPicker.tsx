import useDebouncedState from '@hooks/useDebouncedState';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';

import {getHeaderMessageForNonUserList} from '@libs/OptionsListUtils';
import {getDestinationListSections} from '@libs/PerDiemRequestUtils';
import type {Destination} from '@libs/PerDiemRequestUtils';
import {getAvailablePerDiemRate} from '@libs/PolicyPerDiemUtils';
import {getPerDiemCustomUnit} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ForwardedRef} from 'react';

import React from 'react';

import type {ListItem, SelectionListWithSectionsHandle} from './SelectionList/types';

import SingleSelectListItem from './SelectionList/ListItem/SingleSelectListItem';
import SelectionListWithSections from './SelectionList/SelectionListWithSections';

type DestinationPickerProps = {
    policyID: string;
    selectedDestination?: string;
    onSubmit: (item: ListItem & {currency: string}) => void | Promise<void>;
    ref?: ForwardedRef<SelectionListWithSectionsHandle>;
};

function DestinationPicker({selectedDestination, policyID, onSubmit, ref}: DestinationPickerProps) {
    const policy = usePolicy(policyID);
    const customUnit = getPerDiemCustomUnit(policy);
    const availableRates = Object.values(customUnit?.rates ?? {})
        .map((rate) => getAvailablePerDiemRate(rate))
        .filter((rate) => rate !== undefined);
    const [policyRecentlyUsedDestinations] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_DESTINATIONS}${policyID}`);

    const {translate} = useLocalize();
    const [searchValue, debouncedSearchValue, setSearchValue] = useDebouncedState('');

    const getSelectedOptions = (): Destination[] => {
        if (!selectedDestination) {
            return [];
        }

        const selectedRate = getAvailablePerDiemRate(customUnit?.rates?.[selectedDestination]);
        if (!selectedRate?.customUnitRateID) {
            return [];
        }

        return [
            {
                rateID: selectedRate.customUnitRateID,
                name: selectedRate?.name ?? '',
                currency: selectedRate?.currency ?? CONST.CURRENCY.USD,
                isSelected: true,
            },
        ];
    };

    const selectedOptions = getSelectedOptions();

    const sections = getDestinationListSections({
        searchValue: debouncedSearchValue,
        selectedOptions,
        destinations: availableRates,
        recentlyUsedDestinations: policyRecentlyUsedDestinations,
        translate,
    });

    const destinationsCount = availableRates.length;
    const shouldShowTextInput = destinationsCount >= CONST.STANDARD_LIST_ITEM_LIMIT;

    const destinationData = sections?.at(0)?.data ?? [];
    const selectedOptionKey = destinationData.find((destination) => destination.keyForList === selectedDestination)?.keyForList;

    const textInputOptions = {
        value: searchValue,
        label: translate('common.search'),
        onChangeText: setSearchValue,
        disableAutoFocus: true,
        headerMessage: getHeaderMessageForNonUserList(translate, destinationData.length > 0, debouncedSearchValue),
    };

    return (
        <SelectionListWithSections
            shouldUseOptionRole
            ref={ref}
            sections={sections}
            shouldShowTextInput={shouldShowTextInput}
            textInputOptions={textInputOptions}
            onSelectRow={onSubmit}
            ListItem={SingleSelectListItem}
            initiallyFocusedItemKey={selectedOptionKey}
            shouldHideKeyboardOnScroll={false}
            shouldUpdateFocusedIndex
        />
    );
}

export default DestinationPicker;
