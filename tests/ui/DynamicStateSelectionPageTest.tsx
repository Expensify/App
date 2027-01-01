import {act, render} from '@testing-library/react-native';

import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';

import Navigation from '@libs/Navigation/Navigation';
import searchOptions from '@libs/searchOptions';
import StringUtils from '@libs/StringUtils';

import DynamicStateSelectionPage from '@pages/settings/Profile/PersonalDetails/DynamicStateSelectionPage';

import CONST from '@src/CONST';

import type * as ReactNavigation from '@react-navigation/native';
import type {ComponentProps} from 'react';

import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';

import createMock from '../utils/createMock';

type DynamicStateSelectionPageProps = ComponentProps<typeof DynamicStateSelectionPage>;

const mockUseState = React.useState;
const mockStates = COMMON_CONST.STATES;

jest.mock('@react-navigation/native', () => {
    const actualNavigation: typeof ReactNavigation = jest.requireActual('@react-navigation/native');

    return {
        ...actualNavigation,
        useFocusEffect: jest.fn(),
    };
});

jest.mock('@components/ScreenWrapper', () => jest.fn(({children}: {children: React.ReactNode}) => children));
jest.mock('@components/SelectionList', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItem/SingleSelectListItem', () => jest.fn(() => null));
jest.mock('@hooks/useDebouncedState', () =>
    jest.fn((initialValue: string) => {
        const [value, setValue] = mockUseState(initialValue);
        return [value, value, setValue];
    }),
);
jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => 'settings/profile/address'));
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
jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
}));

describe('DynamicStateSelectionPage', () => {
    const mockedSelectionList = jest.mocked(SelectionList);

    beforeEach(() => {
        mockedSelectionList.mockClear();
    });

    it('pins the saved state to the top on reopen and wires debounced focus sync', () => {
        render(
            <DynamicStateSelectionPage
                route={createMock<DynamicStateSelectionPageProps['route']>({params: {state: 'NY'}})}
                navigation={createMock<DynamicStateSelectionPageProps['navigation']>({})}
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
        expect(selectionListProps?.searchValueForFocusSync).toBe('');
    });

    it('keeps natural filtered ordering while search is active', () => {
        render(
            <DynamicStateSelectionPage
                route={createMock<DynamicStateSelectionPageProps['route']>({params: {state: 'NY'}})}
                navigation={createMock<DynamicStateSelectionPageProps['navigation']>({})}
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
        expect(searchedProps?.searchValueForFocusSync).toBe('New');
    });

    it('renders without crashing when the route has no params', () => {
        render(
            <DynamicStateSelectionPage
                route={createMock<DynamicStateSelectionPageProps['route']>({})}
                navigation={createMock<DynamicStateSelectionPageProps['navigation']>({})}
            />,
        );

        const selectionListProps = mockedSelectionList.mock.lastCall?.[0];
        expect(selectionListProps?.initiallyFocusedItemKey).toBeUndefined();
        expect(selectionListProps?.data.every((item) => !item.isSelected)).toBe(true);
    });

    it('maps every state in source order and returns the selected ISO', () => {
        // Given every state in the installed producer and no saved selection.

        // When the page builds the choices, the full producer list must reach the selection UI.
        render(
            <DynamicStateSelectionPage
                route={createMock<DynamicStateSelectionPageProps['route']>({})}
                navigation={createMock<DynamicStateSelectionPageProps['navigation']>({})}
            />,
        );
        const props = mockedSelectionList.mock.lastCall?.[0];
        const expected = Object.values(mockStates).map(({stateISO, stateName}) => ({value: stateISO, keyForList: stateISO, text: stateName}));

        // Then names, ISO values, and order come from the real constant through the page's translation calls.
        expect(props?.data.map((item) => ({value: 'value' in item ? item.value : undefined, keyForList: item.keyForList, text: item.text}))).toEqual(expected);

        // When a state is chosen, the dynamic back path receives that ISO.
        const ny = props?.data.find((item) => item.keyForList === 'NY');
        expect(ny).toBeDefined();
        if (ny) {
            act(() => props?.onSelectRow(ny));
        }

        // Then navigation keeps the selected ISO in the dynamic back path.
        expect(Navigation.goBack).toHaveBeenCalledWith('settings/profile/address?state=NY', {compareParams: false});
    });

    it('masks the screen in FullStory', () => {
        // Given a saved state
        const route = createMock<DynamicStateSelectionPageProps['route']>({params: {state: 'NY'}});

        // When the page renders
        render(
            <DynamicStateSelectionPage
                route={route}
                navigation={createMock<DynamicStateSelectionPageProps['navigation']>({})}
            />,
        );

        // Then its ScreenWrapper is masked, since it would otherwise default to unmasked and record the list and the search
        expect(jest.mocked(ScreenWrapper).mock.lastCall?.[0].forwardedFSClass).toBe(CONST.FULLSTORY.CLASS.MASK);
    });
});
