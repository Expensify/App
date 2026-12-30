import {act, render} from '@testing-library/react-native';

import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';

import searchOptions from '@libs/searchOptions';
import StringUtils from '@libs/StringUtils';

import DynamicCountrySelectionPage from '@pages/settings/Profile/PersonalDetails/DynamicCountrySelectionPage';

import CONST from '@src/CONST';

import type * as ReactNavigation from '@react-navigation/native';
import type {ComponentProps} from 'react';

import React from 'react';

import createMock from '../utils/createMock';

type DynamicCountrySelectionPageProps = ComponentProps<typeof DynamicCountrySelectionPage>;

const mockUseState = React.useState;
const mockAllCountries = CONST.ALL_COUNTRIES;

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
            if (key.startsWith('allCountries.')) {
                const countryISO = key.split('.').at(-1) ?? '';
                return Object.entries(mockAllCountries).find(([iso]) => iso === countryISO)?.[1] ?? key;
            }

            return key;
        },
    })),
);
jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
}));

describe('DynamicCountrySelectionPage', () => {
    const mockedSelectionList = jest.mocked(SelectionList);

    beforeEach(() => {
        mockedSelectionList.mockClear();
    });

    it('pins the saved country to the top on reopen and wires debounced focus sync', () => {
        render(
            <DynamicCountrySelectionPage
                route={createMock<DynamicCountrySelectionPageProps['route']>({params: {country: 'US'}})}
                navigation={createMock<DynamicCountrySelectionPageProps['navigation']>({})}
            />,
        );

        const selectionListProps = mockedSelectionList.mock.lastCall?.[0];
        expect(selectionListProps?.data.at(0)).toEqual(
            expect.objectContaining({
                keyForList: 'US',
                value: 'US',
                isSelected: true,
            }),
        );
        expect(selectionListProps?.initiallyFocusedItemKey).toBe('US');
        expect(selectionListProps?.searchValueForFocusSync).toBe('');
    });

    it('keeps natural filtered ordering while search is active', () => {
        render(
            <DynamicCountrySelectionPage
                route={createMock<DynamicCountrySelectionPageProps['route']>({params: {country: 'US'}})}
                navigation={createMock<DynamicCountrySelectionPageProps['navigation']>({})}
            />,
        );

        const initialProps = mockedSelectionList.mock.lastCall?.[0];

        act(() => {
            initialProps?.textInputOptions?.onChangeText?.('Uni');
        });

        const searchedProps = mockedSelectionList.mock.lastCall?.[0];
        const expectedSearchResults = searchOptions(
            'Uni',
            Object.entries(CONST.ALL_COUNTRIES).map(([countryISO, countryName]) => ({
                value: countryISO,
                keyForList: countryISO,
                text: countryName,
                isSelected: countryISO === 'US',
                searchValue: StringUtils.sanitizeString(`${countryISO}${countryName}`),
            })),
        );

        expect(searchedProps?.data.map((item) => item.keyForList)).toEqual(expectedSearchResults.map((item) => item.keyForList));
        expect(searchedProps?.searchValueForFocusSync).toBe('Uni');
    });

    it('renders without crashing when the route has no params', () => {
        render(
            <DynamicCountrySelectionPage
                route={createMock<DynamicCountrySelectionPageProps['route']>({})}
                navigation={createMock<DynamicCountrySelectionPageProps['navigation']>({})}
            />,
        );

        const selectionListProps = mockedSelectionList.mock.lastCall?.[0];
        expect(selectionListProps?.initiallyFocusedItemKey).toBeUndefined();
        expect(selectionListProps?.data.every((item) => !item.isSelected)).toBe(true);
    });

    it('masks the screen in FullStory', () => {
        // Given a saved country
        const route = createMock<DynamicCountrySelectionPageProps['route']>({params: {country: 'US'}});

        // When the page renders
        render(
            <DynamicCountrySelectionPage
                route={route}
                navigation={createMock<DynamicCountrySelectionPageProps['navigation']>({})}
            />,
        );

        // Then its ScreenWrapper is masked, since it would otherwise default to unmasked and record the list and the search
        expect(jest.mocked(ScreenWrapper).mock.lastCall?.[0].forwardedFSClass).toBe(CONST.FULLSTORY.CLASS.MASK);
    });
});
