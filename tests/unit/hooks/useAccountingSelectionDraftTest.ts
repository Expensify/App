import {act, renderHook} from '@testing-library/react-native';

import type {SelectorType} from '@components/SelectionScreen';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';

jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));

const SAVED: SelectorType = {keyForList: 'saved', value: 'id-1', isSelected: true};
const NEXT: SelectorType = {keyForList: '', value: '', isSelected: false};

describe('useAccountingSelectionDraft', () => {
    it('requires an explicit choice before applying semantic dirty checks to an unchanged row key', () => {
        // Given: the checked row is a program default that still has an explicit override to clear.
        const option = {...SAVED, value: ''};
        const onSave = jest.fn<void, [SelectorType]>();
        const {result} = renderHook(() => useAccountingSelectionDraft([option], onSave, [option], (row) => row.value === ''));
        expect(result.current.confirmButtonOptions.isDisabled).toBe(true);
        // When: the admin explicitly selects that same row and confirms it twice.
        act(() => result.current.selectRow(option));
        expect(result.current.confirmButtonOptions.isDisabled).toBe(false);
        act(() => result.current.confirmButtonOptions.onConfirm());
        act(() => result.current.confirmButtonOptions.onConfirm());
        // Then: semantic clearing is possible without losing duplicate-submission protection.
        expect(onSave).toHaveBeenCalledTimes(1);
        expect(onSave.mock.calls[0][0]).toBe(option);
    });

    it('still rejects unavailable choices when a semantic dirty predicate would allow them', () => {
        // Given: a selected row becomes disabled before Save.
        const onSave = jest.fn();
        const {result} = renderHook(() => useAccountingSelectionDraft([{...SAVED, isDisabled: true}], onSave, [{...SAVED, isDisabled: true}], () => true));
        // When: selection and confirmation are attempted.
        act(() => result.current.selectRow(SAVED));
        act(() => result.current.confirmButtonOptions.onConfirm());
        // Then: semantic dirty checking cannot bypass row eligibility.
        expect(result.current.confirmButtonOptions.isDisabled).toBe(true);
        expect(onSave).not.toHaveBeenCalled();
    });

    it('uses the full dataset to save a staged row hidden by search', () => {
        // Given: a clearing choice has been staged using an empty-string row key.
        const onSave = jest.fn<void, [SelectorType]>();
        const {result, rerender} = renderHook(({visible, all}) => useAccountingSelectionDraft(visible, onSave, all), {
            initialProps: {visible: [SAVED, NEXT], all: [SAVED, NEXT]},
        });
        act(() => result.current.selectRow(NEXT));

        // When: search hides that row and new data updates its original object before Save.
        const updated = {...NEXT, text: 'Updated'};
        rerender({visible: [SAVED], all: [SAVED, updated]});
        act(() => result.current.confirmButtonOptions.onConfirm());

        // Then: the latest original row is passed intact, despite the search filter.
        expect(onSave.mock.calls[0][0]).toBe(updated);
        expect(SAVED.isSelected).toBe(true);
    });

    it('lets Save be pressed again after an asynchronous save resolves to false', async () => {
        // Given a save that is decided later, like a warning the admin can cancel
        const results = [false, undefined];
        const onSave = jest.fn<Promise<boolean | void>, [SelectorType]>(() => Promise.resolve(results.shift()));
        const {result} = renderHook(() => useAccountingSelectionDraft([SAVED, NEXT], onSave));
        act(() => result.current.selectRow(NEXT));

        // When Save is pressed twice before the first save is decided
        act(() => result.current.confirmButtonOptions.onConfirm());
        act(() => result.current.confirmButtonOptions.onConfirm());

        // Then only one save is started
        expect(onSave).toHaveBeenCalledTimes(1);

        // When that save resolves to false and Save is pressed again
        await act(async () => {
            await Promise.resolve();
        });
        act(() => result.current.confirmButtonOptions.onConfirm());

        // Then the save runs again with the marked row
        expect(onSave).toHaveBeenCalledTimes(2);
        expect(onSave.mock.calls[1][0]).toBe(NEXT);

        // When the second save goes through and Save is pressed once more
        await act(async () => {
            await Promise.resolve();
        });
        act(() => result.current.confirmButtonOptions.onConfirm());

        // Then nothing more is saved
        expect(onSave).toHaveBeenCalledTimes(2);
    });

    it('follows asynchronous saved data until a choice is staged', () => {
        // Given: options initially have not loaded.
        const onSave = jest.fn();
        const emptyData: SelectorType[] = [];
        const {result, rerender} = renderHook(({data}: {data: SelectorType[]}) => useAccountingSelectionDraft(data, onSave), {initialProps: {data: emptyData}});
        expect(result.current.confirmButtonOptions.showButton).toBe(false);

        // When: options arrive, first without and then with a persisted choice.
        rerender({data: [{...SAVED, isSelected: false}, NEXT]});
        expect(result.current.data.some((row) => row.isSelected)).toBe(false);
        rerender({data: [SAVED, NEXT]});

        // Then: no default is invented and the saved choice is reflected without a write.
        expect(result.current.data[0].isSelected).toBe(true);
        expect(result.current.confirmButtonOptions.isDisabled).toBe(true);
        expect(onSave).not.toHaveBeenCalled();
    });

    it.each([{isDisabled: true}, {isInteractive: false}, undefined])('rejects a staged row that becomes unavailable: %j', (flags) => {
        // Given: a selectable row is staged.
        const onSave = jest.fn();
        const {result, rerender} = renderHook(({data}) => useAccountingSelectionDraft(data, onSave), {initialProps: {data: [SAVED, NEXT]}});
        act(() => result.current.selectRow(NEXT));

        // When: it is removed or disabled before confirmation.
        rerender({data: flags ? [SAVED, {...NEXT, ...flags}] : [SAVED]});
        act(() => result.current.confirmButtonOptions.onConfirm());

        // Then: no stale or forbidden choice is written.
        expect(result.current.confirmButtonOptions.isDisabled).toBe(true);
        expect(onSave).not.toHaveBeenCalled();
    });

    it('retains the draft after validation fails and guards duplicate successful submissions', () => {
        // Given: validation initially refuses the staged option.
        const onSave = jest
            .fn(() => false)
            .mockReturnValueOnce(false)
            .mockReturnValue(true);
        const {result} = renderHook(() => useAccountingSelectionDraft([SAVED, NEXT], onSave));
        act(() => result.current.selectRow(NEXT));

        // When: Save fails, is retried successfully, and then is tapped again during navigation.
        act(() => result.current.confirmButtonOptions.onConfirm());
        act(() => result.current.confirmButtonOptions.onConfirm());
        act(() => result.current.confirmButtonOptions.onConfirm());

        // Then: the failed attempt did not lose the draft and only one successful submission occurs.
        expect(onSave).toHaveBeenCalledTimes(2);
        expect(result.current.data[1].isSelected).toBe(true);
    });
});
