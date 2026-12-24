import {fireEvent, render, screen} from '@testing-library/react-native';

import ListItemComposed from '@components/SelectionList/ListItemComposed';
import {ListItemOptionRoleContext, useListItemBackgroundColor, useListItemHovered} from '@components/SelectionList/ListItemContext';

import useHover from '@hooks/useHover';

// The expected colors come straight from the default theme, which is what the row's styles resolve to outside a ThemeProvider.
// eslint-disable-next-line no-restricted-imports
import {defaultTheme} from '@styles/theme';

import CONST from '@src/CONST';

import {View} from 'react-native';

jest.mock('@hooks/useHover', () => jest.fn());

const mockedUseHover = jest.mocked(useHover);

function HoverProbe() {
    const isHovered = useListItemHovered();
    return <View testID={`hovered-${isHovered}`} />;
}

const RESTING = defaultTheme.highlightBG;
const SELECTED = defaultTheme.activeComponentBG;
const HOVER = defaultTheme.hoverComponentBG;

type RowState = {
    isSelected?: boolean;
    isHovered?: boolean;
    isFocused?: boolean;
    isDisabled?: boolean;
    isInteractive?: boolean;
};

function BackgroundProbe() {
    const backgroundColor = useListItemBackgroundColor();
    return <View testID={`background-${String(backgroundColor)}`} />;
}

/** Renders a row colored like a Search row: its wrapper shows the resting or selected color, the pressable only the selected one. */
function renderSearchLikeRow({isSelected = false, isHovered = false, isFocused = false, isDisabled = false, isInteractive = true}: RowState) {
    mockedUseHover.mockReturnValue({hovered: isHovered, deviceHasHoverSupport: true, bind: {onMouseEnter: jest.fn(), onMouseLeave: jest.fn()}});
    render(
        <ListItemComposed
            item={{keyForList: '1', isDisabled, isInteractive}}
            isSelected={isSelected}
            isFocused={isFocused}
            onSelectRow={() => {}}
            shouldShowTooltip={false}
            pressableStyle={[{backgroundColor: 'transparent'}, isSelected && {backgroundColor: SELECTED}]}
            pressableWrapperStyle={{backgroundColor: isSelected ? SELECTED : RESTING}}
            hoverStyle={isSelected && {backgroundColor: SELECTED}}
        >
            <BackgroundProbe />
        </ListItemComposed>,
    );
}

