import CalendarPicker from '@components/DatePicker/CalendarPicker';
import MenuItem from '@components/MenuItem';
import SearchFilterDraftContext from '@components/Search/hooks/SearchFilterDraftContext';
import useFilterDraftState from '@components/Search/hooks/useFilterDraftState';
import type {SearchDatePreset} from '@components/Search/types';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import SpacerView from '@components/SpacerView';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import DateUtils from '@libs/DateUtils';
import type {SearchDateValues} from '@libs/SearchQueryUtils';
import {getDateRangeDisplayValueFromFormValue, getEmptyDateValues, getRangeBoundariesFromFormValue, getRangeQueryValue, isSearchDatePreset} from '@libs/SearchQueryUtils';
import type {SearchDateModifier, SearchDateModifierLower} from '@libs/SearchUIUtils';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ComponentType, Ref} from 'react';

import {authTokenTypeSelector} from '@selectors/Session';
import {format} from 'date-fns';
import React, {useContext, useEffect, useImperativeHandle, useRef, useState} from 'react';
import {View} from 'react-native';

import type {RangeDatePickerProps} from './RangeDatePicker';

import RangeDatePicker from './RangeDatePicker';

type CustomDateModifier = Exclude<SearchDateModifier, typeof CONST.SEARCH.DATE_MODIFIERS.RANGE>;

const CUSTOM_DATE_MODIFIER_TRANSLATION_KEYS: {
    [Modifier in CustomDateModifier]: Extract<SearchDateModifierLower, Lowercase<Modifier>>;
} = {
    [CONST.SEARCH.DATE_MODIFIERS.ON]: 'on',
    [CONST.SEARCH.DATE_MODIFIERS.BEFORE]: 'before',
    [CONST.SEARCH.DATE_MODIFIERS.AFTER]: 'after',
};

/** Presets that start a new group (previous periods, then rolling ranges), so a divider is shown above them */
const PRESET_GROUP_STARTS = new Set<SearchDatePreset>([CONST.SEARCH.DATE_PRESETS.LAST_WEEK, CONST.SEARCH.DATE_PRESETS.LAST_30_DAYS]);

const normalizeDateValues = (dateValues: Partial<SearchDateValues> | SearchDateValues): SearchDateValues => ({
    ...getEmptyDateValues(),
    ...dateValues,
});

const getExclusiveDateValues = (dateModifier: SearchDateModifier, value: string | undefined): SearchDateValues => {
    const exclusiveValues = getEmptyDateValues();
    exclusiveValues[dateModifier] = value;
    return exclusiveValues;
};

function getCustomDateModifierFromDateValues(dateValues: SearchDateValues, allowedCustomDateModifiers: readonly CustomDateModifier[]): CustomDateModifier {
    const onValue = dateValues[CONST.SEARCH.DATE_MODIFIERS.ON];

    if (onValue && !isSearchDatePreset(onValue) && allowedCustomDateModifiers.includes(CONST.SEARCH.DATE_MODIFIERS.ON)) {
        return CONST.SEARCH.DATE_MODIFIERS.ON;
    }

    if (dateValues[CONST.SEARCH.DATE_MODIFIERS.BEFORE] && allowedCustomDateModifiers.includes(CONST.SEARCH.DATE_MODIFIERS.BEFORE)) {
        return CONST.SEARCH.DATE_MODIFIERS.BEFORE;
    }

    if (dateValues[CONST.SEARCH.DATE_MODIFIERS.AFTER] && allowedCustomDateModifiers.includes(CONST.SEARCH.DATE_MODIFIERS.AFTER)) {
        return CONST.SEARCH.DATE_MODIFIERS.AFTER;
    }

    return allowedCustomDateModifiers.at(0) ?? CONST.SEARCH.DATE_MODIFIERS.ON;
}

function isCustomDateModifier(dateModifier: SearchDateModifier | null): dateModifier is CustomDateModifier {
    return !!dateModifier && dateModifier !== CONST.SEARCH.DATE_MODIFIERS.RANGE;
}

