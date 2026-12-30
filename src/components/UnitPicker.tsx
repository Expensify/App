import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useLocalize from '@hooks/useLocalize';

import {getUnitTranslationKey} from '@libs/WorkspaceDisplayUtils';

import CONST from '@src/CONST';
import type {Unit} from '@src/types/onyx/Policy';

import {Str} from 'expensify-common';
import React from 'react';

import SelectionList from './SelectionList';
import SingleSelectListItem from './SelectionList/ListItem/SingleSelectListItem';

type UnitItemType = {
    value: Unit;
    text: string;
    keyForList: string;
    isSelected: boolean;
};

type UnitPickerProps = {
    defaultValue?: Unit;
    onOptionSelected: (unit: UnitItemType) => void;
    shouldRequireConfirmation?: boolean;
};

const units = [CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES];

function UnitPicker({defaultValue, onOptionSelected, shouldRequireConfirmation = false}: UnitPickerProps) {
    const {translate} = useLocalize();

    const unitOptions = units.map((unit) => ({
        value: unit as Unit,
        text: Str.recapitalize(translate(getUnitTranslationKey(unit))),
        keyForList: unit,
        isSelected: defaultValue === unit,
    }));
    const draft = useAccountingSelectionDraft(unitOptions, onOptionSelected);

    return (
        <SelectionList
            data={shouldRequireConfirmation ? draft.data : unitOptions}
            ListItem={SingleSelectListItem}
            onSelectRow={shouldRequireConfirmation ? draft.selectRow : onOptionSelected}
            confirmButtonOptions={shouldRequireConfirmation ? draft.confirmButtonOptions : undefined}
            initiallyFocusedItemKey={unitOptions.find((unit) => unit.isSelected)?.keyForList}
        />
    );
}

export default UnitPicker;

export type {UnitItemType};
