import {act, render} from '@testing-library/react-native';

import Modal from '@components/Modal';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import StateSelectorModal from '@components/StatePicker/StateSelectorModal';

import searchOptions from '@libs/searchOptions';
import StringUtils from '@libs/StringUtils';

import CONST from '@src/CONST';

import type * as ReactNavigation from '@react-navigation/native';

import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';

const mockUseState = React.useState;
const mockStates = COMMON_CONST.STATES;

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
jest.mock('@hooks/useDebouncedState', () =>
    jest.fn((initialValue: string) => {
        const [value, setValue] = mockUseState(initialValue);
        return [value, value, setValue];
    }),
);
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => {
            if (!key.startsWith('allStates.')) {
                return key;
            }

            const [, stateKey, property] = key.split('.');
            const stateEntry = Object.entries(mockStates).find(([keyName]) => keyName === stateKey);
            if (!stateEntry) {
                throw new Error(`Unknown state key: ${stateKey}`);
            }
            const state = stateEntry[1];

            if (property === 'stateName') {
                return state.stateName;
            }

            return state.stateISO;
        },
    })),
);
jest.mock('@hooks/useThemeStyles', () =>
    jest.fn(() => ({
        pb0: {},
    })),
);

describe('StateSelectorModal', () => {
    const mockedSelectionList = jest.mocked(SelectionList);

    beforeEach(() => {
        mockedSelectionList.mockClear();
    });

    it('renders every installed state with its translated name and ISO', () => {
        // Given the production state list and translation-backed modal
        render(
            <StateSelectorModal
                isVisible
                currentState=""
                onStateSelected={jest.fn()}
                onClose={jest.fn()}
                label="State"
            />,
        );

        // When the modal builds the unfiltered list
        const options = mockedSelectionList.mock.lastCall?.[0].data;

        // Then all 52 states appear in source order with translated names and codes
        expect(options).toHaveLength(52);
        expect(options?.map(({keyForList, text}) => ({keyForList, text}))).toEqual(Object.values(mockStates).map(({stateISO, stateName}) => ({keyForList: stateISO, text: stateName})));
    });

    it('pins the saved state to the top on reopen', () => {
        const {rerender} = render(
            <StateSelectorModal
                isVisible
                currentState="NY"
                onStateSelected={jest.fn()}
                onClose={jest.fn()}
                label="State"
            />,
        );

        const selectionListProps = mockedSelectionList.mock.lastCall?.[0];
        expect(selectionListProps?.data.at(0)).toEqual(
            expect.objectContaining({
                keyForList: 'NY',
                value: 'NY',
                isSelected: true,
            }),
        );
        expect(selectionListProps?.initiallyFocusedItemKey).toBe('NY');

        // Given a newly saved selection while the modal is closed
        rerender(
            <StateSelectorModal
                isVisible={false}
                currentState="CA"
                onStateSelected={jest.fn()}
                onClose={jest.fn()}
                label="State"
            />,
        );

        // When the modal reopens
        rerender(
            <StateSelectorModal
                isVisible
                currentState="CA"
                onStateSelected={jest.fn()}
                onClose={jest.fn()}
                label="State"
            />,
        );

        // Then the changed selection is pinned and focused
        const reopenedProps = mockedSelectionList.mock.lastCall?.[0];
        expect(reopenedProps?.data.at(0)).toEqual(expect.objectContaining({keyForList: 'CA', isSelected: true}));
        expect(reopenedProps?.initiallyFocusedItemKey).toBe('CA');
    });

    it('keeps natural filtered ordering while search is active', () => {
        render(
            <StateSelectorModal
                isVisible
                currentState="NY"
                onStateSelected={jest.fn()}
                onClose={jest.fn()}
                label="State"
            />,
        );

        const initialProps = mockedSelectionList.mock.lastCall?.[0];

        act(() => {
            initialProps?.textInputOptions?.onChangeText?.('New');
        });

        const searchedProps = mockedSelectionList.mock.lastCall?.[0];
        const expectedSearchResults = searchOptions(
            'New',
            Object.values(mockStates).map((state) => ({
                value: state.stateISO,
                keyForList: state.stateISO,
                text: state.stateName,
                isSelected: state.stateISO === 'NY',
                searchValue: StringUtils.sanitizeString(`${state.stateISO}${state.stateName}`),
            })),
        );

        expect(searchedProps?.data.map((item) => item.keyForList)).toEqual(expectedSearchResults.map((item) => item.keyForList));
    });

    it('masks the picker in FullStory', () => {
        // Given a saved state
        // When the picker opens
        render(
            <StateSelectorModal
                isVisible
                currentState="NY"
                onStateSelected={jest.fn()}
                onClose={jest.fn()}
                label="State"
            />,
        );

        // Then both its modal and its screen are masked, since each defaults to unmasked and would record the list and the search
        expect(jest.mocked(Modal).mock.lastCall?.[0].forwardedFSClass).toBe(CONST.FULLSTORY.CLASS.MASK);
        expect(jest.mocked(ScreenWrapper).mock.lastCall?.[0].forwardedFSClass).toBe(CONST.FULLSTORY.CLASS.MASK);
    });
});