type DatePresetFilterBaseHandle = {
    getDateValues: () => SearchDateValues;

    /** Gets the formatted range display text for current date values */
    getRangeDisplayText: () => string;

    clearDateValues: () => void;

    /** Sets the date value of the selected date modifier to the ephemeral date value (the selected date in calendar) */
    setDateValueOfSelectedDateModifier: () => void;

    clearDateValueOfSelectedDateModifier: () => void;

    /** Restores the Range value to what it was when Range mode was entered, discarding any unsaved ephemeral picks */
    restoreRangeToEntrySnapshot: () => void;

    resetDateValuesToDefault: () => void;

    /** Validates the selected date modifier input */
    validate: () => boolean;
};

type DatePresetFilterBaseProps = {
    defaultDateValues: SearchDateValues;
    selectedDateModifier: SearchDateModifier | null;
    onSelectDateModifier: (dateModifier: SearchDateModifier | null) => void;
    presets?: SearchDatePreset[];

    /** Whether to show the "Custom date" (On/After/Before) option. Defaults to true. */
    shouldShowCustomDate?: boolean;

    /** Defaults to On, Before and After */
    allowedCustomDateModifiers?: readonly CustomDateModifier[];

    /** Whether the search advanced filters form Onyx data is loading or not */
    isSearchAdvancedFiltersFormLoading?: boolean;

    onDateValuesChange?: (dateValues: SearchDateValues) => void;
    onRangeValidationErrorChange?: (shouldShowRangeError: boolean) => void;

    /** Force vertical stacking of calendars in range picker */
    forceVerticalCalendars?: boolean;

    /** Replaces the built-in range calendars without changing how range values are saved. */
    RangePicker?: ComponentType<RangeDatePickerProps>;

    ref: Ref<DatePresetFilterBaseHandle>;
};

/**
 * SearchDatePresetFilterBase is a partially controlled component:
 * - The selected date modifier is controlled.
 * - The date values are uncontrolled. This avoids duplicating the setDateValue logic and exposing ephemeral picker state.
 *
 * There are cases where the parent is required to alter the internal date values, e.g. reset values. In those cases, use the ref handle.
 */
