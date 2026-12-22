import {fireEvent, render, screen} from '@testing-library/react-native';

import FSClassView from '@components/FSClassView';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';

import CONST from '@src/CONST';

import React from 'react';

type RenderedTree = ReturnType<typeof screen.toJSON>;

// The tests check the web, where FullStory records accessibility labels; Jest resolves the native file otherwise
let mockCanRecordAccessibilityLabels = true;
jest.mock('@libs/Fullstory/canRecordAccessibilityLabels', () => () => mockCanRecordAccessibilityLabels);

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
    afterEach(() => {
        mockCanRecordAccessibilityLabels = true;
    });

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

    it('keeps the label but not the IDs of a masked row on native', () => {
        // Given native, where FullStory records test IDs but not accessibility labels
        mockCanRecordAccessibilityLabels = false;

        // When a masked row renders
        renderRow(CONST.FULLSTORY.CLASS.MASK);

        // Then screen readers keep the label, and the test ID doesn't hold the code
        const row = screen.getByTestId(new RegExp(`^${CONST.BASE_LIST_ITEM_TEST_ID}`));
        expect(row.props.accessibilityLabel).toBe(NAME);
        expect(row.props.testID).not.toContain(CODE);
    });
});
