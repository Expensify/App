/**
 * The inner part of the date field, rendering one input per date segment. It is registered as a `BaseTextInput` input
 * type, so it sits inside the same label, border and error chrome as any other text field.
 */
import useInputFSClass from '@hooks/useInputFSClass';
import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {getDateMaskParts} from '@libs/DateInputMaskUtils';
import mergeRefs from '@libs/mergeRefs';

import CONST from '@src/CONST';

import type {ViewStyle} from 'react-native';

import React from 'react';
import {StyleSheet, View} from 'react-native';

import type {AnimatedTextInputRef} from './RNTextInput';
import type {BaseTextInputProps} from './TextInput/BaseTextInput/types';

import FSClassView from './FSClassView';
import {PressableWithoutFeedback} from './Pressable';
import RNTextInput from './RNTextInput';
import Text from './Text';

/** Reads back the padding the field hands its text, which is what a selection has to leave alone to cover the line */
function getVerticalPadding(inputStyle: BaseTextInputProps['style']): ViewStyle {
    const {paddingTop, paddingBottom, paddingVertical} = StyleSheet.flatten(inputStyle) ?? {};

    return {paddingTop, paddingBottom, paddingVertical};
}

function DateSegmentsInput({
    dateSegmentsConfig,
    style,
    placeholderTextColor,
    disabled,
    onPressOut,
    onFocus,
    onBlur,
    onKeyPress,
    readOnly,
    forwardedFSClass,
    autoComplete,
    textContentType,
    accessibilityLabel,
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid,
    ref,
}: BaseTextInputProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    // The date is spread over three inputs and a hidden copy of each, so the class the field would have resolved for
    // itself is applied to all of them at once. The hints that mark a date of birth sensitive sit on the field, and a
    // class on an input alone would leave the copies recording the date they size themselves from.
    const fsClass = useInputFSClass(forwardedFSClass, {autoComplete, textContentType});

    if (!dateSegmentsConfig) {
        return null;
    }

    const {mask, getSegmentProps, setSegmentRef, focusFirstUnfilledSegment, selectLastSegment, selectAllSegments, isSegmentElement, isAllSelected, onFieldBlur} = dateSegmentsConfig;

    const parts = getDateMaskParts(mask).map((part) => ({...part, segmentProps: getSegmentProps(part.name)}));

    // A form hangs its validation on the field's blur, so it only runs once focus leaves the whole field
    const reportFieldBlur: NonNullable<BaseTextInputProps['onBlur']> = (event) => {
        if ('relatedTarget' in event.nativeEvent && isSegmentElement(event.nativeEvent.relatedTarget)) {
            return;
        }

        onFieldBlur();
        onBlur?.(event);
    };

    // The separators belong to the mask, so they read as placeholder text while any of it is on screen
    const isAnyMaskShowing = parts.some((part) => part.segmentProps.value.length < part.placeholder.length);

    // The field's input style stretches across the row, which would spread the segments apart
    const sizedToContent = [styles.flexGrow0, styles.flexShrink0, styles.flexBasisAuto, styles.wAuto];

    // The mask letters and the separators between them read as placeholder text rather than as the entered date. The
    // field always hands down a theme color, though the prop's type also allows a platform color that has no string.
    const maskColorStyle = StyleUtils.getColorStyle(typeof placeholderTextColor === 'string' ? placeholderTextColor : theme.placeholderText);

    return (
        <FSClassView
            forwardedFSClass={fsClass}
            style={[styles.flexRow, styles.flex1]}
            role="group"
            accessibilityLabel={accessibilityLabel}
        >
            {/* Sized to the date rather than to the row, so selecting it covers the digits and not the space after them */}
            <View style={styles.flexRow}>
                {/* Taking the field's vertical padding leaves exactly the line of text to fill */}
                {isAllSelected && (
                    <View style={[styles.pAbsolute, styles.l0, styles.t0, styles.r0, styles.b0, getVerticalPadding(style), styles.pointerEventsNone]}>
                        <View style={[styles.flex1, StyleUtils.getBackgroundColorStyle(theme.textSelectionBackground)]} />
                    </View>
                )}
                {parts.map((part) => {
                    const segmentProps = part.segmentProps;
                    // The mask letters a half typed segment has not reached yet stay on screen, so the date keeps its shape
                    const remainder = part.placeholder.slice(segmentProps.value.length);
                    const sizingText = `${segmentProps.value}${remainder}`;

                    return (
                        <React.Fragment key={part.name}>
                            {/* A row, since the input's `flex: 1` would take a column's height away */}
                            <View style={[sizedToContent, styles.flexRow]}>
                                {/*
                                 * The segment takes its width from this copy of the text laid out underneath the input,
                                 * so the width is already right on the frame the text changes. Measuring the text and
                                 * then applying the width leaves one frame at the old width, which shows as the date
                                 * shifting when a value arrives over the mask.
                                 */}
                                <Text
                                    style={[style, styles.ph0, sizedToContent, styles.opacity0]}
                                    accessible={false}
                                    accessibilityElementsHidden
                                    importantForAccessibility="no"
                                    aria-hidden
                                >
                                    {sizingText}
                                </Text>
                                <RNTextInput
                                    // The field's own ref has to lead somewhere, and the year is where typing starts
                                    ref={mergeRefs(part.name === 'year' ? ref : undefined, (element: AnimatedTextInputRef | null) => setSegmentRef(part.name, element))}
                                    style={[style, styles.ph0, styles.pAbsolute, styles.l0, styles.t0, styles.r0, styles.b0]}
                                    value={segmentProps.value}
                                    onKeyPress={(event) => {
                                        onKeyPress?.(event);
                                        segmentProps.onKeyPress(event);
                                    }}
                                    onChangeText={segmentProps.onChangeText}
                                    onFocus={(event) => {
                                        segmentProps.onFocus();
                                        onFocus?.(event);
                                    }}
                                    onBlur={reportFieldBlur}
                                    onPressOut={onPressOut}
                                    // react-native-web gives a text input no press events, so the press that collapses
                                    // a whole field selection has to be caught as a pointer one
                                    onPointerDown={segmentProps.onPointerDown}
                                    accessibilityLabel={translate(`common.dateSegments.${part.name}`)}
                                    // The next digit replaces the whole selected date, so a caret would mislead
                                    caretHidden={isAllSelected}
                                    inputMode="numeric"
                                    disabled={disabled}
                                    readOnly={readOnly}
                                    forwardedFSClass={forwardedFSClass}
                                    aria-describedby={ariaDescribedBy}
                                    aria-invalid={ariaInvalid}
                                />
                                {/* The typed digits repeat invisibly so the mask letters start where the input's text ends */}
                                {!!remainder && (
                                    <Text
                                        style={[style, styles.ph0, styles.pAbsolute, styles.l0, styles.t0, styles.pointerEventsNone]}
                                        accessible={false}
                                        accessibilityElementsHidden
                                        importantForAccessibility="no"
                                        aria-hidden
                                    >
                                        <Text style={styles.opacity0}>{segmentProps.value}</Text>
                                        <Text style={maskColorStyle}>{remainder}</Text>
                                    </Text>
                                )}
                            </View>
                            {!!part.separator && (
                                <Text
                                    style={[style, styles.ph0, styles.pointerEventsNone, sizedToContent, isAnyMaskShowing && maskColorStyle]}
                                    accessible={false}
                                    accessibilityElementsHidden
                                    importantForAccessibility="no"
                                    aria-hidden
                                >
                                    {part.separator}
                                </Text>
                            )}
                        </React.Fragment>
                    );
                })}
            </View>
            <PressableWithoutFeedback
                accessible={false}
                accessibilityLabel={translate('common.date')}
                onMouseDown={(event) => {
                    event.preventDefault();

                    // A text field answers a double click with the word under it and a triple click with the whole
                    // line. The space beside the date holds no text of its own, so the nearest segment stands in for
                    // the word, the way clicking past the end of a line does.
                    if (event.detail === 2) {
                        selectLastSegment();
                        return;
                    }

                    if (event.detail > 2) {
                        selectAllSegments();
                    }
                }}
                onPress={focusFirstUnfilledSegment}
                // The field hands its own press down as `onPressOut`, which is what opens the calendar. Focus alone
                // cannot stand in for it here, since a segment that already holds focus announces nothing on arrival.
                onPressOut={onPressOut}
                sentryLabel={CONST.SENTRY_LABEL.DATE_SEGMENTS_INPUT.EMPTY_SPACE}
                style={[styles.flex1, styles.cursorText]}
            />
        </FSClassView>
    );
}

export default DateSegmentsInput;
