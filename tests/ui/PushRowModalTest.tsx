import {act, render} from '@testing-library/react-native';

import Modal from '@components/Modal';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';

import searchOptions from '@libs/searchOptions';
import StringUtils from '@libs/StringUtils';

import PushRowModal from '@src/components/PushRowWithModal/PushRowModal';
import CONST from '@src/CONST';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';
import {View} from 'react-native';

const mockUseState = React.useState;

jest.mock('@react-navigation/native', () => {
    const actualNavigation: typeof ReactNavigation = jest.requireActual('@react-navigation/native');

    return {
        ...actualNavigation,
        useFocusEffect: jest.fn(),
    };
});

jest.mock('@components/HeaderWithBackButton', () => jest.fn(() => null));
jest.mock('@components/Modal', () => jest.fn(({children}: {children: React.ReactNode}) => children));
jest.mock('@components/ScreenWrapper', () => jest.fn(({children}: {children: React.ReactNode}) => children));
jest.mock('@components/SelectionList', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItem/SingleSelectListItem', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItem/MultiSelectListItem', () => jest.fn(() => null));
jest.mock('@hooks/useDebouncedState', () =>
    jest.fn((initialValue: string) => {
        const [value, setValue] = mockUseState(initialValue);
        return [value, value, setValue];
    }),
);
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
    })),
);

describe('PushRowModal', () => {
    const mockedSelectionList = jest.mocked(SelectionList);
    // Pre-selected rows are only pinned to the top once the list reaches STANDARD_LIST_ITEM_LIMIT (when the
    // search input is shown), so build enough options to exceed that threshold (see moveInitialSelectionToTop).
    const optionsList = Object.fromEntries(Array.from({length: CONST.STANDARD_LIST_ITEM_LIMIT + 2}, (_, index) => [`option-${index + 1}`, `Option ${index + 1}`]));
    const selectedOptionKey = 'option-10';

    beforeEach(() => {
        mockedSelectionList.mockClear();
    });

    it('pins the saved option to the top on reopen', () => {
        render(
            <PushRowModal
                isVisible
                selectedOptions={[selectedOptionKey]}
                onOptionChange={jest.fn()}
                onClose={jest.fn()}
                optionsList={optionsList}
                headerTitle="Options"
            />,
        );

        const selectionListProps = mockedSelectionList.mock.lastCall?.[0];
        expect(selectionListProps?.data.at(0)).toEqual(
            expect.objectContaining({
                keyForList: selectedOptionKey,
                value: selectedOptionKey,
                isSelected: true,
            }),
        );
        expect(selectionListProps?.initiallyFocusedItemKey).toBe(selectedOptionKey);
    });

    it('keeps natural filtered ordering while search is active', () => {
        render(
            <PushRowModal
                isVisible
                selectedOptions={[selectedOptionKey]}
                onOptionChange={jest.fn()}
                onClose={jest.fn()}
                optionsList={optionsList}
                headerTitle="Options"
                searchInputTitle="Search"
            />,
        );

        const initialProps = mockedSelectionList.mock.lastCall?.[0];

        act(() => {
            initialProps?.textInputOptions?.onChangeText?.('Option 1');
        });

        const searchedProps = mockedSelectionList.mock.lastCall?.[0];
        const expectedSearchResults = searchOptions(
            'Option 1',
            Object.entries(optionsList).map(([key, value]) => ({
                value: key,
                keyForList: key,
                text: value,
                isSelected: key === selectedOptionKey,
                searchValue: StringUtils.sanitizeString(value),
            })),
        );

        expect(searchedProps?.data.map((item) => item.keyForList)).toEqual(expectedSearchResults.map((item) => item.keyForList));
    });

    it('toggles rows without closing and saves with the confirm button when several options can be chosen', () => {
        // Given a multi-select modal with one option already chosen
        const onOptionChange = jest.fn();
        const onConfirm = jest.fn();
        const onClose = jest.fn();
        render(
            <PushRowModal
                isVisible
                canSelectMultiple
                selectedOptions={[selectedOptionKey]}
                onOptionChange={onOptionChange}
                onConfirm={onConfirm}
                onClose={onClose}
                optionsList={optionsList}
                headerTitle="Options"
            />,
        );
        const selectionListProps = mockedSelectionList.mock.lastCall?.[0];
        const firstRow = selectionListProps?.data.find((item) => item.keyForList === 'option-1');

        // When the user picks another row, then presses the confirm button
        act(() => {
            if (firstRow) {
                selectionListProps?.onSelectRow(firstRow);
            }
            selectionListProps?.confirmButtonOptions?.onConfirm?.();
        });

        // Then the row is reported but the modal stays open, so the user can pick more, and the confirm button saves
        expect(selectionListProps?.canSelectMultiple).toBe(true);
        expect(onOptionChange).toHaveBeenCalledWith('option-1');
        expect(onClose).not.toHaveBeenCalled();
        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it('shows the full yes/no question without a search input', () => {
        // Given a long declaration that has only two possible answers.
        const question = 'Are any company personnel or signatories, their family members, or close associates politically exposed?';

        // When the picker opens without a search label.
        render(
            <PushRowModal
                isVisible
                selectedOptions={[]}
                onOptionChange={jest.fn()}
                onClose={jest.fn()}
                optionsList={{true: 'Yes', false: 'No'}}
                headerTitle={question}
            />,
        );

        // Then the prompt is readable in the scrolling content, rather than truncated in the header.
        const props = mockedSelectionList.mock.lastCall?.[0];
        expect(props?.textInputOptions).toBeUndefined();
        const {getByText} = render(<View>{props?.customListHeaderContent}</View>);
        expect(getByText(question)).toBeOnTheScreen();
    });

    it('passes its FullStory class to the modal and its screen', () => {
        // Given a masked picker, whose search and selection would otherwise be recorded by the modal's own screen
        render(
            <PushRowModal
                isVisible
                selectedOptions={[selectedOptionKey]}
                onOptionChange={jest.fn()}
                onClose={jest.fn()}
                optionsList={optionsList}
                headerTitle="Options"
                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
            />,
        );

        // When the modal renders
        const modalProps = jest.mocked(Modal).mock.lastCall?.[0];
        const screenWrapperProps = jest.mocked(ScreenWrapper).mock.lastCall?.[0];

        // Then both the modal and its screen are masked, since each would otherwise default to unmasked
        expect(modalProps?.forwardedFSClass).toBe(CONST.FULLSTORY.CLASS.MASK);
        expect(screenWrapperProps?.forwardedFSClass).toBe(CONST.FULLSTORY.CLASS.MASK);
    });
});
