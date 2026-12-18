import FSClassContext from '@components/FSClassView/FSClassContext';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import Text from '@components/Text';

import useIsFSMasked from '@hooks/useIsFSMasked';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import DateUtils from '@libs/DateUtils';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import {addMonths, addYears, clamp, format, isSameDay, isToday, isValid, setMonth, setYear, startOfDay, startOfMonth, subMonths, subYears} from 'date-fns';
import {Str} from 'expensify-common';
import React, {useContext, useEffect, useRef, useState} from 'react';
import {View} from 'react-native';
import Animated, {useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';

import ArrowIcon from './ArrowIcon';
import Day from './Day';
import generateMonthMatrix from './generateMonthMatrix';
import MonthPickerModal from './MonthPickerModal';
import YearPickerModal from './YearPickerModal';

type CalendarPickerProps = {
    /** The selected date. Without it, no day is selected and the calendar opens on defaultMonth, or on today. When the date it opens on is outside minDate and maxDate, it opens on the nearest one. */
    value?: Date;

    /** The month the calendar shows when there is no value. When it moves to another month, the calendar moves with it. Without it, the calendar opens on today. */
    defaultMonth?: Date;

    /** A minimum date (oldest) allowed to select. The calendar can't move to a month before it. Without a valid one, it is today's date in CONST.CALENDAR_PICKER.MIN_YEAR. */
    minDate?: Date;

    /** A maximum date (latest) allowed to select. The calendar can't move to a month after it. Without a valid one, it is today's date in CONST.CALENDAR_PICKER.MAX_YEAR. */
    maxDate?: Date;

    /** Whether a day between minDate and maxDate can be selected. Unlike the bounds, it doesn't limit which months and years can be shown. */
    isDateSelectable?: (date: Date) => boolean;

    /** Day component to render for dates */
    DayComponent?: typeof Day;

    /** Called with the picked day at local midnight */
    onSelected?: (selectedDate: Date) => void;

    /**
     * Called when a month or year is picked from its own picker, with the date that pick lands on. The selection is
     * not finished, so the calendar stays open for the day press. Leave it out to have those picks only move the view.
     */
    onMonthOrYearSelected?: (selectedDate: string) => void;

    /** Optional style override for the header container */
    headerContainerStyle?: StyleProp<ViewStyle>;

    /** Optional additional style for the outermost container */
    containerStyle?: StyleProp<ViewStyle>;

    /** Whether Month/Year right-docked picker modals should keep backdrop in narrow pane context */
    shouldEnableMonthYearBackdropInNarrowPane?: boolean;

    /**
     * Moves the calendar to this month without selecting a day, so it can follow a date being typed into the input.
     * The calendar still owns its own view, so its arrows and month picker keep working between updates.
     */
    viewDate?: Date;

    /** Changes every time `viewDate` is asserted, including when it repeats the month the calendar already shows */
    viewDateVersion?: number;

    /**
     * Called once the month or year picker has closed, whether a pick was made or not. Those pickers are modals, so
     * they take focus with them, which a caller that owns the focused element has to take back.
     */
    onMonthOrYearPickerClose?: () => void;
};

/** A bound can be built from data, such as a time zone or a stored date, so an invalid one falls back to the default like a missing one, instead of making every date invalid. */
function getBound(date: Date | undefined, defaultYear: number): Date {
    return date && isValid(date) ? date : setYear(new Date(), defaultYear);
}

function CalendarPicker({
    value,
    defaultMonth,
    minDate: minDateProp,
    maxDate: maxDateProp,
    onSelected,
    onMonthOrYearSelected,
    DayComponent = Day,
    isDateSelectable,
    headerContainerStyle,
    containerStyle,
    shouldEnableMonthYearBackdropInNarrowPane = false,
    viewDate,
    viewDateVersion = 0,
    onMonthOrYearPickerClose,
}: CalendarPickerProps) {
    // A masked calendar shows a date of birth, so its day, month and year stay out of the labels FullStory records
    const isCalendarMasked = useIsFSMasked();
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();
    const styles = useThemeStyles();
    // The year and month pickers open their own modal and screen, so they take the calendar's class to stay masked for dates of birth
    const fsClass = useContext(FSClassContext);
    const themeStyles = useThemeStyles();
    const {translate, dateFnsLocale} = useLocalize();
    const pressableRef = useRef<ComponentRef<typeof View>>(null);
    const monthPressableRef = useRef<ComponentRef<typeof View>>(null);
    const minDate = getBound(minDateProp, CONST.CALENDAR_PICKER.MIN_YEAR);
    const maxDate = getBound(maxDateProp, CONST.CALENDAR_PICKER.MAX_YEAR);
    // The popover unmounts its content, so the calendar starts over every time it is reopened. A view the field has
    // already asserted is what it starts from, since a date still being typed has no committed value to fall back to.
    const [dateView, setDateView] = useState(() => viewDate ?? value ?? defaultMonth ?? new Date());
    const [appliedViewDateVersion, setAppliedViewDateVersion] = useState(viewDateVersion);
    // defaultMonth can be a new Date on every render, such as today, so the view follows it only when it moves to another month and nothing is selected.
    const validDefaultMonth = defaultMonth && isValid(defaultMonth) ? defaultMonth : undefined;
    const defaultMonthTime = validDefaultMonth && startOfMonth(validDefaultMonth).getTime();
    const [prevDefaultMonthTime, setPrevDefaultMonthTime] = useState(defaultMonthTime);
    if (defaultMonthTime !== prevDefaultMonthTime) {
        setPrevDefaultMonthTime(defaultMonthTime);
        if (!value) {
            setDateView(validDefaultMonth ?? new Date());
        }
    }

    // Catching up with the caller here rather than in an effect keeps the view and the month matrix in step within a
    // single render, so the calendar never paints the old month first.
    if (viewDate && viewDateVersion !== appliedViewDateVersion) {
        setAppliedViewDateVersion(viewDateVersion);
        setDateView(viewDate);
    }

    const currentDateView = clamp(dateView, {start: minDate, end: maxDate});
    const [isYearPickerVisible, setIsYearPickerVisible] = useState(false);
    const [isMonthPickerVisible, setIsMonthPickerVisible] = useState(false);
    const isFirstRender = useRef(true);

    const currentMonthView = currentDateView.getMonth();
    const currentYearView = currentDateView.getFullYear();
    const calendarDaysMatrix = generateMonthMatrix(currentYearView, currentMonthView);
    const initialHeight = (calendarDaysMatrix?.length || CONST.MAX_CALENDAR_PICKER_ROWS) * CONST.CALENDAR_PICKER_DAY_HEIGHT;
    const heightValue = useSharedValue(initialHeight);

    const minYear = minDate.getFullYear();
    const maxYear = maxDate.getFullYear();
    const minDay = startOfDay(minDate);
    const maxDay = startOfDay(maxDate);
    const minMonthStart = startOfMonth(minDate);
    const maxMonthStart = startOfMonth(maxDate);
    const currentMonthStart = startOfMonth(currentDateView);

    /**
     * The year and month on offer are each held to the bounds, but the date they land on need not be, since the day and
     * whichever of the two was not picked come along unchanged. The view is pulled into range on its way to the screen,
     * so the date handed over is pulled in the same way rather than disagreeing with the month being shown.
     */
    const selectMonthOrYear = (newDateView: Date) => {
        setDateView(newDateView);
        onMonthOrYearSelected?.(format(clamp(newDateView, {start: minDate, end: maxDate}), CONST.DATE.FNS_FORMAT_STRING));
    };

    const onYearSelected = (year: number) => {
        selectMonthOrYear(addYears(currentDateView, year - currentYearView));
        requestAnimationFrame(() => setIsYearPickerVisible(false));
    };

    const onMonthSelected = (month: number) => {
        selectMonthOrYear(setMonth(currentDateView, month));
        requestAnimationFrame(() => setIsMonthPickerVisible(false));
    };

    /**
     * Calls the onSelected function with the selected date.
     * @param date - The day that was selected, at local midnight.
     */
    const onDayPressed = (date: Date) => {
        setDateView(date);
        onSelected?.(date);
    };

    const isAtMinBoundary = currentMonthStart <= minMonthStart;
    const isAtMaxBoundary = currentMonthStart >= maxMonthStart;
    const isAtMinYear = currentYearView <= minYear;
    const isAtMaxYear = currentYearView >= maxYear;

    /**
     * Handles the user pressing the previous month arrow of the calendar picker.
     */
    const moveToPrevMonth = () => {
        setDateView(subMonths(currentDateView, 1));
    };

    /**
     * Handles the user pressing the next month arrow of the calendar picker.
     */
    const moveToNextMonth = () => {
        setDateView(addMonths(currentDateView, 1));
    };

    const moveToPrevYear = () => {
        setDateView(subYears(currentDateView, 1));
    };

    const moveToNextYear = () => {
        setDateView(addYears(currentDateView, 1));
    };

    const monthNames = DateUtils.getMonthNames(dateFnsLocale).map((month) => Str.UCFirst(month));
    const minMonth = currentYearView === minYear ? minDate.getMonth() : 0;
    const maxMonth = currentYearView === maxYear ? maxDate.getMonth() : monthNames.length - 1;
    const daysOfWeek = DateUtils.getDaysOfWeek(dateFnsLocale).map((day) => day.toUpperCase());
    useEffect(() => {
        if (isSmallScreenWidth || isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }

        const rowCount = calendarDaysMatrix?.length || CONST.MAX_CALENDAR_PICKER_ROWS;
        const newHeight = rowCount * CONST.CALENDAR_PICKER_DAY_HEIGHT;

        heightValue.set(withTiming(newHeight, {duration: 50}));
    }, [calendarDaysMatrix?.length, heightValue, isSmallScreenWidth]);

    const animatedStyle = useAnimatedStyle(() => {
        return {
            height: heightValue.get(),
        };
    });

    const webOnlyMarginStyle = isSmallScreenWidth ? {} : styles.mh1;
    const headerPaddingStyle = headerContainerStyle ?? themeStyles.ph3;

    const getAccessibilityState = (isSelected: boolean) => ({selected: isSelected});

    const calendarWeeks = calendarDaysMatrix?.map((week) => (
        <View
            key={`week-${week.toString()}`}
            collapsable={false}
            style={[themeStyles.flexRow, themeStyles.calendarWeekContainer]}
        >
            {week.map((day, index) => {
                const currentDate = day ? new Date(currentYearView, currentMonthView, day) : undefined;
                const isDisabled = !currentDate || currentDate < minDay || currentDate > maxDay || !(isDateSelectable?.(currentDate) ?? true);
                const isSelected = !!currentDate && !!value && isSameDay(value, currentDate);
                const isCurrentDay = !!currentDate && isToday(currentDate);
                const handleOnPress = () => {
                    if (!currentDate || isDisabled) {
                        return;
                    }

                    onDayPressed(currentDate);
                };
                const key = `${index}_day-${day}`;
                const longDateLabel = currentDate ? DateUtils.formatToLongDateWithWeekday(currentDate, dateFnsLocale) : '';
                // Screen readers can't see today's fill, so today's label says it too
                const accessibilityDateLabel = isCurrentDay ? translate('common.todayDateLabel', longDateLabel) : longDateLabel;
                return (
                    <PressableWithoutFeedback
                        key={key}
                        disabled={isDisabled}
                        onPress={handleOnPress}
                        style={themeStyles.calendarDayRoot}
                        accessibilityLabel={isCalendarMasked ? '' : accessibilityDateLabel}
                        accessibilityHint=""
                        accessibilityState={getAccessibilityState(isSelected)}
                        aria-selected={isSelected}
                        tabIndex={day ? 0 : -1}
                        accessible={!!day}
                        accessibilityElementsHidden={!day}
                        importantForAccessibility={day ? 'auto' : 'no-hide-descendants'}
                        dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
                        role={CONST.ROLE.BUTTON}
                        sentryLabel={CONST.SENTRY_LABEL.CALENDAR_PICKER.DAY}
                    >
                        {({hovered, pressed}) => (
                            <DayComponent
                                selected={isSelected}
                                disabled={isDisabled}
                                hovered={hovered}
                                pressed={pressed}
                                today={isCurrentDay}
                            >
                                {day}
                            </DayComponent>
                        )}
                    </PressableWithoutFeedback>
                );
            })}
        </View>
    ));

    return (
        <View style={[themeStyles.pb4, themeStyles.pt1, containerStyle]}>
            <View
                style={[themeStyles.calendarHeader, themeStyles.flexRow, themeStyles.justifyContentBetween, themeStyles.alignItemsCenter, themeStyles.gap3, headerPaddingStyle]}
                dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
            >
                <View style={[themeStyles.alignItemsCenter, themeStyles.flexRow, {flex: 3}]}>
                    <PressableWithFeedback
                        shouldUseAutoHitSlop={false}
                        testID="prev-month-arrow"
                        disabled={isAtMinBoundary}
                        onPress={moveToPrevMonth}
                        hoverDimmingValue={1}
                        accessibilityLabel={translate('common.previousMonth')}
                        role={CONST.ROLE.BUTTON}
                        sentryLabel={CONST.SENTRY_LABEL.CALENDAR_PICKER.PREV_MONTH}
                    >
                        <ArrowIcon
                            disabled={isAtMinBoundary}
                            direction={CONST.DIRECTION.LEFT}
                        />
                    </PressableWithFeedback>
                    <View style={[themeStyles.flex1, themeStyles.alignItemsCenter]}>
                        <PressableWithFeedback
                            onPress={() => {
                                monthPressableRef?.current?.blur();
                                setIsMonthPickerVisible(true);
                            }}
                            ref={monthPressableRef}
                            style={[themeStyles.alignItemsCenter]}
                            wrapperStyle={[themeStyles.alignItemsCenter]}
                            hoverDimmingValue={1}
                            disabled={maxMonth <= minMonth}
                            testID="currentMonthButton"
                            // A masked calendar names the button from its visible (masked) month and keeps the fixed "Current month" as the hint
                            accessibilityLabel={isCalendarMasked ? '' : `${monthNames.at(currentMonthView)}, ${translate('common.currentMonth')}`}
                            accessibilityHint={isCalendarMasked ? translate('common.currentMonth') : undefined}
                            role={CONST.ROLE.BUTTON}
                            sentryLabel={CONST.SENTRY_LABEL.CALENDAR_PICKER.MONTH_PICKER}
                        >
                            <Text
                                style={themeStyles.sidebarLinkTextBold}
                                testID="currentMonthText"
                                numberOfLines={1}
                            >
                                {monthNames.at(currentMonthView)}
                            </Text>
                        </PressableWithFeedback>
                    </View>
                    <PressableWithFeedback
                        shouldUseAutoHitSlop={false}
                        testID="next-month-arrow"
                        disabled={isAtMaxBoundary}
                        onPress={moveToNextMonth}
                        hoverDimmingValue={1}
                        accessibilityLabel={translate('common.nextMonth')}
                        role={CONST.ROLE.BUTTON}
                        sentryLabel={CONST.SENTRY_LABEL.CALENDAR_PICKER.NEXT_MONTH}
                    >
                        <ArrowIcon disabled={isAtMaxBoundary} />
                    </PressableWithFeedback>
                </View>
                <View style={[themeStyles.alignItemsCenter, themeStyles.flexRow, {flex: 2}]}>
                    <PressableWithFeedback
                        shouldUseAutoHitSlop={false}
                        testID="prev-year-arrow"
                        disabled={isAtMinYear}
                        onPress={moveToPrevYear}
                        hoverDimmingValue={1}
                        accessibilityLabel={translate('common.previousYear')}
                        role={CONST.ROLE.BUTTON}
                        sentryLabel={CONST.SENTRY_LABEL.CALENDAR_PICKER.PREV_YEAR}
                    >
                        <ArrowIcon
                            disabled={isAtMinYear}
                            direction={CONST.DIRECTION.LEFT}
                        />
                    </PressableWithFeedback>
                    <View style={[themeStyles.flex1, themeStyles.alignItemsCenter]}>
                        <PressableWithFeedback
                            onPress={() => {
                                pressableRef?.current?.blur();
                                setIsYearPickerVisible(true);
                            }}
                            ref={pressableRef}
                            style={[themeStyles.alignItemsCenter]}
                            wrapperStyle={[themeStyles.alignItemsCenter]}
                            hoverDimmingValue={1}
                            disabled={maxYear <= minYear}
                            testID="currentYearButton"
                            accessibilityLabel={isCalendarMasked ? '' : `${currentYearView}, ${translate('common.currentYear')}`}
                            accessibilityHint={isCalendarMasked ? translate('common.currentYear') : undefined}
                            role={CONST.ROLE.BUTTON}
                            sentryLabel={CONST.SENTRY_LABEL.CALENDAR_PICKER.YEAR_PICKER}
                        >
                            <Text
                                style={themeStyles.sidebarLinkTextBold}
                                testID="currentYearText"
                            >
                                {currentYearView}
                            </Text>
                        </PressableWithFeedback>
                    </View>
                    <PressableWithFeedback
                        shouldUseAutoHitSlop={false}
                        testID="next-year-arrow"
                        disabled={isAtMaxYear}
                        onPress={moveToNextYear}
                        hoverDimmingValue={1}
                        accessibilityLabel={translate('common.nextYear')}
                        role={CONST.ROLE.BUTTON}
                        sentryLabel={CONST.SENTRY_LABEL.CALENDAR_PICKER.NEXT_YEAR}
                    >
                        <ArrowIcon disabled={isAtMaxYear} />
                    </PressableWithFeedback>
                </View>
            </View>
            <View style={[themeStyles.flexRow, webOnlyMarginStyle]}>
                {daysOfWeek.map((dayOfWeek) => (
                    <View
                        key={dayOfWeek}
                        style={[themeStyles.calendarDayRoot, themeStyles.flex1, themeStyles.justifyContentCenter, themeStyles.alignItemsCenter]}
                        dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
                    >
                        <Text style={themeStyles.sidebarLinkTextBold}>{dayOfWeek[0]}</Text>
                    </View>
                ))}
            </View>
            {/* On mobile (isSmallScreenWidth is always true on native), the height animation is skipped
                so using Animated.View is unnecessary. Using a plain View with collapsable={false} avoids
                activating Reanimated's Fabric commit hook, which on Android can interfere with React's
                reconciliation of child view styles and prevent day-selection background changes from painting. */}
            {isSmallScreenWidth ? (
                <View
                    collapsable={false}
                    style={[webOnlyMarginStyle, themeStyles.calendarBodyContainer]}
                >
                    {calendarWeeks}
                </View>
            ) : (
                <Animated.View
                    collapsable={false}
                    style={[webOnlyMarginStyle, animatedStyle]}
                >
                    {calendarWeeks}
                </Animated.View>
            )}
            <YearPickerModal
                isVisible={isYearPickerVisible}
                minYear={minYear}
                maxYear={maxYear}
                currentYear={currentYearView}
                onYearChange={onYearSelected}
                onClose={() => {
                    setIsYearPickerVisible(false);
                    onMonthOrYearPickerClose?.();
                }}
                shouldEnableBackdropInNarrowPane={shouldEnableMonthYearBackdropInNarrowPane}
                forwardedFSClass={fsClass}
            />
            <MonthPickerModal
                isVisible={isMonthPickerVisible}
                currentMonth={currentMonthView}
                minMonth={minMonth}
                maxMonth={maxMonth}
                onMonthChange={onMonthSelected}
                onClose={() => {
                    setIsMonthPickerVisible(false);
                    onMonthOrYearPickerClose?.();
                }}
                shouldEnableBackdropInNarrowPane={shouldEnableMonthYearBackdropInNarrowPane}
                forwardedFSClass={fsClass}
            />
        </View>
    );
}

export default CalendarPicker;
