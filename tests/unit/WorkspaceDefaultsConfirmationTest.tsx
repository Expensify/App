/** Workspace defaults must remain local until the user confirms them. */
import {act, render} from '@testing-library/react-native';

import SelectionList from '@components/SelectionList';
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';
import TaxPicker from '@components/TaxPicker';
import UnitPicker from '@components/UnitPicker';

import {getTaxRatesSection} from '@libs/TaxOptionsListUtils';

import CONST from '@src/CONST';

import React from 'react';

jest.mock('@components/SelectionList', () => jest.fn(() => null));
jest.mock('@components/SelectionList/SelectionListWithSections', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItem/SingleSelectListItem', () => () => null);
jest.mock('@hooks/useOnyx', () => ({__esModule: true, default: () => [undefined]}));
jest.mock('@hooks/useAutoFocusInput', () => ({__esModule: true, default: () => ({inputCallbackRef: jest.fn()})}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key, localeCompare: (a: string, b: string) => a.localeCompare(b)})}));
jest.mock('@libs/TaxOptionsListUtils', () => ({getTaxRatesSection: jest.fn()}));

describe('workspace default confirmation', () => {
    it('keeps unit changes local until Save and disables unchanged confirmation', () => {
        // Given a distance default with miles saved.
        const onOptionSelected = jest.fn();
        render(
            <UnitPicker
                defaultValue={CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES}
                onOptionSelected={onOptionSelected}
                shouldRequireConfirmation
            />,
        );
        const props = jest.mocked(SelectionList).mock.lastCall?.[0];
        const row = props?.data.find((item) => !item.isSelected);
        if (!props || !row) {
            throw new Error('Expected another unit');
        }
        expect(props.confirmButtonOptions?.isDisabled).toBe(true);
        // When the unit is changed locally and then confirmed.
        act(() => props.onSelectRow(row));
        expect(onOptionSelected).not.toHaveBeenCalled();
        act(() => jest.mocked(SelectionList).mock.lastCall?.[0].confirmButtonOptions?.onConfirm?.());
        // Then only confirmation commits the selected unit.
        expect(onOptionSelected).toHaveBeenCalledWith(expect.objectContaining({value: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS}));
    });

    it('resolves a searched tax by stable code instead of its filtered row index', () => {
        // Given tax options whose generated list keys depend on the filtered index.
        jest.mocked(getTaxRatesSection).mockImplementation(({searchValue}) => [
            {
                title: '',
                sectionIndex: 0,
                data: searchValue
                    ? [{code: 'B', keyForList: 'VAT-0', searchText: 'B', text: 'B', isSelected: false}]
                    : [
                          {code: 'A', keyForList: 'A-0', searchText: 'A', text: 'A', isSelected: true},
                          {code: 'B', keyForList: 'VAT-1', searchText: 'B', text: 'B', isSelected: false},
                      ],
            },
        ]);
        const onSubmit = jest.fn();
        const onDismiss = jest.fn();
        render(
            <TaxPicker
                onSubmit={onSubmit}
                onDismiss={onDismiss}
                shouldRequireConfirmation
            />,
        );
        act(() => jest.mocked(SelectionListWithSections).mock.lastCall?.[0].textInputOptions?.onChangeText?.('B'));
        const props = jest.mocked(SelectionListWithSections).mock.lastCall?.[0];
        const row = props?.sections.flatMap((section) => section.data).find((item) => item.keyForList === 'B');
        if (!props || !row) {
            throw new Error('Expected searched tax');
        }
        // When a filtered tax is selected, no mutation or dismissal occurs before Save.
        act(() => props.onSelectRow(row));
        expect(onSubmit).not.toHaveBeenCalled();
        expect(onDismiss).not.toHaveBeenCalled();
        act(() => jest.mocked(SelectionListWithSections).mock.lastCall?.[0].confirmButtonOptions?.onConfirm?.());
        // Then the unfiltered, current tax is committed even though its former index differs.
        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({code: 'B'}), false);
    });
});
