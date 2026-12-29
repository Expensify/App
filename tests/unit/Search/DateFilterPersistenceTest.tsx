import {act, render} from '@testing-library/react-native';

import DateFilterBase from '@components/Search/FilterComponents/DateFilterBase';
import type {DateFilterBaseHandle} from '@components/Search/FilterComponents/DateFilterBase';
import SearchFilterDraftContext from '@components/Search/hooks/SearchFilterDraftContext';
import useFilterPopupSubmission from '@components/Search/hooks/useFilterPopupSubmission';

import type {AppliedSearchResult} from '@libs/AppliedSearch/types';

import CONST from '@src/CONST';

import {NavigationContainer} from '@react-navigation/native';
import React, {createRef, useImperativeHandle} from 'react';

jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@components/Search/FilterComponents/DatePresetFilterBase', () => ({
    __esModule: true,
    default: function MockDateEditor({ref}: {ref: React.Ref<unknown>}) {
        jest.requireActual<typeof React>('react').useImperativeHandle(ref, () => ({
            validate: () => true,
            getDateValues: () => ({On: '2026-12-01'}),
            setDateValueOfSelectedDateModifier: () => {},
        }));
        return null;
    },
}));

it('retains a nested date editor on failure, supports retry, and rejects completion after a newer edit', async () => {
    // Given a nested custom-date editor whose save crosses the shared persistence boundary
    const editor = createRef<DateFilterBaseHandle>();
    const finish: Array<(result: AppliedSearchResult) => void> = [];
    const onSubmit = jest.fn(
        () =>
            new Promise<AppliedSearchResult>((resolve) => {
                finish.push(resolve);
            }),
    );
    const goBack = jest.fn();
    const editRef = createRef<{markEdit: () => void}>();
    function Harness() {
        const {submit, markDraftChanged} = useFilterPopupSubmission(onSubmit, 'date');
        useImperativeHandle(editRef, () => ({markEdit: markDraftChanged}), [markDraftChanged]);
        return (
            <NavigationContainer>
                <SearchFilterDraftContext value={markDraftChanged}>
                    <DateFilterBase
                        ref={editor}
                        defaultDateValues={{On: '2026-12-01', After: undefined, Before: undefined, Range: undefined}}
                        presets={[]}
                        selectedDateModifier={CONST.SEARCH.DATE_MODIFIERS.ON}
                        onSelectDateModifier={goBack}
                        onSubmit={submit}
                        shouldShowHeader={false}
                        shouldShowActionButtons={false}
                    />
                </SearchFilterDraftContext>
            </NavigationContainer>
        );
    }
    render(<Harness />);
    act(() => {
        editor.current?.save();
    });
    expect(goBack).not.toHaveBeenCalled();
    // When persistence fails, neither the date-modifier screen nor its draft is discarded
    await act(async () => {
        finish[0]({status: 'failed', isCurrent: () => true});
    });
    expect(goBack).not.toHaveBeenCalled();
    act(() => {
        editor.current?.save();
    });
    await act(async () => {
        finish[1]({status: 'applied', isCurrent: () => true});
    });
    expect(goBack).toHaveBeenCalledWith(null);
    // Then a later submission followed by a new edit cannot navigate back on its obsolete success
    goBack.mockClear();
    act(() => {
        editor.current?.save();
        editRef.current?.markEdit();
    });
    await act(async () => {
        finish[2]({status: 'applied', isCurrent: () => true});
    });
    expect(goBack).not.toHaveBeenCalled();
});
