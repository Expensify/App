import {render, screen} from '@testing-library/react-native';

import CalendarPicker from '@components/DatePicker/CalendarPicker';
import FSClassView from '@components/FSClassView';

import CONST from '@src/CONST';

import type * as ReactNavigationNative from '@react-navigation/native';
import type {ComponentType} from 'react';

import React from 'react';

type MockPickerProps = {forwardedFSClass?: string};
type MockViewProps = {testID?: string; accessibilityHint?: string};

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useNavigation: () => ({navigate: jest.fn()}),
    createNavigationContainerRef: jest.fn(),
}));

jest.mock('../../src/hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string) => key),
    })),
);

// The pickers render their own modal and screen, so the mocks only expose the class the calendar hands them
jest.mock('@components/DatePicker/CalendarPicker/YearPickerModal', () => {
    const {View} = jest.requireActual<{View: ComponentType<MockViewProps>}>('react-native');
    return ({forwardedFSClass}: MockPickerProps) => (
        <View
            testID="YearPickerModal"
            accessibilityHint={forwardedFSClass}
        />
    );
});
jest.mock('@components/DatePicker/CalendarPicker/MonthPickerModal', () => {
    const {View} = jest.requireActual<{View: ComponentType<MockViewProps>}>('react-native');
    return ({forwardedFSClass}: MockPickerProps) => (
        <View
            testID="MonthPickerModal"
            accessibilityHint={forwardedFSClass}
        />
    );
});

/** The FullStory class the calendar passed to a picker */
function getPickerFSClass(testID: string): unknown {
    return screen.getByTestId(testID).props.accessibilityHint;
}

describe('CalendarPicker FullStory class', () => {
    it('passes a masked calendar class to the year and month pickers', () => {
        // Given a calendar for a date of birth, rendered inside a masked container like the masked date picker popover
        // When it renders
        render(
            <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                <CalendarPicker />
            </FSClassView>,
        );

        // Then both pickers get the mask, since their own modal and screen would otherwise reset to unmasked
        expect(getPickerFSClass('YearPickerModal')).toBe(CONST.FULLSTORY.CLASS.MASK);
        expect(getPickerFSClass('MonthPickerModal')).toBe(CONST.FULLSTORY.CLASS.MASK);
    });

    it('leaves the pickers of an ordinary calendar unmasked', () => {
        // Given a calendar outside any masked container, like an expense date
        // When it renders
        render(<CalendarPicker />);

        // Then the pickers get no class and keep their unmasked default
        expect(getPickerFSClass('YearPickerModal')).toBeUndefined();
        expect(getPickerFSClass('MonthPickerModal')).toBeUndefined();
    });
});
