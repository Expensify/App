import FormHelpMessage from '@components/FormHelpMessage';
import ScrollView from '@components/ScrollView';
import DatePresetFilterBase from '@components/Search/FilterComponents/DatePresetFilterBase';
import type {CustomDateModifier, SearchDatePresetFilterBaseHandle} from '@components/Search/FilterComponents/DatePresetFilterBase';
import type {RangeDatePickerProps} from '@components/Search/FilterComponents/RangeDatePicker';
import ActionButtons from '@components/Search/FilterDropdowns/ActionButtons';
import useFilterDraftState from '@components/Search/hooks/useFilterDraftState';
import {completeFilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
import type {FilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
import type {SearchDatePreset} from '@components/Search/types';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import type {SearchDateValues} from '@libs/SearchQueryUtils';
import {getDateModifierTitle, getDateRangeDisplayValueFromFormValue} from '@libs/SearchQueryUtils';
import type {SearchDateModifier} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {ComponentRef, ComponentType} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import SelectedDateModifierHeader from './SelectedDateModifierHeader';

type DateSelectPopupProps = {
    /** The label to show when in an overlay on mobile */
    label?: string;

    value: SearchDateValues;
    presets?: SearchDatePreset[];
    allowedCustomDateModifiers?: readonly CustomDateModifier[];
    /** Replaces the built-in calendars and range summary with a self-contained editor using the normal popup width. */
    RangePicker?: ComponentType<RangeDatePickerProps>;
    style?: StyleProp<ViewStyle>;
    onChange: FilterUpdate<SearchDateValues>;
    closeOverlay: () => void;

    /** Function to set the popover width dynamically */
    setPopoverWidth?: (width: number | undefined) => void;

    /** Called when the back button is pressed. When set, a back-button header with `label` replaces the plain label above the preset list. */
    onBackButtonPress?: () => void;

    applySentryLabel: SentryLabel;
};

function DateSelectPopup({
    label,
    value,
    presets,
    allowedCustomDateModifiers = CONST.SEARCH.CUSTOM_DATE_MODIFIERS,
    RangePicker,
    style,
    closeOverlay,
    onChange,
    setPopoverWidth,
    onBackButtonPress,
    applySentryLabel,
}: DateSelectPopupProps) {
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, isInLandscapeMode} = useResponsiveLayout();

    const {translate, dateFnsLocale} = useLocalize();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {windowHeight} = useWindowDimensions();
    const searchDatePresetFilterBaseRef = useRef<SearchDatePresetFilterBaseHandle>(null);
    const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
    const [selectedDateModifier, setSelectedDateModifier] = useFilterDraftState<SearchDateModifier | null>(null);
    const [shouldShowRangeError, setShouldShowRangeError] = useState(false);
    const [rangeText, setRangeText] = useState(() =>
        getDateRangeDisplayValueFromFormValue(dateFnsLocale, value[CONST.SEARCH.DATE_MODIFIERS.RANGE], value[CONST.SEARCH.DATE_MODIFIERS.AFTER], value[CONST.SEARCH.DATE_MODIFIERS.BEFORE]),
    );
    const syncedRangeText = getDateRangeDisplayValueFromFormValue(
        dateFnsLocale,
        value[CONST.SEARCH.DATE_MODIFIERS.RANGE],
        value[CONST.SEARCH.DATE_MODIFIERS.AFTER],
        value[CONST.SEARCH.DATE_MODIFIERS.BEFORE],
    );
    const displayedRangeText = selectedDateModifier ? rangeText : syncedRangeText;
    const selectedDateModifierTitle = getDateModifierTitle(selectedDateModifier, '', translate);

    const updateRangeText = () => {
        setRangeText(searchDatePresetFilterBaseRef.current?.getRangeDisplayText() ?? '');
    };

    // Only the built-in pair of calendars needs a wider popover.
    useEffect(() => {
        if (!RangePicker && selectedDateModifier === CONST.SEARCH.DATE_MODIFIERS.RANGE) {
            setPopoverWidth?.(CONST.POPOVER_DATE_RANGE_WIDTH);
        } else {
            setPopoverWidth?.(undefined);
        }
    }, [RangePicker, selectedDateModifier, setPopoverWidth]);

    const clearSelection = () => {
        setSelectedDateModifier(null);
        setShouldShowRangeError(false);
    };

    const handleBackPress = () => {
        if (searchDatePresetFilterBaseRef.current && selectedDateModifier === CONST.SEARCH.DATE_MODIFIERS.RANGE) {
            searchDatePresetFilterBaseRef.current.restoreRangeToEntrySnapshot();
            updateRangeText();
        }
        clearSelection();
    };

    const applyChanges = () => {
        if (!searchDatePresetFilterBaseRef.current) {
            return;
        }

        if (selectedDateModifier) {
            if (!searchDatePresetFilterBaseRef.current.validate()) {
                return;
            }

            searchDatePresetFilterBaseRef.current.setDateValueOfSelectedDateModifier();
            completeFilterUpdate(onChange(searchDatePresetFilterBaseRef.current.getDateValues()), closeOverlay);
            return;
        }

        const dateValues = searchDatePresetFilterBaseRef.current.getDateValues();
        completeFilterUpdate(onChange(dateValues), closeOverlay);
    };

    const maxPopupHeight = Math.round(windowHeight * 0.875);

    const useRangeLayout = !RangePicker && selectedDateModifier === CONST.SEARCH.DATE_MODIFIERS.RANGE;

    if (!isSmallScreenWidth) {
        const popoverMaxHeightStyle = selectedDateModifier ? StyleUtils.getMaximumHeight(maxPopupHeight) : styles.getPopoverMaxHeight(windowHeight, isInLandscapeMode);

        return (
            <View style={[styles.pv4, styles.gap2, popoverMaxHeightStyle, style]}>
                <ScrollView>
                    {!!selectedDateModifier && (
                        <SelectedDateModifierHeader
                            isCompact={false}
                            title={selectedDateModifierTitle}
                            onBackPress={handleBackPress}
                        />
                    )}
                    {!selectedDateModifier && !!onBackButtonPress && (
                        <SelectedDateModifierHeader
                            isCompact={false}
                            title={label ?? ''}
                            onBackPress={onBackButtonPress}
                        />
                    )}
                    <DatePresetFilterBase
                        ref={searchDatePresetFilterBaseRef}
                        defaultDateValues={value}
                        selectedDateModifier={selectedDateModifier}
                        onSelectDateModifier={setSelectedDateModifier}
                        presets={presets}
                        allowedCustomDateModifiers={allowedCustomDateModifiers}
                        onDateValuesChange={updateRangeText}
                        onRangeValidationErrorChange={setShouldShowRangeError}
                        RangePicker={RangePicker}
                    />
                    {shouldShowRangeError && (
                        <FormHelpMessage
                            isError
                            message={translate('search.errors.pleaseSelectDatesForBothFromAndTo')}
                            style={[styles.mh5, styles.mt2]}
                        />
                    )}
                </ScrollView>
                <View style={[styles.flexRow, styles.gap2, useRangeLayout ? styles.mh5 : styles.ph5, useRangeLayout && styles.alignItemsCenter, useRangeLayout && styles.pt1]}>
                    {useRangeLayout && (
                        <View style={[styles.flex1, styles.mr2]}>
                            {!!displayedRangeText && (
                                <Text style={[styles.textLabelSupporting]}>
                                    {`${translate('common.range')}: `}
                                    <Text style={[styles.textLabel]}>{displayedRangeText}</Text>
                                </Text>
                            )}
                        </View>
                    )}
                    <View style={[styles.flex1, useRangeLayout && styles.ml2]}>
                        <ActionButtons
                            containerStyle={[styles.flexRow, styles.gap2]}
                            applySentryLabel={applySentryLabel}
                            onApply={applyChanges}
                        />
                    </View>
                </View>
            </View>
        );
    }

    const buttonRowSpacing = selectedDateModifier ? styles.mt4 : styles.mt2;
    const mobileContainerStyle = useRangeLayout ? [styles.flexGrow1] : styles.gap2;
    const mobileLabelStyle = useRangeLayout ? [styles.textLabel, styles.ph5, styles.pb3] : [styles.textLabel, styles.textSupporting, styles.ph5, styles.pv1];
    const mobileButtonRowStyle = useRangeLayout ? [styles.flexRow, styles.ph5, buttonRowSpacing, styles.alignItemsCenter, styles.gap2] : [styles.flexRow, styles.gap2, styles.ph5];

    return (
        <View style={[styles.pv4, {maxHeight: maxPopupHeight}, mobileContainerStyle, style, isInLandscapeMode ? styles.h100 : undefined]}>
            {!selectedDateModifier && !!onBackButtonPress && (
                <SelectedDateModifierHeader
                    isCompact={isSmallScreenWidth && useRangeLayout}
                    title={label ?? ''}
                    onBackPress={onBackButtonPress}
                />
            )}
            {!selectedDateModifier && !onBackButtonPress && !!label && <Text style={mobileLabelStyle}>{label}</Text>}
            <ScrollView
                ref={scrollViewRef}
                keyboardShouldPersistTaps="handled"
                style={useRangeLayout ? [styles.flexGrow1] : undefined}
                contentContainerStyle={useRangeLayout ? [!selectedDateModifier && styles.pt4, selectedDateModifier && styles.pt0] : undefined}
            >
                {!!selectedDateModifier && (
                    <SelectedDateModifierHeader
                        isCompact={isSmallScreenWidth && useRangeLayout}
                        title={selectedDateModifierTitle}
                        onBackPress={handleBackPress}
                    />
                )}
                <DatePresetFilterBase
                    ref={searchDatePresetFilterBaseRef}
                    defaultDateValues={value}
                    selectedDateModifier={selectedDateModifier}
                    onSelectDateModifier={setSelectedDateModifier}
                    presets={presets}
                    allowedCustomDateModifiers={allowedCustomDateModifiers}
                    onDateValuesChange={updateRangeText}
                    onRangeValidationErrorChange={setShouldShowRangeError}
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
            {!!displayedRangeText && useRangeLayout && (
                <Text style={[styles.textLabelSupporting, styles.ph5, styles.mt2, styles.textAlignLeft]}>
                    {`${translate('common.range')}: `}
                    <Text style={[styles.textLabel]}>{displayedRangeText}</Text>
                </Text>
            )}
            <ActionButtons
                containerStyle={mobileButtonRowStyle}
                applySentryLabel={applySentryLabel}
                onApply={applyChanges}
            />
        </View>
    );
}

export default DateSelectPopup;
