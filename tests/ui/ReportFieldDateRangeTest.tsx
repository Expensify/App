import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ReportFieldBase from '@components/Search/FilterComponents/ReportField';
import type {ReportFieldHandle} from '@components/Search/FilterComponents/ReportField';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {PolicyReportField} from '@src/types/onyx';

import {NavigationContainer} from '@react-navigation/native';
import {createStackNavigator} from '@react-navigation/stack';
import React, {createRef} from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';

jest.mock('@components/ConfirmedRoute.tsx');
jest.mock('@libs/Navigation/Navigation');

const Stack = createStackNavigator();

describe('Report-field date range filters', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    afterEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
    });

    it('reopens a report-field range with compact inputs instead of inline calendars', () => {
        // Given an existing range for a selected date report field
        const field = createMock<PolicyReportField>({name: 'Trip date', type: CONST.REPORT_FIELD_TYPES.DATE});
        render(
            <NavigationContainer>
                <Stack.Navigator>
                    <Stack.Screen name={SCREENS.SEARCH.ADVANCED_FILTERS_CONTENT_RHP}>
                        {() => (
                            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                                <ReportFieldBase
                                    ref={createRef<ReportFieldHandle>()}
                                    selectedField={field}
                                    values={{[`${CONST.SEARCH.REPORT_FIELD.RANGE_PREFIX}trip-date`]: '2026-03-05,2026-03-10'}}
                                    hasFeed={false}
                                    onFieldSelected={jest.fn()}
                                    onError={jest.fn()}
                                />
                            </ComposeProviders>
                        )}
                    </Stack.Screen>
                </Stack.Navigator>
            </NavigationContainer>,
        );

        // When Custom range is opened through the shared report-field editor
        fireEvent.press(screen.getByText(/^(Custom range|search\.filters\.date\.customRange)$/), {nativeEvent: {}});

        // Then both bounds are shown in compact fields, covering advanced-filter and chip callers
        expect(screen.getByLabelText(/^(From|common\.from)$/)).toHaveDisplayValue('2026-03-05');
        expect(screen.getByLabelText(/^(To|common\.to)$/)).toHaveDisplayValue('2026-03-10');
        expect(screen.queryByTestId('currentMonthText')).toBeNull();
        expect(screen.queryByText(/^(Range|common\.range):/)).toBeNull();
    });
});
