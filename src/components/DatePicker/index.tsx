import FormFieldsContext from '@components/Form/FormFieldsContext';
import TextInput from '@components/TextInput';
import type {BaseTextInputProps, BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useInputFSClass from '@hooks/useInputFSClass';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import ComposerFocusManager from '@libs/ComposerFocusManager';
import {isNumeric} from '@libs/ValidationUtils';

import {setDraftValues} from '@userActions/FormActions';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';
import type {TextInputKeyPressEvent} from 'react-native';

import debounce from 'lodash/debounce';
import React, {useCallback, useContext, useEffect, useRef, useState} from 'react';
import {Keyboard, View} from 'react-native';

import type {DateInputWithPickerProps} from './types';

import DatePickerModal from './DatePickerModal';

const PADDING_MODAL_DATE_PICKER = 8;

function DatePicker({
    defaultValue,
    disabled,
    errorText,
    inputID,
    label,
    minDate,
    maxDate,
    onInputChange,
    onTouched = () => {},
    placeholder,
    hint,
    value,
    shouldSaveDraft = false,
    formID,
    autoFocus = false,
    shouldHideClearButton = false,
    autoComplete = 'off',
    forwardedFSClass,
    shouldDeferShowUntilPositioned = false,
    shouldDismissKeyboardBeforeShow = false,
    wrapperStyle,
    rightHandSideComponent,
    onPickerVisibilityChange,
    shouldHideCalendarIcon = false,
    icon,
    shouldEnableMonthYearBackdropInNarrowPane = false,
    textInputContainerStyles,
    shouldShowLabelTooltipWhenTruncated,
    clearButtonSentryLabel = CONST.SENTRY_LABEL.DATE_PICKER.CLEAR_BUTTON,
    sentryLabel,
}: DateInputWithPickerProps) {
    const icons = useMemoizedLazyExpensifyIcons(['Calendar']);
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    // FormFields spaces its fields with a gap, so the picker's own vertical margin would make the gap around it larger than between other fields.
    const isInsideFormFields = useContext(FormFieldsContext);
    // The clear button takes the calendar icon's place once a date is picked, so it gets the same horizontal padding as the icon's
    // container instead of its own margins. Otherwise the X sits in a different spot than the icon it replaces.
    const {paddingHorizontal: iconPaddingHorizontal} = StyleUtils.getTextInputIconContainerStyles(true);
    const {windowHeight, windowWidth} = useWindowDimensions();
    const {translate} = useLocalize();
    // The calendar renders in a popover outside the form, so it doesn't inherit the form's mask. It takes the class the input picks for itself instead.
    const calendarFSClass = useInputFSClass(forwardedFSClass, {autoComplete});

    const [isModalVisible, setIsModalVisible] = useState(false);
    const announcementMessage = label ? `${label}, ${translate('common.calendarOpened')}` : translate('common.calendarOpened');
    useAccessibilityAnnouncement(announcementMessage, isModalVisible, {shouldAnnounceOnNative: true, shouldAnnounceOnWeb: true});
    const [selectedDate, setSelectedDate] = useState(() => value ?? defaultValue ?? '');
    const [popoverPosition, setPopoverPosition] = useState({horizontal: 0, vertical: 0});
    const textInputRef = useRef<BaseTextInputRef | null>(null);
    const anchorRef = useRef<ComponentRef<typeof View>>(null);
    const [isInverted, setIsInverted] = useState(false);
    // Whether the user currently intends the picker to be open. Lets a deferred measurement skip opening if the
    // picker was dismissed before it resolved.
    const openIntentRef = useRef(false);

    const {inputCallbackRef: autoFocusCallbackRef, cancelAutoFocus} = useAutoFocusInput();
    const autoFocusCallbackRefRef = useRef(autoFocusCallbackRef);
    autoFocusCallbackRefRef.current = autoFocusCallbackRef;

    useEffect(() => {
        if (shouldSaveDraft && formID) {
            setDraftValues(formID, {[inputID]: selectedDate});
        }
        if (selectedDate === value) {
            return;
        }
        if (value === undefined) {
            return;
        }

        setSelectedDate(value);
    }, [formID, inputID, selectedDate, shouldSaveDraft, value]);

    const calculatePopoverPosition = useCallback(
        (onMeasured?: () => void) => {
            anchorRef.current?.measureInWindow((x, y, width, height) => {
                const wouldExceedBottom = y + CONST.POPOVER_DATE_MAX_HEIGHT + PADDING_MODAL_DATE_PICKER > windowHeight;
                setIsInverted(wouldExceedBottom);

                setPopoverPosition({
                    horizontal: x + width,
                    vertical: y + (wouldExceedBottom ? 0 : height + PADDING_MODAL_DATE_PICKER),
                });

                onMeasured?.();
            });
        },
        [windowHeight],
    );

    const setPickerVisibility = useCallback(
        (isVisible: boolean) => {
            setIsModalVisible(isVisible);
            onPickerVisibilityChange?.(isVisible);
        },
        [onPickerVisibilityChange],
    );

    const showDatePickerModal = useCallback(() => {
        cancelAutoFocus();
        // Blur the date input before showing the modal, so the focus won't be returned after the modal is closed
        textInputRef.current?.blur();

        if (shouldDismissKeyboardBeforeShow) {
            // Blur whichever input is focused (e.g. a preceding text field) so closing the picker does not briefly restore its keyboard.
            ComposerFocusManager.blurActiveInput();
            // Dismiss in parallel with opening — do not await the hide animation or the open feels sluggish.
            Keyboard.dismiss();
        }

        const openPicker = () => {
            if (!shouldDeferShowUntilPositioned) {
                calculatePopoverPosition();
                setPickerVisibility(true);
                return;
            }

            openIntentRef.current = true;
            calculatePopoverPosition(() => {
                if (!openIntentRef.current) {
                    return;
                }
                setPickerVisibility(true);
            });
        };

        openPicker();
    }, [shouldDeferShowUntilPositioned, shouldDismissKeyboardBeforeShow, calculatePopoverPosition, cancelAutoFocus, setPickerVisibility]);

    const closeDatePicker = useCallback(() => {
        openIntentRef.current = false;
        setPickerVisibility(false);

        if (!shouldDismissKeyboardBeforeShow) {
            return;
        }

        textInputRef.current?.blur();
        ComposerFocusManager.blurActiveInput();
        Keyboard.dismiss();
    }, [shouldDismissKeyboardBeforeShow, setPickerVisibility]);

    const handlePress = useCallback<NonNullable<BaseTextInputProps['onPress']>>(
        (event) => {
            if ('preventDefault' in event) {
                event.preventDefault();
            }
            showDatePickerModal();
        },
        [showDatePickerModal],
    );

    const handleInputKeyPress = useCallback(
        (event: TextInputKeyPressEvent) => {
            if (!isNumeric(event.nativeEvent.key)) {
                return;
            }
            event.preventDefault();
            showDatePickerModal();
        },
        [showDatePickerModal],
    );

    const handleDateSelected = (newDate: string) => {
        onTouched?.();
        setSelectedDate(newDate);
        closeDatePicker();
        // Defer until after the popover close is committed so consumers are not suppressed by modal state.
        requestAnimationFrame(() => onInputChange?.(newDate));
    };

    const handleClear = () => {
        onTouched?.();
        onInputChange?.('');
        setSelectedDate('');
    };

    useEffect(() => {
        // Debounce so rapid resize/orientation changes collapse into a single measurement instead of
        // recalculating the popover position on every intermediate dimension tick.
        const debouncedCalculatePopoverPosition = debounce(calculatePopoverPosition, CONST.TIMING.RESIZE_DEBOUNCE_TIME);
        debouncedCalculatePopoverPosition();

        return () => debouncedCalculatePopoverPosition.cancel();
    }, [calculatePopoverPosition, windowWidth]);

    // Combined ref: updates textInputRef (needed for blur() in showDatePickerModal) and connects
    // autoFocusCallbackRef only when autoFocus=true so useAutoFocusInput's useFocusEffect cleanup
    // can cancel any pending focus task when the screen starts closing.
    const combinedTextInputRef = useCallback(
        (ref: BaseTextInputRef | null) => {
            textInputRef.current = ref;
            if (autoFocus) {
                (autoFocusCallbackRefRef.current as unknown as (ref: BaseTextInputRef | null) => void)(ref);
            }
        },
        // autoFocusCallbackRefRef is a stable ref — its identity never changes, so it's not a dep

        [autoFocus],
    );

    return (
        <>
            <View
                ref={anchorRef}
                style={[!isInsideFormFields && styles.mv2, wrapperStyle]}
            >
                <TextInput
                    ref={combinedTextInputRef}
                    inputID={inputID}
                    forceActiveLabel
                    // The icon, the clear button and any `rightHandSideComponent` share the right-hand slot. The icon
                    // gives way when the caller asks for the slot outright, or to a clear button that will actually render.
                    icon={shouldHideCalendarIcon || (selectedDate && !shouldHideClearButton) ? null : (icon ?? icons.Calendar)}
                    iconContainerStyle={styles.pr0}
                    label={label}
                    accessibilityLabel={label}
                    role={CONST.ROLE.COMBOBOX}
                    accessibilityState={{expanded: isModalVisible}}
                    value={selectedDate}
                    placeholder={placeholder ?? translate('common.dateFormat')}
                    hint={hint}
                    errorText={errorText}
                    inputStyle={styles.pointerEventsNone}
                    disabled={disabled}
                    hideFocusedState={shouldDismissKeyboardBeforeShow}
                    onPress={shouldDismissKeyboardBeforeShow ? handlePress : () => showDatePickerModal()}
                    onSubmitEditing={() => showDatePickerModal()}
                    onKeyPress={handleInputKeyPress}
                    textInputContainerStyles={[textInputContainerStyles, isModalVisible && styles.borderColorFocus]}
                    shouldHideClearButton={shouldHideClearButton}
                    onClearInput={handleClear}
                    clearButtonSentryLabel={clearButtonSentryLabel}
                    sentryLabel={sentryLabel}
                    clearButtonStyle={[styles.mh0, {paddingHorizontal: iconPaddingHorizontal}]}
                    forwardedFSClass={forwardedFSClass}
                    autoComplete={autoComplete}
                    disableKeyboard
                    rightHandSideComponent={rightHandSideComponent}
                    shouldShowLabelTooltipWhenTruncated={shouldShowLabelTooltipWhenTruncated}
                />
            </View>

            <DatePickerModal
                inputID={inputID}
                minDate={minDate}
                maxDate={maxDate}
                value={selectedDate}
                defaultValue={defaultValue}
                onSelected={handleDateSelected}
                isVisible={isModalVisible}
                onClose={closeDatePicker}
                anchorPosition={popoverPosition}
                shouldPositionFromTop={!isInverted}
                forwardedFSClass={calendarFSClass}
                shouldCloseWhenBrowserNavigationChanged
                shouldEnableMonthYearBackdropInNarrowPane={shouldEnableMonthYearBackdropInNarrowPane}
            />
        </>
    );
}

export default DatePicker;
