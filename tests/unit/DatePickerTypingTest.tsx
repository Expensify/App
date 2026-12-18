import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import DatePicker from '@components/DatePicker';
import type {DateInputWithPickerProps} from '@components/DatePicker/types';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import type * as UseLazyAsset from '@hooks/useLazyAsset';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import type * as DeviceCapabilities from '@libs/DeviceCapabilities';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';

import type * as ReactNavigationNative from '@react-navigation/native';
import type {PropsWithChildren} from 'react';

import React from 'react';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type MockYearPickerModalProps = {
    isVisible: boolean;
    minYear: number;
    maxYear: number;
    onYearChange?: (year: number) => void;
};

type MockReactNativePrimitives = {
    Pressable: React.ComponentType<Record<string, unknown>>;
    Text: React.ComponentType<Record<string, unknown>>;
    View: React.ComponentType<Record<string, unknown>>;
};

// Typing is only offered where the calendar can sit beside the field, so a touch screen turns the whole feature off
jest.mock('@libs/DeviceCapabilities', () => ({
    ...jest.requireActual<typeof DeviceCapabilities>('@libs/DeviceCapabilities'),
    canUseTouchScreen: () => false,
}));

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useNavigation: () => ({
        navigate: jest.fn(),
        addListener: jest.fn(() => jest.fn()),
    }),
    useIsFocused: () => true,
    useFocusEffect: () => {},
}));

// The window's own width is what decides whether there is room to show a calendar beside the field
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());

// Icons are fetched asynchronously, so the calendar button would be missing from the field for the whole of a test
jest.mock('@hooks/useLazyAsset', () => ({
    ...jest.requireActual<typeof UseLazyAsset>('@hooks/useLazyAsset'),
    useMemoizedLazyExpensifyIcons: (names: string[]) => Object.fromEntries(names.map((name) => [name, () => null])),
}));

// The calendar is measured against a layout jest never performs, so it is rendered in place of its popover
jest.mock('@components/PopoverWithMeasuredContent', () => jest.fn(({isVisible, children}: PropsWithChildren<{isVisible: boolean}>) => (isVisible ? children : null)));

// The year list is a modal of its own, so it stands in as one row per year the calendar is willing to offer
jest.mock('@components/DatePicker/CalendarPicker/YearPickerModal', () => {
    const ReactNativeActual = jest.requireActual<MockReactNativePrimitives>('react-native');
    const {Pressable, Text, View} = ReactNativeActual;

    function MockYearPickerModal({isVisible, minYear, maxYear, onYearChange}: MockYearPickerModalProps) {
        if (!isVisible) {
            return null;
        }

        const years = Array.from({length: maxYear - minYear + 1}, (value, index) => minYear + index);

        return (
            <View testID="YearPickerModal">
                {years.map((year) => (
                    <Pressable
                        key={year}
                        testID={`year-option-${year}`}
                        role="button"
                        onPress={() => onYearChange?.(year)}
                    >
                        <Text>{year.toString()}</Text>
                    </Pressable>
                ))}
            </View>
        );
    }

    return MockYearPickerModal;
});

const SEGMENT_LABELS = {
    year: 'Year',
    month: 'Month',
    day: 'Day',
};

function focusSegment(label: string) {
    fireEvent(screen.getByLabelText(label), 'focus', {nativeEvent: {}});
}

function pressKeys(label: string, keys: string[]) {
    for (const key of keys) {
        fireEvent(screen.getByLabelText(label), 'keyPress', {
            preventDefault: jest.fn(),
            nativeEvent: {key},
        });
    }
}

// Tabbing out of the last segment is what tells the field the keyboard has carried focus away, and the blur that
// follows is focus landing outside every segment.
function leaveFieldByTabbing() {
    fireEvent(screen.getByLabelText(SEGMENT_LABELS.day), 'keyPress', {preventDefault: jest.fn(), nativeEvent: {key: CONST.KEYBOARD_SHORTCUTS.TAB.shortcutKey}});
    fireEvent(screen.getByLabelText(SEGMENT_LABELS.year), 'blur', {nativeEvent: {relatedTarget: undefined}});
}

