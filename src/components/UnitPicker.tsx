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
};

const units = [CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES];

function UnitPicker({defaultValue, onOptionSelected}: UnitPickerProps) {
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
            data={draft.data}
            ListItem={SingleSelectListItem}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedItemKey={unitOptions.find((unit) => unit.isSelected)?.keyForList}
            addBottomSafeAreaPadding
        />
    );
}

export default UnitPicker;

export type {UnitItemType};