describe('ListItemPressable', () => {
    beforeEach(() => {
        mockedUseHover.mockReturnValue({hovered: false, deviceHasHoverSupport: true, bind: {onMouseEnter: jest.fn(), onMouseLeave: jest.fn()}});
    });

    it('hover should work correctly', () => {
        const mouseEnterMock = jest.fn();
        const mouseLeaveMock = jest.fn();
        mockedUseHover.mockReturnValue({
            hovered: false,
            deviceHasHoverSupport: true,
            bind: {
                onMouseEnter: mouseEnterMock,
                onMouseLeave: mouseLeaveMock,
            },
        });
        render(
            <ListItemComposed
                item={{keyForList: '1'}}
                onSelectRow={() => {}}
                shouldShowTooltip={false}
                isFocused={false}
            />,
        );
        const testID = `${CONST.BASE_LIST_ITEM_TEST_ID}1`;
        fireEvent(screen.getByTestId(testID), 'mouseEnter');
        expect(mouseEnterMock).toHaveBeenCalled();
        fireEvent(screen.getByTestId(testID), 'mouseLeave', {stopPropagation: jest.fn()});
        expect(mouseLeaveMock).toHaveBeenCalled();
    });

    it('should use the accessibilityLabel prop as the row name when provided', () => {
        render(
            <ListItemComposed
                item={{keyForList: '1', text: 'Item text'}}
                accessibilityLabel="Custom row name"
                onSelectRow={() => {}}
                shouldShowTooltip={false}
                isFocused={false}
            />,
        );
        expect(screen.getByLabelText('Custom row name')).toBeTruthy();
        expect(screen.queryByLabelText('Item text')).toBeNull();
    });

    it('should fall back to the item-derived label when accessibilityLabel is omitted', () => {
        render(
            <ListItemComposed
                item={{keyForList: '1', text: 'Item text'}}
                onSelectRow={() => {}}
                shouldShowTooltip={false}
                isFocused={false}
            />,
        );
        expect(screen.getByLabelText('Item text')).toBeTruthy();
    });

    it.each([
        ['selects a checkbox row, since the list Enter shortcut stands down while a checkbox is focused', CONST.ROLE.CHECKBOX, 1],
        ['leaves an option row to the list Enter shortcut, so the row is not selected twice', undefined, 0],
    ])('Enter on a focused row %s', (_case, accessibilityRole, expectedSelections) => {
        // Given a row that leaves Enter to the list, as every row of a list with its Enter shortcut on does
        const onSelectRow = jest.fn();
        render(
            <ListItemComposed
                item={{keyForList: '1', text: 'Item text'}}
                accessibilityRole={accessibilityRole}
                canSelectMultiple={accessibilityRole === CONST.ROLE.CHECKBOX}
                shouldPreventEnterKeySubmit
                onSelectRow={onSelectRow}
                shouldShowTooltip={false}
                isFocused
            />,
        );

        // When the browser turns Enter on the focused row into a press
        fireEvent.press(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}1`), {key: CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey});

        // Then only a checkbox row is selected by it
        expect(onSelectRow).toHaveBeenCalledTimes(expectedSelections);
    });

    it.each([
        ['selects the row when the row itself has focus', 'div', 1],
        ['leaves Enter to a text field typed into inside the row', 'input', 0],
        ['leaves Enter to a multiline text field typed into inside the row', 'textarea', 0],
    ])('Enter handled by the row %s', (_case, targetTagName, expectedSelections) => {
        // Given a row that handles Enter itself, as rows of a list with its Enter shortcut off do
        const onSelectRow = jest.fn();
        render(
            <ListItemComposed
                item={{keyForList: '1', text: 'Item text'}}
                onSelectRow={onSelectRow}
                shouldShowTooltip={false}
                isFocused
            />,
        );

        // When Enter reaches the row from the row or from a text field nested in it
        const preventDefault = jest.fn();
        fireEvent(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}1`), 'keyDown', {
            nativeEvent: {key: CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey},
            target: document.createElement(targetTagName),
            preventDefault,
        });

        // Then the row takes the key only when it was not meant for the text field, so a textarea still gets its newline
        expect(onSelectRow).toHaveBeenCalledTimes(expectedSelections);
        expect(preventDefault).toHaveBeenCalledTimes(expectedSelections);
    });

    it('should keep the button role for a navigational row when shouldUseOptionRole is false', () => {
        render(
            <ListItemComposed
                item={{keyForList: '1', text: 'Item text'}}
                shouldUseOptionRole={false}
                onSelectRow={() => {}}
                shouldShowTooltip={false}
                isFocused={false}
            />,
        );
        expect(screen.getByRole(CONST.ROLE.BUTTON)).toBeTruthy();
    });

    it('should resolve a single-select row to the option role by default', () => {
        render(
            <ListItemComposed
                item={{keyForList: '1', text: 'Item text'}}
                onSelectRow={() => {}}
                shouldShowTooltip={false}
                isFocused={false}
            />,
        );
        expect(screen.queryByRole(CONST.ROLE.BUTTON)).toBeNull();
    });

    it('should take the button role from a list whose rows are not options', () => {
        // Given a row inside a list whose rows are not choices, which tells its rows through context
        // When the row renders without a role preference of its own
        render(
            <ListItemOptionRoleContext.Provider value={false}>
                <ListItemComposed
                    item={{keyForList: '1', text: 'Item text'}}
                    onSelectRow={() => {}}
                    shouldShowTooltip={false}
                    isFocused={false}
                />
            </ListItemOptionRoleContext.Provider>,
        );

        // Then it stays a button like its list expects, instead of becoming an option outside a listbox
        expect(screen.getByRole(CONST.ROLE.BUTTON)).toBeTruthy();
        expect(screen.queryByRole(CONST.ROLE.OPTION)).toBeNull();
    });

    it('should let the row prop override the role from its list', () => {
        // Given a row that sets shouldUseOptionRole itself, like a Search row, inside a list that uses the option role
        // When the row renders
        render(
            <ListItemOptionRoleContext.Provider value>
                <ListItemComposed
                    item={{keyForList: '1', text: 'Item text'}}
                    shouldUseOptionRole={false}
                    onSelectRow={() => {}}
                    shouldShowTooltip={false}
                    isFocused={false}
                />
            </ListItemOptionRoleContext.Provider>,
        );

        // Then the row's own preference wins, so rows rendered in a list that is not a SelectionList keep their role
        expect(screen.getByRole(CONST.ROLE.BUTTON)).toBeTruthy();
    });

    it('should be presentational (not a button) when accessible is false, so nested controls stay reachable', () => {
        render(
            <ListItemComposed
                item={{keyForList: '1', text: 'Item text'}}
                accessible={false}
                onSelectRow={() => {}}
                shouldShowTooltip={false}
                isFocused={false}
            />,
        );
        expect(screen.queryByRole(CONST.ROLE.BUTTON)).toBeNull();
    });

    it.each([
        ['the isSelected prop', {keyForList: '1', text: 'Item text'}, true],
        ['item.isSelected', {keyForList: '1', text: 'Item text', isSelected: true}, undefined],
    ])('should drive the row selected state from %s', (_source, item, isSelected) => {
        render(
            <ListItemComposed
                item={item}
                isSelected={isSelected}
                onSelectRow={() => {}}
                shouldShowTooltip={false}
                isFocused={false}
            />,
        );
        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}1`).props.accessibilityState).toEqual(expect.objectContaining({selected: true}));
    });

    it.each([
        ['a checkbox row presses itself', CONST.ROLE.CHECKBOX, 1],
        ['an option row leaves it to the list', undefined, 0],
    ])('on Enter while the list owns the key, %s', (_case, accessibilityRole, expectedSelections) => {
        // Given a row in a list whose Enter shortcut stands aside while a checkbox is focused
        const onSelectRow = jest.fn();
        render(
            <ListItemComposed
                item={{keyForList: '1', text: 'Item text'}}
                accessibilityRole={accessibilityRole}
                shouldPreventEnterKeySubmit
                onSelectRow={onSelectRow}
                shouldShowTooltip={false}
                isFocused
            />,
        );

        // When Enter presses the focused row
        fireEvent.press(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}1`), {key: CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey});

        // Then only the checkbox row selects itself, so an option row is not selected twice with the list's shortcut
        expect(onSelectRow).toHaveBeenCalledTimes(expectedSelections);
    });

    it.each([
        [false, true],
        [true, false],
    ])('should report hover=%s to children through ListItemHoverContext when shouldDisableHoverStyle=%s', (expectedHovered, shouldDisableHoverStyle) => {
        // Given the pointer is over the row
        mockedUseHover.mockReturnValue({hovered: true, deviceHasHoverSupport: true, bind: {onMouseEnter: jest.fn(), onMouseLeave: jest.fn()}});

        // When the row is rendered with or without hover styling disabled
        render(
            <ListItemComposed
                item={{keyForList: '1'}}
                onSelectRow={() => {}}
                shouldShowTooltip={false}
                isFocused={false}
                shouldDisableHoverStyle={shouldDisableHoverStyle}
            >
                <HoverProbe />
            </ListItemComposed>,
        );

        // Then children only see the hover when hover styling is enabled
        expect(screen.getByTestId(`hovered-${expectedHovered}`)).toBeVisible();
    });

    it.each<[string, RowState, string]>([
        ['the resting color for a row in no state', {}, RESTING],
        ['the hover color for a hovered row', {isHovered: true}, HOVER],
        ['the hover color for an unselected row with keyboard focus', {isFocused: true}, HOVER],
        ['the resting color for a hovered row that is not interactive', {isHovered: true, isInteractive: false}, RESTING],
        ['the selected color for a selected row', {isSelected: true}, SELECTED],
        ['the selected color for a selected row under the pointer', {isSelected: true, isHovered: true}, SELECTED],
        ['the hover color for a selected row with keyboard focus and no pointer', {isSelected: true, isFocused: true}, HOVER],
        ['the selected color for a selected, focused row under the pointer', {isSelected: true, isFocused: true, isHovered: true}, SELECTED],
        ['the resting color for a disabled row under the pointer and focus', {isDisabled: true, isFocused: true, isHovered: true}, RESTING],
        ['the selected color for a disabled, focused, selected row', {isDisabled: true, isFocused: true, isSelected: true}, SELECTED],
    ])('gives children %s through ListItemBackgroundContext', (_, rowState, expectedColor) => {
        // Given a row colored like a Search row, in one mix of selection, hover, focus and disabled
        // When the row renders a child that reads the row's background
        renderSearchLikeRow(rowState);

        // Then the child gets the color the row shows, so parts covering the row match it
        expect(screen.getByTestId(`background-${expectedColor}`)).toBeTruthy();
    });
});
