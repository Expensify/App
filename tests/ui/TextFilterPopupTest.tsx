import {act, fireEvent, render, screen} from '@testing-library/react-native';

import TextFilterPopup from '@components/Search/FilterDropdowns/TextFilterPopup';
import SearchFilterDraftContext from '@components/Search/hooks/SearchFilterDraftContext';
import useFilterPopupSubmission from '@components/Search/hooks/useFilterPopupSubmission';
import type {FilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';

import type {AppliedSearchResult} from '@libs/AppliedSearch/types';
import Growl from '@libs/Growl';

import type {SearchAdvancedFiltersForm} from '@src/types/form';
import FILTER_KEYS from '@src/types/form/SearchAdvancedFiltersForm';

import {NavigationContainer} from '@react-navigation/native';

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useResponsiveLayout', () => () => ({isSmallScreenWidth: false}));
jest.mock('@libs/Growl', () => ({__esModule: true, default: {error: jest.fn()}}));

function PersistentPopup({onSubmit, closeOverlay, isExpanded = true}: {onSubmit: FilterUpdate<Partial<SearchAdvancedFiltersForm>>; closeOverlay: () => void; isExpanded?: boolean}) {
    const {submit, markDraftChanged} = useFilterPopupSubmission(onSubmit, 'description', isExpanded);
    return (
        <NavigationContainer>
            <SearchFilterDraftContext value={markDraftChanged}>
                <TextFilterPopup
                    baseFilterKey={FILTER_KEYS.DESCRIPTION}
                    values={{description: 'Office'}}
                    label="common.description"
                    closeOverlay={closeOverlay}
                    updateFilterForm={submit}
                />
            </SearchFilterDraftContext>
        </NavigationContainer>
    );
}

function pendingWrite() {
    let finish!: (result: AppliedSearchResult) => void;
    let reject!: (error: Error) => void;
    const promise = new Promise<AppliedSearchResult>((resolve, rejectPromise) => {
        finish = resolve;
        reject = rejectPromise;
    });
    return {promise, finish, reject};
}

// The keyboard shortcut manager listens for real key events, which the test renderer never dispatches, so the Apply button's
// active Enter handler is captured to be invoked directly.
let mockEnterShortcutHandler: (() => void) | undefined;
jest.mock('@hooks/useKeyboardShortcut', () => ({
    __esModule: true,
    default: (shortcut: {shortcutKey: string}, callback: () => void, config: {isActive?: boolean} = {}) => {
        if (shortcut.shortcutKey !== 'Enter') {
            return;
        }
        mockEnterShortcutHandler = config.isActive ? callback : undefined;
    },
}));

function renderPopup(baseFilterKey: typeof FILTER_KEYS.DESCRIPTION | typeof FILTER_KEYS.TITLE) {
    const closeOverlay = jest.fn();
    const updateFilterForm = jest.fn();
    render(
        <NavigationContainer>
            <TextFilterPopup
                baseFilterKey={baseFilterKey}
                values={{[baseFilterKey]: 'Office'}}
                label="common.description"
                closeOverlay={closeOverlay}
                updateFilterForm={updateFilterForm}
            />
        </NavigationContainer>,
    );
    return {closeOverlay, updateFilterForm};
}

describe('TextFilterPopup', () => {
    beforeEach(() => {
        jest.mocked(Growl.error).mockClear();
    });

    it('retains the popup and draft on persistence failure and allows an unchanged retry', async () => {
        // Given an edited popup with deferred persistence
        const first = pendingWrite();
        const retry = pendingWrite();
        const submit = jest.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(retry.promise);
        const close = jest.fn();
        render(
            <PersistentPopup
                onSubmit={submit}
                closeOverlay={close}
            />,
        );
        fireEvent.changeText(screen.getByLabelText('common.description'), 'Retained draft');
        fireEvent.press(screen.getByText('common.apply'));
        expect(close).not.toHaveBeenCalled();
        // When storage fails, the editor remains usable and the existing generic error is shown
        await act(async () => {
            first.reject(new Error('Quota exceeded'));
        });
        expect(close).not.toHaveBeenCalled();
        expect(screen.getByLabelText('common.description')).toHaveProp('value', 'Retained draft');
        expect(Growl.error).toHaveBeenCalledTimes(1);
        // Then explicitly retrying the unchanged draft can succeed and close only after persistence
        fireEvent.press(screen.getByText('common.apply'));
        expect(submit).toHaveBeenCalledTimes(2);
        await act(async () => {
            retry.finish({status: 'applied', isCurrent: () => true});
        });
        expect(close).toHaveBeenCalledTimes(1);
    });

    it.each(['edit', 'close-reopen', 'unmount'] as const)('ignores completion after %s', async (change) => {
        // Given a pending submission in a popup whose contents may remain mounted
        const pending = pendingWrite();
        const submit = jest.fn(() => pending.promise);
        const close = jest.fn();
        const popup = render(
            <PersistentPopup
                onSubmit={submit}
                closeOverlay={close}
            />,
        );
        fireEvent.press(screen.getByText('common.apply'));
        // When a new edit or popup lifetime supersedes it
        if (change === 'edit') {
            fireEvent.changeText(screen.getByLabelText('common.description'), 'Changed');
            fireEvent.changeText(screen.getByLabelText('common.description'), 'Office');
        } else if (change === 'close-reopen') {
            popup.rerender(
                <PersistentPopup
                    onSubmit={submit}
                    closeOverlay={close}
                    isExpanded={false}
                />,
            );
            popup.rerender(
                <PersistentPopup
                    onSubmit={submit}
                    closeOverlay={close}
                />,
            );
        } else {
            popup.unmount();
        }
        await act(async () => {
            pending.finish({status: 'applied', isCurrent: () => true});
        });
        // Then stale success cannot close, toggle or reopen another popup lifetime
        expect(close).not.toHaveBeenCalled();
    });

    it('ignores an obsolete failure after a newer edited submission succeeds', async () => {
        // Given two edited submissions whose storage completions can arrive in reverse order
        const first = pendingWrite();
        const second = pendingWrite();
        const submit = jest.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
        const close = jest.fn();
        render(
            <PersistentPopup
                onSubmit={submit}
                closeOverlay={close}
            />,
        );
        fireEvent.press(screen.getByText('common.apply'));
        fireEvent.changeText(screen.getByLabelText('common.description'), 'New draft');
        fireEvent.press(screen.getByText('common.apply'));
        // When the newer attempt succeeds and the older one then fails
        await act(async () => {
            second.finish({status: 'applied', isCurrent: () => true});
        });
        await act(async () => {
            first.reject(new Error('Obsolete failure'));
        });
        // Then only the newest submission closes and stale error feedback is suppressed
        expect(close).toHaveBeenCalledTimes(1);
        expect(Growl.error).not.toHaveBeenCalled();
    });
    it.each([FILTER_KEYS.DESCRIPTION, FILTER_KEYS.TITLE])('applies the %s text filter without Merchant fields', (baseFilterKey) => {
        const closeOverlay = jest.fn();
        const updateFilterForm = jest.fn();
        render(
            <NavigationContainer>
                <TextFilterPopup
                    baseFilterKey={baseFilterKey}
                    values={{[baseFilterKey]: 'Office'}}
                    label="common.description"
                    closeOverlay={closeOverlay}
                    updateFilterForm={updateFilterForm}
                />
            </NavigationContainer>,
        );

        expect(screen.queryByText('search.filters.merchant.matchType')).not.toBeOnTheScreen();
        fireEvent.changeText(screen.getByLabelText('common.description'), 'Supplies');
        expect(screen.queryByText('search.filters.filterType.is.negative')).not.toBeOnTheScreen();
        fireEvent.press(screen.getByText('common.apply'));

        expect(updateFilterForm).toHaveBeenCalledWith({
            [baseFilterKey]: 'Supplies',
            [`${baseFilterKey}Not`]: undefined,
        });
        expect(closeOverlay).toHaveBeenCalledTimes(1);
    });

    it.each([FILTER_KEYS.DESCRIPTION, FILTER_KEYS.TITLE])('applies the %s text filter when Enter is pressed outside the text field', (baseFilterKey) => {
        // Given an open text filter popup whose growing input is not focused
        mockEnterShortcutHandler = undefined;
        const {closeOverlay, updateFilterForm} = renderPopup(baseFilterKey);

        // When Enter is pressed
        act(() => mockEnterShortcutHandler?.());

        // Then the filter is applied, as it is for single-line filters
        expect(updateFilterForm).toHaveBeenCalledWith({
            [baseFilterKey]: 'Office',
            [`${baseFilterKey}Not`]: undefined,
        });
        expect(closeOverlay).toHaveBeenCalledTimes(1);
    });

    it('applies the filter once when one Enter reaches both the text field and the Enter shortcut', () => {
        // Given an open text filter popup
        const {closeOverlay, updateFilterForm} = renderPopup(FILTER_KEYS.DESCRIPTION);

        // When a hardware Enter in the text field submits it and also reaches the popup's Enter shortcut
        fireEvent(screen.getByLabelText('common.description'), 'submitEditing');
        act(() => mockEnterShortcutHandler?.());

        // Then the filter is applied only once
        expect(updateFilterForm).toHaveBeenCalledTimes(1);
        expect(closeOverlay).toHaveBeenCalledTimes(1);
    });
});