/** Presses Enter on a segment, reporting back whether the key press was left to reach the submit behind the field */
function pressEnter(label: string) {
    const stopPropagation = jest.fn();
    fireEvent(screen.getByLabelText(label), 'keyPress', {
        preventDefault: jest.fn(),
        stopPropagation,
        nativeEvent: {key: CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey},
    });

    return {wasSubmitReached: !stopPropagation.mock.calls.length};
}

async function renderDatePicker(props: Partial<DateInputWithPickerProps> = {}) {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <DatePicker
                inputID="testDate"
                label="Date"
                {...props}
            />
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
}

describe('DatePicker typing', () => {
    beforeEach(() => {
        mockWindowWidth(false);
    });

    function mockWindowWidth(isSmallScreenWidth: boolean) {
        jest.mocked(useResponsiveLayout).mockReturnValue({
            isSmallScreenWidth,
            isInNarrowPaneModal: false,
            isExtraSmallScreenHeight: false,
            isMediumScreenWidth: false,
            isExtraSmallScreenWidth: false,
            isSmallScreen: false,
            onboardingIsMediumOrLargerScreenWidth: true,
            isExtraLargeScreenWidth: false,
            isInLandscapeMode: false,
            shouldUseNarrowLayout: isSmallScreenWidth,
            isLargeScreenWidth: !isSmallScreenWidth,
        });
    }

    // The segments are found by the accessibility labels the locale gives them
    beforeAll(async () => {
        await act(async () => {
            await IntlStore.load(CONST.LOCALES.EN);
        });
    });

    it('hands over a date once the last segment of it has been typed', async () => {
        // Given a date field on a wide screen without a touch screen, which is where typing is offered
        const onInputChange = jest.fn();
        await renderDatePicker({onInputChange});

        // When a whole date is typed, the caret moving on by itself as each segment fills
        focusSegment(SEGMENT_LABELS.year);
        pressKeys(SEGMENT_LABELS.year, ['2', '0', '2', '4']);
        pressKeys(SEGMENT_LABELS.month, ['0', '3']);
        pressKeys(SEGMENT_LABELS.day, ['1', '7']);

        // Then the field reports the date the way the calendar would have
        expect(onInputChange).toHaveBeenLastCalledWith('2024-03-17');
    });

    it('tells the consumer the field was left, once the date it ends on has been reported', async () => {
        // Given a field holding a date, whose day the user is replacing, watched by a consumer that saves for itself
        const onInputChange = jest.fn();
        const onFieldBlur = jest.fn();
        await renderDatePicker({value: '2026-11-12', onInputChange, onFieldBlur, minDate: new Date('1900-01-01'), maxDate: new Date('2100-12-31')});

        // When the day is retyped
        focusSegment(SEGMENT_LABELS.day);
        pressKeys(SEGMENT_LABELS.day, ['1', '3']);

        // Then nothing says the field has been left, so a consumer saving on it has nothing to save yet
        expect(onFieldBlur).not.toHaveBeenCalled();

        // When focus leaves the field
        leaveFieldByTabbing();
        await waitForBatchedUpdatesWithAct();

        // Then it is told once, after the date it is going to save has already been reported
        expect(onFieldBlur).toHaveBeenCalledTimes(1);
        expect(onInputChange).toHaveBeenLastCalledWith('2026-11-13');
    });

    it('withholds a date that is still part way through being typed', async () => {
        // Given the same field
        const onInputChange = jest.fn();
        await renderDatePicker({onInputChange});

        // When only the year and the month have been entered
        focusSegment(SEGMENT_LABELS.year);
        pressKeys(SEGMENT_LABELS.year, ['2', '0', '2', '4']);
        pressKeys(SEGMENT_LABELS.month, ['0', '3']);

        // Then nothing is handed over, since a half written date would replace the one already saved
        expect(onInputChange).not.toHaveBeenCalled();
    });

    it('shows the digits that have been typed so far', async () => {
        // Given a field being filled in
        await renderDatePicker();

        // When the year is typed
        focusSegment(SEGMENT_LABELS.year);
        pressKeys(SEGMENT_LABELS.year, ['1', '9', '9', '0']);

        // Then the year segment holds those digits and the caret has moved on to the month
        expect(screen.getByLabelText(SEGMENT_LABELS.year).props.value).toBe('1990');
        expect(screen.getByLabelText(SEGMENT_LABELS.month).props.value).toBe('');
    });

    it('opens the calendar as soon as the field is typed in, so the two show the same date', async () => {
        // Given a field whose calendar is closed
        const onPickerVisibilityChange = jest.fn();
        await renderDatePicker({onPickerVisibilityChange});

        // When the first digit is typed
        focusSegment(SEGMENT_LABELS.year);
        pressKeys(SEGMENT_LABELS.year, ['2']);

        // Then the calendar opens alongside, rather than waiting for the field to be pressed
        expect(onPickerVisibilityChange).toHaveBeenCalledWith(true);
    });

    it('reports a typed date the calendar would never have offered, and keeps it to itself', async () => {
        // Given a field bounded to a range, which the calendar enforces by only drawing the days inside it
        const onValidationErrorChange = jest.fn();
        const onInputChange = jest.fn();
        await renderDatePicker({
            onValidationErrorChange,
            onInputChange,
            minDate: new Date('2024-01-01'),
            maxDate: new Date('2024-12-31'),
        });

        // When a date outside those bounds is typed, which only typing can reach
        focusSegment(SEGMENT_LABELS.year);
        pressKeys(SEGMENT_LABELS.year, ['2', '0', '3', '0']);
        pressKeys(SEGMENT_LABELS.month, ['0', '5']);
        pressKeys(SEGMENT_LABELS.day, ['0', '9']);

        // Then the field reports an error naming the range, which is what the page's submit guard reads
        expect(onValidationErrorChange).toHaveBeenLastCalledWith(expect.stringContaining('2024'));

        // And it never hands the date over, since a field that saves on every change would already have stored it
        expect(onInputChange).not.toHaveBeenCalledWith('2030-05-09');
    });

    it('waits for the digit that finishes a segment before handing the date over', async () => {
        // Given a field holding a date, whose day the user is replacing
        const onInputChange = jest.fn();
        await renderDatePicker({value: '2026-11-12', onInputChange, minDate: new Date('1900-01-01'), maxDate: new Date('2100-12-31')});
        focusSegment(SEGMENT_LABELS.day);

        // When the first of the two digits is typed, which already stands for a date of its own
        pressKeys(SEGMENT_LABELS.day, ['1']);

        // Then nothing is handed over, since a consumer that saves on every change would record a day nobody chose
        expect(onInputChange).not.toHaveBeenCalled();

        // When the digit that finishes the day follows
        pressKeys(SEGMENT_LABELS.day, ['3']);

        // Then the date is handed over once, for the day the user meant rather than for both of them in turn
        expect(onInputChange).toHaveBeenCalledTimes(1);
        expect(onInputChange).toHaveBeenCalledWith('2026-11-13');
    });

    it('hands over a day left holding one digit once the field is left', async () => {
        // Given the same field, whose day the user has typed a single digit into
        const onInputChange = jest.fn();
        await renderDatePicker({value: '2026-11-12', onInputChange, minDate: new Date('1900-01-01'), maxDate: new Date('2100-12-31')});
        focusSegment(SEGMENT_LABELS.day);
        pressKeys(SEGMENT_LABELS.day, ['1']);

        // When they leave the field rather than typing a second digit
        leaveFieldByTabbing();
        await waitForBatchedUpdatesWithAct();

        // Then the day they stopped at is handed over, since leaving is what finishes it
        expect(onInputChange).toHaveBeenCalledTimes(1);
        expect(onInputChange).toHaveBeenCalledWith('2026-11-01');
    });

    it('keeps a date the calendar would never have offered on screen once the field is left', async () => {
        // Given a field bounded to a range, holding a date the consumer has not been told to change
        await renderDatePicker({
            value: '2024-06-15',
            minDate: new Date('2024-01-01'),
            maxDate: new Date('2024-12-31'),
        });

        // When a date outside those bounds is typed and focus then leaves the field
        focusSegment(SEGMENT_LABELS.year);
        pressKeys(SEGMENT_LABELS.year, ['1', '8', '0', '0']);
        pressKeys(SEGMENT_LABELS.month, ['0', '1']);
        pressKeys(SEGMENT_LABELS.day, ['0', '1']);
        leaveFieldByTabbing();
        await waitForBatchedUpdatesWithAct();

        // Then the date stays where the user can correct it, rather than being replaced by the one it never became
        expect(screen.getByLabelText(SEGMENT_LABELS.year).props.value).toBe('1800');
    });

    it('says what is wrong with an unusable entry rather than repeating the form rule it broke', async () => {
        // Given a field a form has already called blank, which is what the empty date an unusable entry reports
        // looks like from the outside
        await renderDatePicker({
            minDate: new Date('1900-01-01'),
            maxDate: new Date('2100-12-31'),
            errorText: 'This field is required',
        });

        // When digits that do not add up to a date are typed and focus then leaves the field
        focusSegment(SEGMENT_LABELS.year);
        pressKeys(SEGMENT_LABELS.year, ['2', '0', '2', '3']);
        pressKeys(SEGMENT_LABELS.month, ['0', '2']);
        pressKeys(SEGMENT_LABELS.day, ['3', '1']);
        leaveFieldByTabbing();
        await waitForBatchedUpdatesWithAct();

        // Then the field says the date is unusable, since calling it blank would contradict the digits on screen
        expect(screen.getByText('Please select a valid date')).toBeOnTheScreen();
        expect(screen.queryByText('This field is required')).not.toBeOnTheScreen();
    });

    it('names a part way through entry when the form is submitted from inside the field', async () => {
        // Given a field holding a date, out of which the user has taken a digit, which blocks a submit without
        // naming anything on screen because the entry is still being made
        const onFieldBlur = jest.fn();
        await renderDatePicker({value: '2024-03-17', onFieldBlur, minDate: new Date('1900-01-01'), maxDate: new Date('2100-12-31')});
        focusSegment(SEGMENT_LABELS.year);
        pressKeys(SEGMENT_LABELS.year, ['2', '0', '2']);
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText('Please select a valid date')).not.toBeOnTheScreen();

        // When the form is submitted from the field rather than by leaving it
        pressEnter(SEGMENT_LABELS.year);
        await waitForBatchedUpdatesWithAct();

        // Then the entry settles and is named, the way leaving the field would have named it
        expect(screen.getByText('Please select a valid date')).toBeOnTheScreen();
        expect(onFieldBlur).toHaveBeenLastCalledWith(true);
    });

    it('holds back the submit that finishes a date, and lets the next one through', async () => {
        // Given a month typed as a single zero, which the field reads as no date at all until it settles the zero
        // into the first month. The date the consumer holds is what a submit made on this press would store.
        let heldDate = '2024-03-17';
        const onInputChange = jest.fn((newDate: string) => {
            heldDate = newDate;
        });
        await renderDatePicker({value: '2024-03-17', onInputChange, minDate: new Date('1900-01-01'), maxDate: new Date('2100-12-31')});
        focusSegment(SEGMENT_LABELS.month);
        pressKeys(SEGMENT_LABELS.month, ['0']);
        await waitForBatchedUpdatesWithAct();
        expect(onInputChange).not.toHaveBeenCalled();

        // When the form is submitted from the field
        const heldDateBeforeFinishingPress = heldDate;
        const finishingPress = pressEnter(SEGMENT_LABELS.month);
        await waitForBatchedUpdatesWithAct();

        // Then the date is handed over, and the submit is held back, since it would have run against the date this
        // one replaced
        expect(heldDateBeforeFinishingPress).toBe('2024-03-17');
        expect(onInputChange).toHaveBeenLastCalledWith('2024-01-17');
        expect(finishingPress.wasSubmitReached).toBe(false);

        // When the form is submitted again, now that the field has nothing left to finish
        const heldDateBeforeSubmittingPress = heldDate;
        const submittingPress = pressEnter(SEGMENT_LABELS.month);
        await waitForBatchedUpdatesWithAct();

        // Then the submit runs, against the date on screen rather than the one it replaced
        expect(heldDateBeforeSubmittingPress).toBe('2024-01-17');
        expect(submittingPress.wasSubmitReached).toBe(true);
    });

    it('leaves a submit alone when the date it is made on is already finished', async () => {
        // Given a whole date typed into the field, which was handed over as the last digit landed
        const onInputChange = jest.fn();
        await renderDatePicker({value: '2024-03-17', onInputChange, minDate: new Date('1900-01-01'), maxDate: new Date('2100-12-31')});
        focusSegment(SEGMENT_LABELS.day);
        pressKeys(SEGMENT_LABELS.day, ['1', '9']);
        await waitForBatchedUpdatesWithAct();
        expect(onInputChange).toHaveBeenLastCalledWith('2024-03-19');

        // When the form is submitted from the field
        const submittingPress = pressEnter(SEGMENT_LABELS.day);
        await waitForBatchedUpdatesWithAct();

        // Then the first press is the one that submits, since the field has nothing left to add to the date
        expect(submittingPress.wasSubmitReached).toBe(true);
    });

    it('tells the form again when a submit settles into the date it already holds', async () => {
        // Given a day retyped as the single digit of the date the form already holds, which the field reads as no
        // date at all while it could still grow
        const onInputChange = jest.fn();
        await renderDatePicker({value: '1990-05-02', onInputChange, minDate: new Date('1900-01-01'), maxDate: new Date('2100-12-31')});
        focusSegment(SEGMENT_LABELS.day);
        pressKeys(SEGMENT_LABELS.day, ['2']);
        await waitForBatchedUpdatesWithAct();
        expect(onInputChange).not.toHaveBeenCalled();

        // When the form is submitted from the field
        const submittingPress = pressEnter(SEGMENT_LABELS.day);
        await waitForBatchedUpdatesWithAct();

        // Then the date is handed over even though the form already holds it, so the message that submit stored is
        // checked again rather than left under a date the field has finished
        expect(onInputChange).toHaveBeenLastCalledWith('1990-05-02');

        // Then the press is left to reach the submit, since the date it settled into is the one the submit reads
        expect(submittingPress.wasSubmitReached).toBe(true);
    });

    it('carries an entry on after a submit has settled it', async () => {
        // Given a day left holding one digit, which a submit settles into a date of its own
        const onInputChange = jest.fn();
        await renderDatePicker({value: '1990-05-15', onInputChange, minDate: new Date('1900-01-01'), maxDate: new Date('2100-12-31')});
        focusSegment(SEGMENT_LABELS.day);
        pressKeys(SEGMENT_LABELS.day, ['2']);
        await waitForBatchedUpdatesWithAct();
        pressEnter(SEGMENT_LABELS.day);
        await waitForBatchedUpdatesWithAct();
        expect(onInputChange).toHaveBeenLastCalledWith('1990-05-02');

        // When another digit is typed into that day
        pressKeys(SEGMENT_LABELS.day, ['3']);
        await waitForBatchedUpdatesWithAct();

        // Then it starts the settled day over, the same as returning to the field would, rather than being dropped.
        // The day it holds is one digit again, so the date waits for the digit that finishes it.
        expect(onInputChange).toHaveBeenLastCalledWith('1990-05-02');
        expect(screen.getByLabelText(SEGMENT_LABELS.year)).toHaveDisplayValue('1990');
        expect(screen.getByLabelText(SEGMENT_LABELS.month)).toHaveDisplayValue('05');
        expect(screen.getByLabelText(SEGMENT_LABELS.day)).toHaveDisplayValue('03');
    });

    it('stops blocking the form once a submit has finished a one digit segment', async () => {
        // Given a day left holding one digit, which the field blocks the form over while it could still grow
        const onInputChange = jest.fn();
        const onValidationErrorChange = jest.fn();
        await renderDatePicker({value: '2026-12-09', onInputChange, onValidationErrorChange, minDate: new Date('1900-01-01'), maxDate: new Date('2100-12-31')});
        focusSegment(SEGMENT_LABELS.day);
        pressKeys(SEGMENT_LABELS.day, ['2']);
        await waitForBatchedUpdatesWithAct();
        expect(onValidationErrorChange).toHaveBeenLastCalledWith('Please select a valid date');

        // When the form is submitted from the field
        const finishingPress = pressEnter(SEGMENT_LABELS.day);
        await waitForBatchedUpdatesWithAct();

        // Then the day is finished for good, so the press that follows has nothing left holding it back
        expect(finishingPress.wasSubmitReached).toBe(false);
        expect(onInputChange).toHaveBeenLastCalledWith('2026-12-02');
        expect(onValidationErrorChange).toHaveBeenLastCalledWith('');
        expect(pressEnter(SEGMENT_LABELS.day).wasSubmitReached).toBe(true);
    });

    it('carries an entry on after a submit has called it unusable', async () => {
        // Given a year a digit has been taken out of, which no submit can be made on
        const onInputChange = jest.fn();
        await renderDatePicker({value: '2026-12-08', onInputChange, minDate: new Date('1900-01-01'), maxDate: new Date('2100-12-31')});
        focusSegment(SEGMENT_LABELS.year);
        pressKeys(SEGMENT_LABELS.year, [CONST.KEYBOARD_SHORTCUTS.BACKSPACE.shortcutKey]);
        await waitForBatchedUpdatesWithAct();
        const blockedPress = pressEnter(SEGMENT_LABELS.year);
        await waitForBatchedUpdatesWithAct();
        expect(blockedPress.wasSubmitReached).toBe(false);

        // When the digit is typed back in
        pressKeys(SEGMENT_LABELS.year, ['6']);
        await waitForBatchedUpdatesWithAct();

        // Then the year it was taken out of is whole again, and the date is handed over
        expect(screen.getByLabelText(SEGMENT_LABELS.year)).toHaveDisplayValue('2026');
        expect(onInputChange).toHaveBeenLastCalledWith('2026-12-08');
    });

    it('takes back an unusable verdict as soon as the entry changes', async () => {
        // Given a year a digit has been taken out of, which a submit has already called unusable
        const onInputChange = jest.fn();
        await renderDatePicker({value: '2026-12-09', onInputChange, minDate: new Date('1900-01-01'), maxDate: new Date('2100-12-31')});
        focusSegment(SEGMENT_LABELS.year);
        pressKeys(SEGMENT_LABELS.year, [CONST.KEYBOARD_SHORTCUTS.BACKSPACE.shortcutKey]);
        await waitForBatchedUpdatesWithAct();
        pressEnter(SEGMENT_LABELS.year);
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('Please select a valid date')).toBeOnTheScreen();

        // When the digit is typed back in, which lands on the date the field already held
        pressKeys(SEGMENT_LABELS.year, ['6']);
        await waitForBatchedUpdatesWithAct();

        // Then the message goes with the entry it was about, rather than waiting for another submit
        expect(screen.getByLabelText(SEGMENT_LABELS.year)).toHaveDisplayValue('2026');
        expect(screen.queryByText('Please select a valid date')).not.toBeOnTheScreen();
    });

    it('says a typed date is out of range rather than repeating the form rule it broke', async () => {
        // Given a bounded field a form has already called blank, which is what the empty date a held back entry
        // reports looks like from the outside
        await renderDatePicker({
            minDate: new Date('2024-01-01'),
            maxDate: new Date('2024-12-31'),
            errorText: 'This field is required',
        });

        // When a date outside those bounds is typed and focus then leaves the field
        focusSegment(SEGMENT_LABELS.year);
        pressKeys(SEGMENT_LABELS.year, ['2', '0', '3', '0']);
        pressKeys(SEGMENT_LABELS.month, ['0', '5']);
        pressKeys(SEGMENT_LABELS.day, ['0', '9']);
        leaveFieldByTabbing();
        await waitForBatchedUpdatesWithAct();

        // Then the field names the range it broke, since calling it blank would contradict the date on screen
        expect(screen.getByText(/2024-12-31/)).toBeOnTheScreen();
        expect(screen.queryByText('This field is required')).not.toBeOnTheScreen();
    });

    it('holds back the form rule while the next date is being typed', async () => {
        // Given a field a form has already called blank, which is what clearing a date before typing the next one
        // leaves behind
        await renderDatePicker({
            minDate: new Date('1900-01-01'),
            maxDate: new Date('2100-12-31'),
            errorText: 'This field is required',
        });

        // When the first digits of the next date are typed
        focusSegment(SEGMENT_LABELS.year);
        pressKeys(SEGMENT_LABELS.year, ['2', '0']);
        await waitForBatchedUpdatesWithAct();

        // Then the field says nothing, since the date on screen is one the user is still writing
        expect(screen.queryByText('This field is required')).not.toBeOnTheScreen();
    });

    it('restores a year taken apart by hand when the calendar is asked for the same year back', async () => {
        // Given a field holding a date whose year the user has taken the last digit out of, which is held back as no
        // date at all, so the field still reports the date it had before
        await renderDatePicker({value: '1990-05-15', minDate: new Date('1900-01-01'), maxDate: new Date('2100-12-31')});
        focusSegment(SEGMENT_LABELS.year);
        pressKeys(SEGMENT_LABELS.year, [CONST.KEYBOARD_SHORTCUTS.BACKSPACE.shortcutKey]);
        expect(screen.getByLabelText(SEGMENT_LABELS.year).props.value).toBe('199');

        // When the same year is picked from the calendar, which hands over the date the field already holds
        fireEvent.press(screen.getByTestId('currentYearButton'));
        fireEvent.press(screen.getByTestId('year-option-1990'));
        await waitForBatchedUpdatesWithAct();

        // Then the year is whole again, rather than being left behind because the date never changed
        expect(screen.getByLabelText(SEGMENT_LABELS.year).props.value).toBe('1990');
    });

    describe('the calendar button', () => {
        it('closes a calendar that is already open', async () => {
            // Given a wide window, where the calendar sits beside the field with no overlay to press outside of
            const onPickerVisibilityChange = jest.fn();
            await renderDatePicker({onPickerVisibilityChange, shouldHideClearButton: true});
            focusSegment(SEGMENT_LABELS.year);
            expect(onPickerVisibilityChange).toHaveBeenLastCalledWith(true);

            // When the calendar button is pressed
            fireEvent.press(screen.getByLabelText('Show calendar for Date'));
            await waitForBatchedUpdatesWithAct();

            // Then it closes, rather than the press being taken as another request to open it
            expect(onPickerVisibilityChange).toHaveBeenLastCalledWith(false);
        });

        it('is what opens the calendar on a narrow window', async () => {
            // Given a narrow window, where the calendar would cover the field it is opened from
            mockWindowWidth(true);
            const onPickerVisibilityChange = jest.fn();
            await renderDatePicker({onPickerVisibilityChange});

            // When the field is typed in
            focusSegment(SEGMENT_LABELS.year);
            pressKeys(SEGMENT_LABELS.year, ['2']);

            // Then the calendar stays closed, so the digits being typed are not hidden behind it
            expect(onPickerVisibilityChange).not.toHaveBeenCalledWith(true);

            // When the calendar button is pressed instead
            fireEvent.press(screen.getByLabelText('Show calendar for Date'));
            await waitForBatchedUpdatesWithAct();

            // Then it opens, since asking for it outright is the only thing that brings it up there
            expect(onPickerVisibilityChange).toHaveBeenLastCalledWith(true);
        });

        it('stays in the field on a narrow window once a date has been typed', async () => {
            // Given a narrow window and a field holding a date, which on a wide window gives the slot to the clear button
            mockWindowWidth(true);
            await renderDatePicker({value: '2026-11-12', minDate: new Date('1900-01-01'), maxDate: new Date('2100-12-31')});

            // When the field is looked at
            // Then the calendar button is still there, since it is the only way to reach the calendar
            expect(screen.getByLabelText('Show calendar for Date')).toBeOnTheScreen();
        });
    });

    it('can be typed into on a narrow window', async () => {
        // Given a narrow window, which has no room for a calendar beside the field but a keyboard all the same
        mockWindowWidth(true);
        const onInputChange = jest.fn();
        await renderDatePicker({onInputChange});

        // When a whole date is typed
        focusSegment(SEGMENT_LABELS.year);
        pressKeys(SEGMENT_LABELS.year, ['2', '0', '2', '4']);
        pressKeys(SEGMENT_LABELS.month, ['0', '3']);
        pressKeys(SEGMENT_LABELS.day, ['1', '7']);

        // Then the field reports it, the same as it would with room for the calendar
        expect(onInputChange).toHaveBeenLastCalledWith('2024-03-17');
    });
});
