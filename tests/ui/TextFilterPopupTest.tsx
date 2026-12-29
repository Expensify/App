import {act, fireEvent, render, screen} from '@testing-library/react-native';

import TextFilterPopup from '@components/Search/FilterDropdowns/TextFilterPopup';

import FILTER_KEYS from '@src/types/form/SearchAdvancedFiltersForm';

import {NavigationContainer} from '@react-navigation/native';

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useResponsiveLayout', () => () => ({isSmallScreenWidth: false}));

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
