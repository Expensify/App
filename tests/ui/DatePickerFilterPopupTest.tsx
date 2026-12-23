import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import DateSelectPopup from '@components/Search/FilterDropdowns/DateSelectPopup';
import DatePickerFilterPopup from '@components/Search/SearchPageHeader/DatePickerFilterPopup';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import type {SearchDateValues} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type {PropsWithChildren, ReactElement} from 'react';

import {NavigationContainer} from '@react-navigation/native';
import {createStackNavigator} from '@react-navigation/stack';
import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {getViewPrototype} from '../utils/ReactNativeMockUtils';

jest.mock('@components/ConfirmedRoute.tsx');
jest.mock('@libs/Navigation/Navigation');
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@hooks/useAutoFocusInput', () => jest.fn(() => ({inputCallbackRef: jest.fn(), cancelAutoFocus: jest.fn()})));
jest.mock('@components/PopoverWithMeasuredContent', () => jest.fn(({isVisible, children}: PropsWithChildren<{isVisible: boolean}>) => (isVisible ? children : null)));
jest.mock('@components/DatePicker/CalendarPicker/MonthPickerModal', () => jest.fn(() => null));
jest.mock('@components/DatePicker/CalendarPicker/YearPickerModal', () => jest.fn(() => null));

const Stack = createStackNavigator();
const savedRange: SearchDateValues = {On: undefined, Before: undefined, After: undefined, Range: '2026-03-05,2026-03-10'};
const customRange = /^(Custom range|search\.filters\.date\.customRange)$/;
const fromLabel = /^(From|common\.from)$/;
const toLabel = /^(To|common\.to)$/;

function renderPopup(popup: ReactElement) {
    return render(
        <NavigationContainer>
            <Stack.Navigator>
                <Stack.Screen name={SCREENS.SEARCH.ADVANCED_FILTERS_CONTENT_RHP}>
                    {() => <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>{popup}</ComposeProviders>}
                </Stack.Screen>
            </Stack.Navigator>
        </NavigationContainer>,
    );
}

describe.each([false, true])('Date chip range editor (narrow layout: %s)', (isSmallScreenWidth) => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(() => {
        jest.useFakeTimers();
        jest.mocked(useResponsiveLayout).mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({isSmallScreenWidth, shouldUseNarrowLayout: isSmallScreenWidth}));
        jest.spyOn(getViewPrototype(), 'measureInWindow').mockImplementation((callback) => callback(300, 150, 290, 56));
    });

    afterEach(async () => {
        await Onyx.clear();
        jest.restoreAllMocks();
        jest.clearAllMocks();
        jest.useRealTimers();
    });

    it.each([CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE, CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTED])('edits an applied %s range with compact inputs', (baseFilterKey) => {
        // Given an applied range opened from a Search filter chip
        const updateFilterForm = jest.fn();
        const closeOverlay = jest.fn();
        const setPopoverWidth = jest.fn();
        renderPopup(
            <DatePickerFilterPopup
                baseFilterKey={baseFilterKey}
                label="Date"
                value={savedRange}
                hasFeed={false}
                updateFilterForm={updateFilterForm}
                closeOverlay={closeOverlay}
                setPopoverWidth={setPopoverWidth}
            />,
        );

        // When the existing custom range is reopened
        fireEvent.press(screen.getByText(customRange), {nativeEvent: {}});

        // Then only the populated compact fields appear and the popup keeps its normal width
        expect(screen.getByLabelText(fromLabel)).toHaveDisplayValue('2026-03-05');
        expect(screen.getByLabelText(toLabel)).toHaveDisplayValue('2026-03-10');
        expect(screen.queryByTestId('currentMonthText')).toBeNull();
        expect(screen.queryByText(/^(Range|common\.range):/)).toBeNull();
        expect(setPopoverWidth).not.toHaveBeenCalledWith(CONST.POPOVER_DATE_RANGE_WIDTH);

        // When a bound is changed using its calendar and applied
        fireEvent.press(screen.getByLabelText(fromLabel));
        expect(screen.getAllByTestId('currentMonthText')).toHaveLength(1);
        fireEvent.press(screen.getByLabelText('Friday, March 6, 2026'));
        act(() => jest.advanceTimersToNextFrame());
        expect(screen.getByLabelText(fromLabel)).toHaveDisplayValue('2026-03-06');
        fireEvent.press(screen.getByText(/^(Apply|common\.apply)$/));

        // Then the correct date-key range is updated and the overlay closes
        expect(updateFilterForm).toHaveBeenCalledWith(expect.objectContaining({[`${baseFilterKey}Range`]: '2026-03-06,2026-03-10'}));
        expect(closeOverlay).toHaveBeenCalledTimes(1);
    });

    it('keeps the built-in calendars for shared-popup callers without an override', () => {
        // Given the shared popup as used outside Search
        const setPopoverWidth = jest.fn();
        renderPopup(
            <DateSelectPopup
                value={savedRange}
                presets={[]}
                onChange={jest.fn()}
                closeOverlay={jest.fn()}
                setPopoverWidth={setPopoverWidth}
                applySentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_POPUP_APPLY.DATE}
            />,
        );

        // When Custom range is opened without replacing the default editor
        fireEvent.press(screen.getByText(customRange), {nativeEvent: {}});

        // Then both inline calendars, their summary, and the existing wide layout remain available
        expect(screen.getAllByTestId('currentMonthText')).toHaveLength(2);
        expect(screen.getByText(/^(Range|common\.range):/)).toBeOnTheScreen();
        expect(setPopoverWidth).toHaveBeenCalledWith(CONST.POPOVER_DATE_RANGE_WIDTH);
    });
});
