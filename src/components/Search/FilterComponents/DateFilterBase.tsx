import Button from '@components/Button';
import FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderWithBackButton from '@components/HeaderWithBackButton';
import ScrollView from '@components/ScrollView';
import useFilterDraftState from '@components/Search/hooks/useFilterDraftState';
import {completeFilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
import type {FilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
import type {SearchDatePreset} from '@components/Search/types';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import usePressLoading from '@hooks/usePressLoading';
import useThemeStyles from '@hooks/useThemeStyles';

import {getDateModifierTitle, getDateRangeDisplayValueFromFormValue, getEmptyDateValues} from '@libs/SearchQueryUtils';
import type {SearchDateModifier} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';

import type {ComponentType} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React, {useEffect, useImperativeHandle, useRef, useState} from 'react';
import {View} from 'react-native';

import type {SearchDatePresetFilterBaseHandle, SearchDateValues} from './DatePresetFilterBase';
import type {RangeDatePickerProps} from './RangeDatePicker';

import DatePresetFilterBase from './DatePresetFilterBase';

type DateFilterBaseHandle = {
    /** Gets the current date values from the filter */
    getDateValues: () => SearchDateValues;
    /** Handles back navigation by closing the active date modifier before leaving the screen */
    goBack: () => void;
    save: () => void;
};

type DateFilterBaseProps = {
    /** The title displayed in the header. Required when shouldShowHeader is true. */
    title?: string;
    /** Default date values to initialize the filter with */
    defaultDateValues: SearchDateValues;
    /** The date presets to display (e.g. "This month", "Last month") */
    presets: SearchDatePreset[];
    /** Whether to show the "Custom date" (On/After/Before) option. Defaults to true. */
    shouldShowCustomDate?: boolean;
    /** Whether the search advanced filters form Onyx data is loading or not */
    isSearchAdvancedFiltersFormLoading?: boolean;
    /** Callback when the back button is pressed. Required when shouldShowHeader is true. */
    onBackButtonPress?: () => void;
    /** Callback when the filter is submitted with the selected date values */
    onSubmit: FilterUpdate<SearchDateValues>;
    /** Callback when the filter is reset, used to persist cleared values without triggering navigation */
    onReset?: (values: SearchDateValues) => void;
    /** Callback when a date value changes (e.g. preset click or calendar save) */
    onDateValuesChange?: (values: SearchDateValues) => void;
    /** Controlled selected date modifier */
    selectedDateModifier?: SearchDateModifier | null;
    /** Callback for controlled selected date modifier */
    onSelectDateModifier?: (dateModifier: SearchDateModifier | null) => void;
    /** Callback when the date modifier screen is opened or closed (on/after/before) */
    onDateModifierChange?: (isOpen: boolean) => void;
    shouldShowActionButtons?: boolean;
    /** If true, the Reset/Save buttons are only shown when a date modifier is selected. */
    shouldShowButtonsOnlyWithDateModifier?: boolean;
    /** Whether to render the built-in HeaderWithBackButton. Defaults to true. */
    shouldShowHeader?: boolean;
    /** Replaces the built-in calendars and their range summary with a self-contained range editor. */
    RangePicker?: ComponentType<RangeDatePickerProps>;
    ref?: React.Ref<DateFilterBaseHandle>;
    style?: StyleProp<ViewStyle>;
};

// Component uses ref as a prop, which is supported in modern React.
function DateFilterBase({
    title,
    defaultDateValues,
    presets,
    shouldShowCustomDate,
    isSearchAdvancedFiltersFormLoading,
    onBackButtonPress,
    onSubmit,
    onReset,
    onDateValuesChange,
    onDateModifierChange,
    shouldShowActionButtons: shouldShowActionButtonsProp = true,
    shouldShowButtonsOnlyWithDateModifier = false,
    shouldShowHeader = true,
    RangePicker,
    ref,
    selectedDateModifier: selectedDateModifierProp,
    onSelectDateModifier,
    style,
}: DateFilterBaseProps) {
    const styles = useThemeStyles();
    const {translate, dateFnsLocale} = useLocalize();
    const {isLoading, startWithLoading} = usePressLoading();

    const normalizedDefaultDateValues = {...getEmptyDateValues(), ...defaultDateValues};
    const searchDatePresetFilterBaseRef = useRef<SearchDatePresetFilterBaseHandle>(null);
    const [selectedDateModifierState, setSelectedDateModifierState] = useFilterDraftState<SearchDateModifier | null>(null);
    const [shouldShowRangeError, setShouldShowRangeError] = useState(false);
    const [rangeDisplayText, setRangeDisplayText] = useState(() =>
        getDateRangeDisplayValueFromFormValue(
            dateFnsLocale,
            normalizedDefaultDateValues[CONST.SEARCH.DATE_MODIFIERS.RANGE],
            normalizedDefaultDateValues[CONST.SEARCH.DATE_MODIFIERS.AFTER],
            normalizedDefaultDateValues[CONST.SEARCH.DATE_MODIFIERS.BEFORE],
        ),
    );

    useEffect(() => {
        setRangeDisplayText(
            getDateRangeDisplayValueFromFormValue(
                dateFnsLocale,
                normalizedDefaultDateValues[CONST.SEARCH.DATE_MODIFIERS.RANGE],
                normalizedDefaultDateValues[CONST.SEARCH.DATE_MODIFIERS.AFTER],
                normalizedDefaultDateValues[CONST.SEARCH.DATE_MODIFIERS.BEFORE],
            ),
        );
    }, [normalizedDefaultDateValues, dateFnsLocale]);

    const handleDateValuesChange = (values: SearchDateValues) => {
        setRangeDisplayText(
            getDateRangeDisplayValueFromFormValue(
                dateFnsLocale,
                values[CONST.SEARCH.DATE_MODIFIERS.RANGE],
                values[CONST.SEARCH.DATE_MODIFIERS.AFTER],
                values[CONST.SEARCH.DATE_MODIFIERS.BEFORE],
            ),
        );
        onDateValuesChange?.(values);
    };

    const isDateModifierControlled = selectedDateModifierProp !== undefined;
    const selectedDateModifier = isDateModifierControlled ? selectedDateModifierProp : selectedDateModifierState;

    const setSelectedDateModifier = (dateModifier: SearchDateModifier | null) => {
        if (isDateModifierControlled) {
            onSelectDateModifier?.(dateModifier);
            return;
        }
        setSelectedDateModifierState(dateModifier);
    };

    const handleSelectDateModifier = (dateModifier: SearchDateModifier | null) => {
        setSelectedDateModifier(dateModifier);
        onDateModifierChange?.(!!dateModifier);
        onDateValuesChange?.(searchDatePresetFilterBaseRef.current?.getDateValues() ?? getEmptyDateValues());
    };

    const goBack = () => {
        if (selectedDateModifier) {
            if (selectedDateModifier === CONST.SEARCH.DATE_MODIFIERS.RANGE) {
                searchDatePresetFilterBaseRef.current?.restoreRangeToEntrySnapshot();
            }
            setSelectedDateModifier(null);
            setShouldShowRangeError(false);
            onDateModifierChange?.(false);
            return;
        }

        onBackButtonPress?.();
    };

    const computedTitle = getDateModifierTitle(selectedDateModifier, title ?? '', translate);

    const reset = () => {
        if (!searchDatePresetFilterBaseRef.current) {
            return;
        }

        if (selectedDateModifier) {
            searchDatePresetFilterBaseRef.current.clearDateValueOfSelectedDateModifier();
            const dateValues = searchDatePresetFilterBaseRef.current.getDateValues();
            setSelectedDateModifier(null);
            setShouldShowRangeError(false);
            onDateModifierChange?.(false);
            onReset?.(dateValues);
            return;
        }

        searchDatePresetFilterBaseRef.current.clearDateValues();
        const dateValues = searchDatePresetFilterBaseRef.current.getDateValues();
        setShouldShowRangeError(false);
        onReset?.(dateValues);
    };

    const save = () => {
        if (!searchDatePresetFilterBaseRef.current) {
            return;
        }

        if (selectedDateModifier) {
            if (!searchDatePresetFilterBaseRef.current.validate()) {
                return;
            }

            searchDatePresetFilterBaseRef.current.setDateValueOfSelectedDateModifier();
            const dateValues = searchDatePresetFilterBaseRef.current.getDateValues();
            completeFilterUpdate(onSubmit(dateValues), () => {
                setSelectedDateModifier(null);
                setShouldShowRangeError(false);
                onDateModifierChange?.(false);
            });
            return;
        }

        const dateValues = searchDatePresetFilterBaseRef.current.getDateValues();
        startWithLoading(() => {
            onSubmit(dateValues);
        });
    };

    useImperativeHandle(
        ref,
        () => ({
            getDateValues: () => searchDatePresetFilterBaseRef.current?.getDateValues() ?? getEmptyDateValues(),
            goBack,
            save,
        }),
        [goBack, save],
    );

    const shouldShowActionButtons = shouldShowActionButtonsProp && (!shouldShowButtonsOnlyWithDateModifier || !!selectedDateModifier);
    const shouldShowRangeSummary = !RangePicker && selectedDateModifier === CONST.SEARCH.DATE_MODIFIERS.RANGE && !!rangeDisplayText;

    return (
        <View style={style}>
            {shouldShowHeader && (
                <HeaderWithBackButton
                    title={computedTitle}
                    onBackButtonPress={goBack}
                />
            )}
            <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={[styles.flexGrow1]}
            >
                <DatePresetFilterBase
                    ref={searchDatePresetFilterBaseRef}
                    defaultDateValues={normalizedDefaultDateValues}
                    selectedDateModifier={selectedDateModifier}
                    onSelectDateModifier={handleSelectDateModifier}
                    presets={presets}
                    shouldShowCustomDate={shouldShowCustomDate}
                    isSearchAdvancedFiltersFormLoading={isSearchAdvancedFiltersFormLoading}
                    onDateValuesChange={handleDateValuesChange}
                    onRangeValidationErrorChange={setShouldShowRangeError}
                    forceVerticalCalendars
                    RangePicker={RangePicker}
                />
            </ScrollView>
            {shouldShowRangeError && (
                <FormHelpMessage
                    isError
                    message={translate('search.errors.pleaseSelectDatesForBothFromAndTo')}
                    style={[styles.mh5, styles.mt2]}
                />
            )}
            {shouldShowRangeSummary && (
                <Text style={[styles.textLabelSupporting, styles.mh5, styles.mt2]}>
                    {`${translate('common.range')}: `}
                    <Text style={[styles.textLabel]}>{rangeDisplayText}</Text>
                </Text>
            )}
            {shouldShowActionButtons && (
                <>
                    {!selectedDateModifier && (
                        <Button
                            sentryLabel={CONST.SENTRY_LABEL.DATE_FILTER.RESET_BUTTON}
                            onPress={reset}
                            style={[styles.mh4, styles.mt4]}
                            size={CONST.BUTTON_SIZE.LARGE}
                        >
                            <Button.Text>{translate('common.reset')}</Button.Text>
                        </Button>
                    )}
                    <FormAlertWithSubmitButton
                        sentryLabel={CONST.SENTRY_LABEL.DATE_FILTER.SAVE_BUTTON}
                        buttonText={translate('common.save')}
                        containerStyles={[styles.m4, styles.mt3, styles.mb5]}
                        onSubmit={save}
                        isLoading={isLoading}
                        shouldShowLoadingImmediatelyOnPress={false}
                        enabledWhenOffline
                    />
                </>
            )}
        </View>
    );
}

export type {DateFilterBaseHandle};
export default DateFilterBase;
