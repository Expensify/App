import {act, render} from '@testing-library/react-native';

import SelectionList from '@components/SelectionList';

import mockUseNetwork from '@hooks/useNetwork';

import searchOptions from '@libs/searchOptions';
import StringUtils from '@libs/StringUtils';

import CountrySelectionList from '@pages/settings/Wallet/CountrySelectionList';

import CONST from '@src/CONST';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';
import {View} from 'react-native';

const mockUseState = React.useState;
const mockAllCountries = CONST.ALL_COUNTRIES;
let mockFocusEffectCallbacks: Array<() => void> = [];
let mockMountCount = 0;
let mockUnmountCount = 0;

jest.mock('@react-navigation/native', () => {
    const actualNavigation: typeof ReactNavigation = jest.requireActual('@react-navigation/native');

    return {
        ...actualNavigation,
        useIsFocused: jest.fn(() => true),
        useFocusEffect: jest.fn((callback: () => void) => {
            mockFocusEffectCallbacks.push(callback);
        }),
    };
});

jest.mock('@components/BlockingViews/FullPageOfflineBlockingView', () => jest.fn(({children}: {children: React.ReactNode}) => (mockUseNetwork().isOffline ? null : children)));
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
            if (key.startsWith('allCountries.')) {
                const countryISO = key.split('.').at(-1) ?? '';
                return Object.entries(mockAllCountries).find(([iso]) => iso === countryISO)?.[1] ?? key;
            }

            return key;
        },
    })),
);
jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));
jest.mock('@hooks/useThemeStyles', () =>
    jest.fn(() => ({
        ph5: {},
        textHeadlineLineHeightXXL: {},
        mb6: {},
        mt5: {},
    })),
);
jest.mock('@src/components/Text', () => jest.fn(() => null));

