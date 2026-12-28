import {fireEvent, render, screen} from '@testing-library/react-native';

import FSClassView from '@components/FSClassView';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import ListItemComposed from '@components/SelectionList/ListItemComposed';

import CONST from '@src/CONST';

import React from 'react';

type RenderedTree = ReturnType<typeof screen.toJSON>;

const NAME = 'New York';
const CODE = 'NY';
const item = {text: NAME, keyForList: CODE, isSelected: true};

/** Every string attribute in the rendered tree, without the text between the elements, which FullStory masks itself */
function getStringAttributes(node: RenderedTree | string): string[] {
    if (!node || typeof node === 'string') {
        return [];
    }
    if (Array.isArray(node)) {
        return node.flatMap(getStringAttributes);
    }
    const ownAttributes = Object.values(node.props).filter((value): value is string => typeof value === 'string');
    return [...ownAttributes, ...(node.children ?? []).flatMap(getStringAttributes)];
}

function renderRow(fsClass: typeof CONST.FULLSTORY.CLASS.MASK | typeof CONST.FULLSTORY.CLASS.UNMASK, onSelectRow = jest.fn()) {
    render(
        <FSClassView forwardedFSClass={fsClass}>
            <SingleSelectListItem
                item={item}
                showTooltip={false}
                onSelectRow={onSelectRow}
            />
        </FSClassView>,
    );
}

describe('SingleSelectListItem FullStory masking', () => {
    it('keeps the value of a masked row out of its attributes', () => {
        // Given the selected row of a masked picker, like the saved state of a home address
        const onSelectRow = jest.fn();

        // When it renders
        renderRow(CONST.FULLSTORY.CLASS.MASK, onSelectRow);

        // Then neither the row nor its radio button has the state's name or code in an attribute, since FullStory records those as they are
        const attributes = getStringAttributes(screen.toJSON());
        expect(attributes.filter((value) => value.includes(NAME) || value.includes(CODE))).toEqual([]);

        // And the row keeps its text, which names it for screen readers, and the test ID prefix that keyboard focus relies on, and still selects
        expect(screen.getByText(NAME)).toBeOnTheScreen();
        fireEvent.press(screen.getByTestId(new RegExp(`^${CONST.BASE_LIST_ITEM_TEST_ID}`)));
        expect(onSelectRow).toHaveBeenCalledTimes(1);
    });

    it('keeps the label and IDs of an unmasked row', () => {
        // Given a row of an ordinary picker
        // When it renders
        renderRow(CONST.FULLSTORY.CLASS.UNMASK);

        // Then nothing changes, because its value isn't sensitive
        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}${CODE}`).props.accessibilityLabel).toBe(NAME);
        expect(screen.getByTestId(`${CONST.SELECTION_BUTTON_TEST_ID}${NAME}`).props.accessibilityLabel).toBe(NAME);
    });

    it('hides the radio button of a masked row from screen readers', () => {
        // Given a masked picker, whose radio button has no label
        // When a row renders
        renderRow(CONST.FULLSTORY.CLASS.MASK);

        // Then the button is out of the accessibility tree, so screen readers don't find an unnamed control, and the row still announces the selected state
        const buttonTestID = new RegExp(`^${CONST.SELECTION_BUTTON_TEST_ID}`);
        expect(screen.queryByTestId(buttonTestID, {includeHiddenElements: false})).toBeNull();
        expect(screen.getByTestId(buttonTestID, {includeHiddenElements: true})).toBeTruthy();
        expect(screen.getByRole(CONST.ROLE.OPTION).props.accessibilityState).toMatchObject({selected: true});
    });

    it.each([
        ['an unmasked row, where the button keeps its label', CONST.FULLSTORY.CLASS.UNMASK, undefined],
        ["a masked row that isn't accessible itself, where the button is the only control", CONST.FULLSTORY.CLASS.MASK, false],
    ])('keeps the selection button reachable in %s', (_case, fsClass, accessible) => {
        // Given a row whose selection button screen readers can use
        // When it renders
        render(
            <FSClassView forwardedFSClass={fsClass}>
                <ListItemComposed
                    item={item}
                    accessible={accessible}
                    shouldShowTooltip={false}
                    onSelectRow={jest.fn()}
                >
                    <ListItemComposed.SelectionButton
                        item={item}
                        onPress={jest.fn()}
                    />
                </ListItemComposed>
            </FSClassView>,
        );

        // Then the button isn't hidden, because hiding it would leave no way to select the item or lose a named control
        expect(screen.getByTestId(new RegExp(`^${CONST.SELECTION_BUTTON_TEST_ID}`), {includeHiddenElements: false})).toBeTruthy();
    });
});