function DatePresetFilterBase({
    defaultDateValues,
    selectedDateModifier,
    onSelectDateModifier,
    presets,
    shouldShowCustomDate = true,
    allowedCustomDateModifiers = CONST.SEARCH.CUSTOM_DATE_MODIFIERS,
    isSearchAdvancedFiltersFormLoading,
    onDateValuesChange,
    onRangeValidationErrorChange,
    forceVerticalCalendars = false,
    RangePicker = RangeDatePicker,
    ref,
}: DatePresetFilterBaseProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate, dateFnsLocale} = useLocalize();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});

    const shouldShowHorizontalRule = !!presets?.length;
    const customDateTitle = translate('search.filters.date.customDate');
    const customRangeTitle = translate('search.filters.date.customRange');
    const normalizedDefaultDateValues = normalizeDateValues(defaultDateValues);

    const getRangeDisplayTextFromDateValues = (dateValues: SearchDateValues) => {
        const rangeValue = dateValues[CONST.SEARCH.DATE_MODIFIERS.RANGE];
        if (!rangeValue) {
            return '';
        }
        return getDateRangeDisplayValueFromFormValue(dateFnsLocale, rangeValue, dateValues[CONST.SEARCH.DATE_MODIFIERS.AFTER], dateValues[CONST.SEARCH.DATE_MODIFIERS.BEFORE]);
    };

    const getRangeEphemeralValuesFromDateValues = (dateValues: SearchDateValues) => {
        const rangeBoundaries = getRangeBoundariesFromFormValue(dateValues[CONST.SEARCH.DATE_MODIFIERS.RANGE]);

        return {
            from: rangeBoundaries.from,
            to: rangeBoundaries.to,
        };
    };

    const notifyDateValuesChange = (values: SearchDateValues) => {
        onDateValuesChange?.(values);
    };

    const [dateValues, setDateValues] = useState<SearchDateValues>(normalizedDefaultDateValues);
    const markDraftChanged = useContext(SearchFilterDraftContext);
    const dateValuesRef = useRef<SearchDateValues>(normalizedDefaultDateValues);
    const [focusedPresetKey, setFocusedPresetKey] = useState<string | null>(null);
    const updateDateValues = (updater: SearchDateValues | ((prevDateValues: SearchDateValues) => SearchDateValues), shouldNotify = true) => {
        const nextDateValues = typeof updater === 'function' ? updater(dateValuesRef.current) : updater;
        dateValuesRef.current = nextDateValues;
        setDateValues(nextDateValues);

        if (shouldNotify) {
            notifyDateValuesChange(nextDateValues);
        }
    };

    useEffect(() => {
        if (isSearchAdvancedFiltersFormLoading) {
            return;
        }

        const currentDateValues = dateValuesRef.current;
        const hasDefaultValuesChanged =
            currentDateValues[CONST.SEARCH.DATE_MODIFIERS.ON] !== normalizedDefaultDateValues[CONST.SEARCH.DATE_MODIFIERS.ON] ||
            currentDateValues[CONST.SEARCH.DATE_MODIFIERS.AFTER] !== normalizedDefaultDateValues[CONST.SEARCH.DATE_MODIFIERS.AFTER] ||
            currentDateValues[CONST.SEARCH.DATE_MODIFIERS.BEFORE] !== normalizedDefaultDateValues[CONST.SEARCH.DATE_MODIFIERS.BEFORE] ||
            currentDateValues[CONST.SEARCH.DATE_MODIFIERS.RANGE] !== normalizedDefaultDateValues[CONST.SEARCH.DATE_MODIFIERS.RANGE];

        if (!hasDefaultValuesChanged) {
            return;
        }

        dateValuesRef.current = normalizedDefaultDateValues;

        setDateValues(normalizedDefaultDateValues);
    }, [isSearchAdvancedFiltersFormLoading, normalizedDefaultDateValues]);

    const setDateValue = (dateModifier: SearchDateModifier, value: string | undefined) => {
        updateDateValues((prevDateValues) => {
            if (dateModifier === CONST.SEARCH.DATE_MODIFIERS.ON && isSearchDatePreset(value)) {
                return getExclusiveDateValues(dateModifier, value);
            }

            if (dateModifier === CONST.SEARCH.DATE_MODIFIERS.RANGE) {
                return {...prevDateValues, [dateModifier]: value};
            }

            if (dateModifier !== CONST.SEARCH.DATE_MODIFIERS.ON && isSearchDatePreset(prevDateValues[CONST.SEARCH.DATE_MODIFIERS.ON])) {
                return {
                    ...prevDateValues,
                    [dateModifier]: value,
                    [CONST.SEARCH.DATE_MODIFIERS.ON]: undefined,
                };
            }

            return {...prevDateValues, [dateModifier]: value};
        });
    };

    const setExclusiveDateValue = (dateModifier: SearchDateModifier, value: string | undefined) => {
        markDraftChanged();
        updateDateValues(getExclusiveDateValues(dateModifier, value));
    };

    const dateOn = dateValues[CONST.SEARCH.DATE_MODIFIERS.ON];
    const dateAfter = dateValues[CONST.SEARCH.DATE_MODIFIERS.AFTER];
    const dateBefore = dateValues[CONST.SEARCH.DATE_MODIFIERS.BEFORE];
    const dateDisplayValues: SearchDateValues = {
        // dateOn could be a preset e.g. Last month which should not be displayed as the On field
        [CONST.SEARCH.DATE_MODIFIERS.ON]: isSearchDatePreset(dateOn) ? undefined : dateOn,
        [CONST.SEARCH.DATE_MODIFIERS.AFTER]: dateAfter,
        [CONST.SEARCH.DATE_MODIFIERS.BEFORE]: dateBefore,
        [CONST.SEARCH.DATE_MODIFIERS.RANGE]: dateValues[CONST.SEARCH.DATE_MODIFIERS.RANGE] ? 'range' : undefined,
    };

    const getInitialEphemeralDateValue = (dateModifier: SearchDateModifier | null) => (dateModifier ? dateDisplayValues[dateModifier] : undefined);
    const [ephemeralDateValue, setEphemeralDateValue] = useFilterDraftState<string | undefined>(() => getInitialEphemeralDateValue(selectedDateModifier));
    const resetEphemeralDateValue = (dateModifier: SearchDateModifier | null) => setEphemeralDateValue(getInitialEphemeralDateValue(dateModifier));

    const [rangeEphemeralValues, setRangeEphemeralValues] = useFilterDraftState<{from?: string; to?: string}>(() => getRangeEphemeralValuesFromDateValues(normalizedDefaultDateValues));

    // Synchronize dateValues when rangeEphemeralValues change, keeping the side effect
    // out of the setRangeEphemeralValues state updater to avoid unpredictable batching on Android.
    useEffect(() => {
        if (selectedDateModifier !== CONST.SEARCH.DATE_MODIFIERS.RANGE) {
            return;
        }

        setDateValue(CONST.SEARCH.DATE_MODIFIERS.RANGE, getRangeQueryValue(rangeEphemeralValues.from, rangeEphemeralValues.to) || undefined);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rangeEphemeralValues.from, rangeEphemeralValues.to]);

    // Used to discard unsaved range picks when the user leaves Range mode without saving.
    const rangeEntrySnapshotRef = useRef<string | undefined>(undefined);

    const selectDateModifier = (dateModifier: SearchDateModifier | null) => {
        const isSwitchingBetweenCustomDateModifiers = isCustomDateModifier(selectedDateModifier) && isCustomDateModifier(dateModifier);
        if (!isSwitchingBetweenCustomDateModifiers) {
            resetEphemeralDateValue(dateModifier);
        }

        onRangeValidationErrorChange?.(false);

        if (dateModifier === CONST.SEARCH.DATE_MODIFIERS.RANGE) {
            const currentDateValues = dateValuesRef.current;
            rangeEntrySnapshotRef.current = currentDateValues[CONST.SEARCH.DATE_MODIFIERS.RANGE];
            setRangeEphemeralValues(getRangeEphemeralValuesFromDateValues(currentDateValues));
        }

        onSelectDateModifier(dateModifier);
    };

    const validate = () => {
        if (selectedDateModifier !== CONST.SEARCH.DATE_MODIFIERS.RANGE) {
            onRangeValidationErrorChange?.(false);
            return true;
        }

        const isValid = !!(rangeEphemeralValues.from && rangeEphemeralValues.to);
        onRangeValidationErrorChange?.(!isValid);
        return isValid;
    };

    useImperativeHandle(
        ref,
        () => ({
            getDateValues() {
                return dateValuesRef.current;
            },

            getRangeDisplayText() {
                return getRangeDisplayTextFromDateValues(dateValuesRef.current);
            },

            resetDateValuesToDefault() {
                updateDateValues(normalizedDefaultDateValues);
                onRangeValidationErrorChange?.(false);
            },

            validate() {
                return validate();
            },

            clearDateValues() {
                updateDateValues(getEmptyDateValues());
                setEphemeralDateValue(undefined);
                setRangeEphemeralValues({});
                onRangeValidationErrorChange?.(false);
            },

            setDateValueOfSelectedDateModifier() {
                if (!selectedDateModifier) {
                    return;
                }

                const updatedValue =
                    selectedDateModifier === CONST.SEARCH.DATE_MODIFIERS.RANGE ? getRangeQueryValue(rangeEphemeralValues.from, rangeEphemeralValues.to) || undefined : ephemeralDateValue;
                if (updatedValue === undefined) {
                    return;
                }

                updateDateValues(getExclusiveDateValues(selectedDateModifier, updatedValue));
            },

            clearDateValueOfSelectedDateModifier() {
                if (!selectedDateModifier) {
                    return;
                }

                const currentDateValues = dateValuesRef.current;
                updateDateValues({...currentDateValues, [selectedDateModifier]: undefined});

                if (selectedDateModifier === CONST.SEARCH.DATE_MODIFIERS.RANGE) {
                    setRangeEphemeralValues({});
                } else {
                    setEphemeralDateValue(undefined);
                }

                onRangeValidationErrorChange?.(false);
            },

            restoreRangeToEntrySnapshot() {
                const updatedValues = {
                    ...dateValuesRef.current,
                    [CONST.SEARCH.DATE_MODIFIERS.RANGE]: rangeEntrySnapshotRef.current,
                };

                updateDateValues(updatedValues);
                setRangeEphemeralValues(getRangeEphemeralValuesFromDateValues(updatedValues));
                onRangeValidationErrorChange?.(false);
            },
        }),
        [
            ephemeralDateValue,
            setRangeEphemeralValues,
            setEphemeralDateValue,
            getRangeDisplayTextFromDateValues,
            getRangeEphemeralValuesFromDateValues,
            normalizedDefaultDateValues,
            onRangeValidationErrorChange,
            rangeEphemeralValues.from,
            rangeEphemeralValues.to,
            selectedDateModifier,
            updateDateValues,
            validate,
        ],
    );

    const rangeDescription = getRangeDisplayTextFromDateValues(dateValues) || undefined;
    const customDateModifier = getCustomDateModifierFromDateValues(dateValues, allowedCustomDateModifiers);

    let customDateDescription;
    const customDateValue = dateDisplayValues[customDateModifier];
    if (!customDateValue) {
        customDateDescription = undefined;
    } else {
        customDateDescription = `${translate(`common.${CUSTOM_DATE_MODIFIER_TRANSLATION_KEYS[customDateModifier]}`)} ${customDateValue}`;
    }
    const handleSingleDateSelected = (date: Date) => {
        setEphemeralDateValue(format(date, CONST.DATE.FNS_FORMAT_STRING));
    };
    // Opening a custom date takes the focused row away without a blur, so its highlight is cleared here.
    const openCustomDateMode = (dateModifier: SearchDateModifier) => {
        setFocusedPresetKey(null);
        selectDateModifier(dateModifier);
    };

    if (!selectedDateModifier) {
        return (
            <>
                <View onBlur={() => setFocusedPresetKey(null)}>
                    {presets?.map((preset, index) => (
                        <React.Fragment key={preset}>
                            {index > 0 && PRESET_GROUP_STARTS.has(preset) && (
                                <SpacerView
                                    shouldShow
                                    style={[StyleUtils.getBorderColorStyle(theme.border), styles.mh3]}
                                />
                            )}
                            <SingleSelectListItem
                                showTooltip
                                item={{
                                    keyForList: preset,
                                    text: translate(`search.filters.date.presets.${preset}`),
                                    isSelected: dateValues[CONST.SEARCH.DATE_MODIFIERS.ON] === preset,
                                }}
                                onSelectRow={() => setExclusiveDateValue(CONST.SEARCH.DATE_MODIFIERS.ON, preset)}
                                wrapperStyle={[styles.flexReset, styles.optionRowCompact]}
                                isFocused={focusedPresetKey === preset}
                                isFocusVisible={focusedPresetKey === preset}
                                onFocus={() => setFocusedPresetKey(preset)}
                                shouldSyncFocus={false}
                            />
                        </React.Fragment>
                    ))}
                </View>
                {shouldShowHorizontalRule && (
                    <SpacerView
                        shouldShow
                        style={[StyleUtils.getBorderColorStyle(theme.border), styles.mh3]}
                    />
                )}
                <View
                    dataSet={{[CONST.ADVANCED_FILTERS_ARROW_ROWS_ELEMENT]: true}}
                    onBlur={() => setFocusedPresetKey(null)}
                >
                    {shouldShowCustomDate && (
                        <View onFocus={() => setFocusedPresetKey(customDateModifier)}>
                            <MenuItem.Root
                                sentryLabel={CONST.SENTRY_LABEL.DATE_FILTER.CUSTOM_DATE_ITEM}
                                isCompact
                                style={focusedPresetKey === customDateModifier && StyleUtils.getButtonBackgroundColorStyle(CONST.BUTTON_STATES.ACTIVE, true)}
                                onPress={() => callIfAuthenticated(() => openCustomDateMode(customDateModifier), session)()}
                            >
                                <MenuItem.Row>
                                    <MenuItem.Content>
                                        <MenuItem.Title>{customDateTitle}</MenuItem.Title>
                                        {!!customDateDescription && <MenuItem.Description>{customDateDescription}</MenuItem.Description>}
                                    </MenuItem.Content>
                                    <MenuItem.Trailing>
                                        <MenuItem.Chevron />
                                    </MenuItem.Trailing>
                                </MenuItem.Row>
                            </MenuItem.Root>
                        </View>
                    )}
                    <View onFocus={() => setFocusedPresetKey(CONST.SEARCH.DATE_MODIFIERS.RANGE)}>
                        <MenuItem.Root
                            sentryLabel={CONST.SENTRY_LABEL.DATE_FILTER.CUSTOM_RANGE_ITEM}
                            isCompact
                            style={focusedPresetKey === CONST.SEARCH.DATE_MODIFIERS.RANGE && StyleUtils.getButtonBackgroundColorStyle(CONST.BUTTON_STATES.ACTIVE, true)}
                            onPress={() => callIfAuthenticated(() => openCustomDateMode(CONST.SEARCH.DATE_MODIFIERS.RANGE), session)()}
                        >
                            <MenuItem.Row>
                                <MenuItem.Content>
                                    <MenuItem.Title>{customRangeTitle}</MenuItem.Title>
                                    {!!rangeDescription && <MenuItem.Description>{rangeDescription}</MenuItem.Description>}
                                </MenuItem.Content>
                                <MenuItem.Trailing>
                                    <MenuItem.Chevron />
                                </MenuItem.Trailing>
                            </MenuItem.Row>
                        </MenuItem.Root>
                    </View>
                </View>
            </>
        );
    }

    if (selectedDateModifier === CONST.SEARCH.DATE_MODIFIERS.RANGE) {
        return (
            <RangePicker
                fromValue={rangeEphemeralValues.from}
                toValue={rangeEphemeralValues.to}
                onFromSelected={(date) => {
                    setRangeEphemeralValues((prev) => ({...prev, from: date}));
                    onRangeValidationErrorChange?.(false);
                }}
                onToSelected={(date) => {
                    setRangeEphemeralValues((prev) => ({...prev, to: date}));
                    onRangeValidationErrorChange?.(false);
                }}
                forceVertical={forceVerticalCalendars}
            />
        );
    }

    return (
        <>
            <CalendarPicker
                value={DateUtils.parseCalendarDate(ephemeralDateValue)}
                onSelected={handleSingleDateSelected}
                isDateSelectable={DateUtils.isWithinCalendarPickerRange}
            />
            {allowedCustomDateModifiers.length > 1 && (
                <>
                    <SpacerView
                        shouldShow
                        style={[StyleUtils.getBorderColorStyle(theme.border), styles.mh3]}
                    />
                    {allowedCustomDateModifiers.map((dateModifier) => (
                        <SingleSelectListItem
                            key={dateModifier}
                            showTooltip
                            item={{
                                keyForList: dateModifier,
                                text: translate(`common.${CUSTOM_DATE_MODIFIER_TRANSLATION_KEYS[dateModifier]}`),
                                isSelected: selectedDateModifier === dateModifier,
                            }}
                            onSelectRow={() => selectDateModifier(dateModifier)}
                            wrapperStyle={[styles.flexReset, styles.optionRowCompact]}
                        />
                    ))}
                </>
            )}
        </>
    );
}

export type {CustomDateModifier, SearchDateValues, DatePresetFilterBaseHandle as SearchDatePresetFilterBaseHandle};

export default DatePresetFilterBase;