describe('CountrySelectionList', () => {
    const mockedSelectionList = jest.mocked(SelectionList);
    const countries = Object.keys(CONST.ALL_COUNTRIES).slice(0, CONST.STANDARD_LIST_ITEM_LIMIT + 2);
    const initialCountry = countries.at(-1) ?? '';
    const updatedCountry = countries.at(-2) ?? '';

    beforeEach(() => {
        jest.mocked(mockUseNetwork).mockReturnValue({isOffline: false});
        mockFocusEffectCallbacks = [];
        mockMountCount = 0;
        mockUnmountCount = 0;
        mockedSelectionList.mockClear();
        mockedSelectionList.mockImplementation(() => {
            React.useEffect(() => {
                mockMountCount += 1;

                return () => {
                    mockUnmountCount += 1;
                };
            }, []);

            return <View />;
        });
    });

    it('blocks the country list offline by default and restores it on reconnect', () => {
        // Given the international flow retains its default offline restriction.
        jest.mocked(mockUseNetwork).mockReturnValue({isOffline: true});
        const props = {selectedCountry: initialCountry, countries, onCountrySelected: jest.fn(), onConfirm: jest.fn()};

        // When the selector is opened offline.
        const {rerender} = render(<CountrySelectionList {...props} />);

        // Then its list stays hidden until the connection returns.
        expect(mockedSelectionList).not.toHaveBeenCalled();
        jest.mocked(mockUseNetwork).mockReturnValue({isOffline: false});
        rerender(<CountrySelectionList {...props} />);
        expect(mockedSelectionList.mock.lastCall?.[0].confirmButtonOptions?.isDisabled).toBe(false);
    });

    it('allows offline search, selection and confirmation when blocking is disabled', () => {
        // Given Get reimbursed allows offline progress but still requires a country.
        jest.mocked(mockUseNetwork).mockReturnValue({isOffline: true});
        const onConfirm = jest.fn();
        const onCountrySelected = jest.fn();
        const props = {countries, onCountrySelected, onConfirm, shouldBlockWhenOffline: false};
        const {rerender} = render(
            <CountrySelectionList
                {...props}
                selectedCountry=""
            />,
        );
        expect(mockedSelectionList.mock.lastCall?.[0].confirmButtonOptions?.isDisabled).toBe(true);

        // When the user searches for and selects a country without reconnecting.
        act(() => {
            mockedSelectionList.mock.lastCall?.[0].textInputOptions?.onChangeText?.(initialCountry);
        });
        const option = mockedSelectionList.mock.lastCall?.[0].data.find((item) => item.keyForList === initialCountry);
        expect(option).toBeDefined();
        if (!option) {
            throw new Error('The selected country must remain available in offline search results');
        }
        act(() => {
            mockedSelectionList.mock.lastCall?.[0].onSelectRow?.(option);
        });
        expect(onCountrySelected).toHaveBeenCalledWith(initialCountry);
        rerender(
            <CountrySelectionList
                {...props}
                selectedCountry={initialCountry}
            />,
        );

        // Then Next can confirm offline, and reconnecting preserves the selected country.
        expect(mockedSelectionList.mock.lastCall?.[0].confirmButtonOptions?.isDisabled).toBe(false);
        act(() => {
            mockedSelectionList.mock.lastCall?.[0].confirmButtonOptions?.onConfirm?.();
        });
        expect(onConfirm).toHaveBeenCalledTimes(1);
        jest.mocked(mockUseNetwork).mockReturnValue({isOffline: false});
        rerender(
            <CountrySelectionList
                {...props}
                selectedCountry={initialCountry}
            />,
        );
        expect(mockedSelectionList.mock.lastCall?.[0].data.find((item) => item.keyForList === initialCountry)?.isSelected).toBe(true);
    });

    it('pins the saved country to the top on reopen and disables focus-driven scroll', () => {
        render(
            <CountrySelectionList
                selectedCountry={initialCountry}
                countries={countries}
                onCountrySelected={jest.fn()}
                onConfirm={jest.fn()}
            />,
        );

        const selectionListProps = mockedSelectionList.mock.lastCall?.[0];
        expect(selectionListProps?.data.at(0)).toEqual(
            expect.objectContaining({
                keyForList: initialCountry,
                value: initialCountry,
                isSelected: true,
            }),
        );
        expect(selectionListProps?.initiallyFocusedItemKey).toBe(initialCountry);
        expect(selectionListProps?.searchValueForFocusSync).toBe('');
        expect(selectionListProps?.shouldUpdateFocusedIndex).toBe(true);
        expect(selectionListProps?.shouldScrollToFocusedIndexOnMount).toBe(false);
        expect(mockMountCount).toBe(1);
        expect(mockUnmountCount).toBe(0);
    });

    it('remounts the inner selection list when the pinned initial selection changes on focus return', () => {
        const {rerender} = render(
            <CountrySelectionList
                selectedCountry={initialCountry}
                countries={countries}
                onCountrySelected={jest.fn()}
                onConfirm={jest.fn()}
            />,
        );

        expect(mockMountCount).toBe(1);
        expect(mockUnmountCount).toBe(0);

        rerender(
            <CountrySelectionList
                selectedCountry={updatedCountry}
                countries={countries}
                onCountrySelected={jest.fn()}
                onConfirm={jest.fn()}
            />,
        );

        expect(mockMountCount).toBe(1);
        expect(mockUnmountCount).toBe(0);

        act(() => {
            for (const callback of mockFocusEffectCallbacks.slice(-1)) {
                callback();
            }
        });

        const selectionListProps = mockedSelectionList.mock.lastCall?.[0];
        expect(selectionListProps?.data.at(0)).toEqual(
            expect.objectContaining({
                keyForList: updatedCountry,
                value: updatedCountry,
                isSelected: true,
            }),
        );
        expect(selectionListProps?.initiallyFocusedItemKey).toBe(updatedCountry);
        expect(mockMountCount).toBe(2);
        expect(mockUnmountCount).toBe(1);
    });

    it('keeps the initially pinned country at the top while the live selection changes during the same mount', () => {
        const {rerender} = render(
            <CountrySelectionList
                selectedCountry={initialCountry}
                countries={countries}
                onCountrySelected={jest.fn()}
                onConfirm={jest.fn()}
            />,
        );

        rerender(
            <CountrySelectionList
                selectedCountry={updatedCountry}
                countries={countries}
                onCountrySelected={jest.fn()}
                onConfirm={jest.fn()}
            />,
        );

        const selectionListProps = mockedSelectionList.mock.lastCall?.[0];
        expect(selectionListProps?.data.at(0)).toEqual(
            expect.objectContaining({
                keyForList: initialCountry,
                isSelected: false,
            }),
        );
        expect(selectionListProps?.initiallyFocusedItemKey).toBe(initialCountry);
        expect(selectionListProps?.data.find((item) => item.keyForList === updatedCountry)).toEqual(
            expect.objectContaining({
                keyForList: updatedCountry,
                isSelected: true,
            }),
        );
    });

    it('keeps natural filtered ordering while search is active', () => {
        render(
            <CountrySelectionList
                selectedCountry={initialCountry}
                countries={countries}
                onCountrySelected={jest.fn()}
                onConfirm={jest.fn()}
            />,
        );

        const initialProps = mockedSelectionList.mock.lastCall?.[0];

        act(() => {
            initialProps?.textInputOptions?.onChangeText?.('Uni');
        });

        const searchedProps = mockedSelectionList.mock.lastCall?.[0];
        const expectedSearchResults = searchOptions(
            'Uni',
            countries.map((countryISO) => {
                const countryName = Object.entries(CONST.ALL_COUNTRIES).find(([iso]) => iso === countryISO)?.[1] ?? '';
                return {
                    value: countryISO,
                    keyForList: countryISO,
                    text: countryName,
                    isSelected: countryISO === initialCountry,
                    searchValue: StringUtils.sanitizeString(`${countryISO}${countryName}`),
                };
            }),
        );

        expect(searchedProps?.data.map((item) => item.keyForList)).toEqual(expectedSearchResults.map((item) => item.keyForList));
        expect(searchedProps?.searchValueForFocusSync).toBe('Uni');
    });
});
