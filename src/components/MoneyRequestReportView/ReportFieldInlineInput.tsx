/**
 * Renders a single report field in the report view as an editable input instead of a row that navigates to the
 * report field editor page. Text and formula fields are typed into directly, dates open the calendar in place, and
 * list fields open the option list in a dropdown anchored under the input, so changing a value never takes the user
 * off the report.
 */

import DatePicker from '@components/DatePicker';
import Icon from '@components/Icon';
import {PressableWithFeedback} from '@components/Pressable';
import FilterPopupButton from '@components/Search/FilterDropdowns/FilterPopupButton';
import type {FilterPopupButtonProps} from '@components/Search/FilterDropdowns/FilterPopupButton';
import TextInput from '@components/TextInput';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import {hasCircularReferences} from '@libs/Formula';
import type {FieldList} from '@libs/Formula';
import StringUtils from '@libs/StringUtils';

import EditReportFieldDropdown from '@pages/EditReportFieldDropdown';

import CONST from '@src/CONST';
import type {PolicyReportField} from '@src/types/onyx';

import type {GestureResponderEvent} from 'react-native';

import {Str} from 'expensify-common';
import React, {useRef, useState} from 'react';
import {View} from 'react-native';

type ReportFieldInlineInputProps = {
    reportField: PolicyReportField;

    /** Key the field is stored under, used as the input ID */
    fieldKey: string;

    /** Value currently shown for the field */
    value: string;

    /** Whether the current user is allowed to change the value */
    isDisabled: boolean;

    /** Message shown under the input, for example a field violation */
    errorText?: string;

    /** Policy field list, used to reject values that make a formula refer to itself */
    fieldList?: FieldList;

    onSaveValue: (value: string) => Promise<void>;

    /**
     * Removes the field from the report. Passed only for a field that was deleted from the workspace, so the field
     * shows a delete button on its right edge. Without it the stale value could never be cleared off the report.
     */
    onDelete?: () => void;
};

