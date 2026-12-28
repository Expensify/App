import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import DateFilterContentPageWrapper from '@pages/Search/SearchAdvancedFiltersContentPage/DateFilterContentPageWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {NavigationContainer} from '@react-navigation/native';
import {createStackNavigator} from '@react-navigation/stack';
import React from 'react';
import Onyx from 'react-native-onyx';

jest.mock('@components/ConfirmedRoute.tsx');
jest.mock('@libs/Navigation/Navigation');

const Stack = createStackNavigator();

describe('DateFilterContentPageWrapper', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    afterEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
    });

    it('opens custom ranges as compact inputs and preserves the range on confirmation', () => {
        // Given a saved range on the mobile advanced filter page
        const onChange = jest.fn();
        render(
            <NavigationContainer>
                <Stack.Navigator>
                    <Stack.Screen name={SCREENS.SEARCH.ADVANCED_FILTERS_CONTENT_RHP}>
                        {() => (
                            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                                <DateFilterContentPageWrapper
                                    baseFilterKey={CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}
                                    value={{
                                        [CONST.SEARCH.DATE_MODIFIERS.ON]: undefined,
                                        [CONST.SEARCH.DATE_MODIFIERS.AFTER]: undefined,
                                        [CONST.SEARCH.DATE_MODIFIERS.BEFORE]: undefined,
                                        [CONST.SEARCH.DATE_MODIFIERS.RANGE]: '2026-03-05,2026-03-10',
                                    }}
                                    hasFeed={false}
                                    onChange={onChange}
                                />
                            </ComposeProviders>
                        )}
                    </Stack.Screen>
                </Stack.Navigator>
            </NavigationContainer>,
        );

        // When the custom range editor is opened
        fireEvent.press(screen.getByText(/^(Custom range|search\.filters\.date\.customRange)$/), {nativeEvent: {}});

        // Then both compact fields show the saved bounds without inline calendars or a redundant summary
        expect(screen.getByLabelText(/^(From|common\.from)$/)).toHaveDisplayValue('2026-03-05');
        expect(screen.getByLabelText(/^(To|common\.to)$/)).toHaveDisplayValue('2026-03-10');
        expect(screen.queryByTestId('currentMonthText')).toBeNull();
        expect(screen.queryByText(/^(Range|common\.range):/)).toBeNull();

        // When the range is applied and the page is confirmed
        fireEvent.press(screen.getByText(/^(Apply|common\.apply)$/));
        fireEvent.press(screen.getByText(/^(Confirm|common\.confirm)$/));

        // Then confirmation retains both inclusive bounds
        expect(onChange).toHaveBeenCalledWith(expect.objectContaining({[CONST.SEARCH.DATE_MODIFIERS.RANGE]: '2026-03-05,2026-03-10'}));
    });
});