function ReportFieldInlineInput({reportField, fieldKey, value, isDisabled, errorText, fieldList, onSaveValue, onDelete}: ReportFieldInlineInputProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {windowHeight} = useWindowDimensions();
    const isInLandscapeMode = useIsInLandscapeMode();
    const {isInNarrowPaneModal} = useResponsiveLayout();
    const icons = useMemoizedLazyExpensifyIcons(['DownArrow', 'Trashcan']);

    const [draftValue, setDraftValue] = useState(value);
    const [previousValue, setPreviousValue] = useState(value);
    const [validationError, setValidationError] = useState('');

    // Tracks the value that was last sent to the server so a second save attempt for the same value, for example when
    // the input is focused and blurred again before the update comes back, is skipped while it is still in flight.
    const [lastSavedValue, setLastSavedValue] = useState(value);

    // On Android a tap on the list field's input reports the same press twice, once as `onPress` and once as
    // `onPressOut`, and the dropdown trigger toggles. Remembering the last press lets each tap open the list once
    // instead of opening and then closing it.
    const lastOptionsPressEventRef = useRef<GestureResponderEvent | KeyboardEvent | null>(null);

    const textInputRef = useRef<BaseTextInputRef | null>(null);

    // A typed date reports every date the user passes through on the way to the one they mean, and each of those would
    // be a save of its own on the report. The last one is kept here until the field is left or a day is picked.
    const pendingDateRef = useRef<string | undefined>(undefined);

    // The saved value changes while this input is mounted whenever the field is updated elsewhere, for example from
    // another device or by an optimistic update, so the draft follows it.
    if (value !== previousValue) {
        setPreviousValue(value);
        setDraftValue(value);
        setValidationError('');
        setLastSavedValue(value);
    }

    const label = Str.UCFirst(reportField.name);
    const isReadOnly = isDisabled || reportField.type === CONST.REPORT_FIELD_TYPES.FORMULA;

    const saveDraftValue = () => {
        const draftWithoutLineBreaks = StringUtils.lineBreaksToSpaces(draftValue);
        const trimmedValue = draftWithoutLineBreaks.trim();

        // Whitespace alone is saved as an empty value, so clearing a field never stores the spaces left behind.
        const valueToSave = trimmedValue === '' ? '' : draftWithoutLineBreaks;

        // Only a text field can be cleared, the same as on OldDot, so any other field goes back to its saved value.
        const canClearField = reportField.type === CONST.REPORT_FIELD_TYPES.TEXT;

        if (trimmedValue === lastSavedValue.trim() || (trimmedValue === '' && !canClearField)) {
            setValidationError('');
            // Nothing is sent, so the saved value never changes and the resync above that follows it never runs.
            // Without this the field would keep displaying the whitespace the user left behind until it remounted,
            // at which point the text would visibly snap back to the value that was really stored.
            setDraftValue(lastSavedValue);
            return;
        }

        if (hasCircularReferences(trimmedValue, reportField.name, fieldList)) {
            setValidationError(translate('workspace.reportFields.circularReferenceError'));
            return;
        }

        setValidationError('');
        setLastSavedValue(valueToSave);
        onSaveValue(valueToSave);
    };

    const saveSelectedOption = (selectedValue: string) => {
        if (selectedValue === lastSavedValue) {
            return;
        }
        setLastSavedValue(selectedValue);
        onSaveValue(selectedValue);
    };

    const savePendingDate = () => {
        const dateToSave = pendingDateRef.current;
        pendingDateRef.current = undefined;

        if (dateToSave === undefined) {
            return;
        }

        saveSelectedOption(dateToSave);
    };

    /**
     * A field left holding digits that do not add up to a date has nothing to save. The last date reported on the way
     * there was one the user typed past, so saving it would store a date they never finished asking for.
     */
    const saveDateOnFieldBlur = (hasUnusableEntry: boolean) => {
        if (hasUnusableEntry) {
            pendingDateRef.current = undefined;
            return;
        }

        savePendingDate();
    };

    // The input's right corners are squared off so the delete button can sit flush against it, and the input's own
    // right border becomes the divider between the two.
    const textInputContainerStyles = onDelete ? styles.noRightBorderRadius : undefined;

    const renderWithDeleteButton = (field: React.ReactNode) => {
        if (!onDelete) {
            return field;
        }

        return (
            // The button keeps the input's height and stays at the top, so an error message under the input grows the
            // field downwards without stretching the button.
            <View style={[styles.flexRow, styles.alignItemsStart]}>
                <View style={styles.flex1}>{field}</View>
                <PressableWithFeedback
                    onPress={onDelete}
                    style={styles.reportFieldDeleteButton}
                    role={CONST.ROLE.BUTTON}
                    accessibilityLabel={`${translate('workspace.reportFields.delete')}, ${label}`}
                    sentryLabel={CONST.SENTRY_LABEL.REPORT.REPORT_FIELD_DELETE_BUTTON}
                >
                    <Icon
                        src={icons.Trashcan}
                        fill={theme.icon}
                    />
                </PressableWithFeedback>
            </View>
        );
    };

    if (reportField.type === CONST.REPORT_FIELD_TYPES.DATE && !isReadOnly) {
        return renderWithDeleteButton(
            <DatePicker
                inputID={fieldKey}
                label={label}
                accessibilityLabel={label}
                value={value}
                errorText={errorText}
                minDate={CONST.CALENDAR_PICKER.MIN_DATE}
                maxDate={CONST.CALENDAR_PICKER.MAX_DATE}
                onInputChange={(selectedDate) => {
                    pendingDateRef.current = selectedDate;
                }}
                onFieldBlur={saveDateOnFieldBlur}
                onPickerVisibilityChange={(isPickerVisible) => {
                    // Picking a day is the user saying they are done, so it does not wait for the field to be left.
                    // The calendar hands the day over a frame after it closes, so the save waits for it to arrive.
                    // On a touch screen there are no segments to leave, which makes this the only chance to save.
                    if (isPickerVisible) {
                        return;
                    }
                    requestAnimationFrame(savePendingDate);
                }}
                // The grid puts its own gap between the fields, so the default vertical margin would push a date
                // input below the plain text inputs sharing its row.
                wrapperStyle={styles.mv0}
                shouldDeferShowUntilPositioned
                shouldHideClearButton
                // The Month/Year pickers are right-docked, and a right-docked modal opened from the RHP drops its
                // backdrop by default, so the report behind them would not be dimmed.
                shouldEnableMonthYearBackdropInNarrowPane={isInNarrowPaneModal}
                textInputContainerStyles={textInputContainerStyles}
                shouldShowLabelTooltipWhenTruncated
            />,
        );
    }

    if (reportField.type === CONST.REPORT_FIELD_TYPES.LIST && !isReadOnly) {
        const enabledOptions = reportField.values.filter((_option: string, index: number) => !reportField.disabledOptions?.at(index));

        // A short list is quicker to scan than to search, so the search input is dropped and its height is not reserved.
        const shouldShowSearchInput = enabledOptions.length >= CONST.REPORT_FIELD_LIST_SEARCH_THRESHOLD;

        // A short list is easier to read in a stable alphabetical order than one that moves the current value to the
        // top, so only a long list is worth reordering to save scrolling.
        const shouldPinSelectedOption = enabledOptions.length >= CONST.STANDARD_LIST_ITEM_LIMIT;

        // FilterPopupButton calls this as a plain function during its own render, so it must not use hooks. Everything
        // it needs is read from this component's scope.
        const renderOptionsPopup: FilterPopupButtonProps['PopoverComponent'] = ({closeOverlay}) => (
            <View
                // The option list is `flex1`, so the popover needs a definite height. This is the same helper every
                // other SelectionList-in-a-popover uses, and it caps at the same window ratio and
                // `POPOVER_DROPDOWN_MAX_HEIGHT` that `getPopoverMaxHeight` does.
                style={styles.getSelectionListPopoverHeight({
                    itemCount: enabledOptions.length,
                    windowHeight,
                    isInLandscapeMode,
                    isSearchable: shouldShowSearchInput,
                    // Selecting an option submits straight away, so there is no apply button to leave room for.
                    hasButton: false,
                })}
            >
                <EditReportFieldDropdown
                    fieldKey={fieldKey}
                    fieldValue={value}
                    fieldOptions={enabledOptions}
                    shouldShowTextInput={shouldShowSearchInput}
                    // The popover is small and opens right under the field, so a "Recent" section on top of the full
                    // list is more noise than help, and a section title above a single list of values says nothing.
                    shouldShowRecentlyUsedOptions={false}
                    shouldShowSectionTitles={false}
                    shouldPinSelectedOption={shouldPinSelectedOption}
                    shouldUseCompactRows
                    onSubmit={(form) => {
                        closeOverlay();
                        saveSelectedOption(form[fieldKey] ?? '');
                    }}
                />
            </View>
        );

        return renderWithDeleteButton(
            // No `popoverWidth`, so the dropdown falls back to `CONST.POPOVER_DROPDOWN_WIDTH`, the same width every
            // Spend filter dropdown uses. Matching the field's own width instead made narrow fields open odd, cramped
            // popovers and wide ones open oversized.
            <FilterPopupButton
                PopoverComponent={renderOptionsPopup}
                renderButton={({onPress, ref, isExpanded}) => {
                    const openOptions = (event: GestureResponderEvent | KeyboardEvent) => {
                        if (event === lastOptionsPressEventRef.current) {
                            return;
                        }
                        lastOptionsPressEventRef.current = event;
                        onPress();
                    };

                    return (
                        <View ref={ref}>
                            <TextInput
                                inputID={fieldKey}
                                label={label}
                                accessibilityLabel={label}
                                role={CONST.ROLE.COMBOBOX}
                                accessibilityState={{expanded: isExpanded}}
                                value={value}
                                errorText={errorText}
                                inputStyle={styles.pointerEventsNone}
                                icon={icons.DownArrow}
                                // `pr0` makes the icon container's padding asymmetric, so it has to flip in place.
                                // `flipUpsideDown` would rotate that padding too and shift the caret left when open.
                                iconContainerStyle={[styles.pr0, isExpanded && styles.flipUpsideDownInPlace]}
                                onPress={openOptions}
                                onSubmitEditing={onPress}
                                disableKeyboard
                                // The field is focused so it stays keyboard reachable, but it holds a value picked from a
                                // list rather than typed text, so the caret would be a caret you cannot type into.
                                // `disableKeyboard` only suppresses the software keyboard, it does not hide the caret.
                                caretHidden
                                textInputContainerStyles={textInputContainerStyles}
                                shouldShowLabelTooltipWhenTruncated
                            />
                        </View>
                    );
                }}
            />,
        );
    }

    return renderWithDeleteButton(
        <TextInput
            inputID={fieldKey}
            label={label}
            accessibilityLabel={label}
            role={CONST.ROLE.PRESENTATION}
            value={isReadOnly ? value : draftValue}
            errorText={validationError || errorText}
            disabled={isReadOnly}
            onChangeText={setDraftValue}
            onBlur={saveDraftValue}
            // Enter only blurs the input and leaves the save to `onBlur`. On iOS and Android, submitting also blurs
            // the input, and `lastSavedValue` is not updated until the next render, so saving here as well sent the
            // value twice and posted two identical system messages.
            onSubmitEditing={() => textInputRef.current?.blur()}
            ref={textInputRef}
            textInputContainerStyles={textInputContainerStyles}
            shouldShowLabelTooltipWhenTruncated
        />,
    );
}

export default ReportFieldInlineInput;
