/**
 * The description of a saved expense, edited in place as markdown on the expense view. The value is saved when the
 * input loses focus, through the same write the description page uses.
 */
import FormHelpMessage from '@components/FormHelpMessage';
import MenuItem from '@components/MenuItem';
import ScrollView from '@components/ScrollView';
import TextInput from '@components/TextInput';
import isTextInputRef from '@components/TextInput/BaseTextInput/isTextInputRef';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useInlineEditDiscardPrompt from '@hooks/useInlineEditDiscardPrompt';
import useLocalize from '@hooks/useLocalize';
import useMirroredInputValue from '@hooks/useMirroredInputValue';
import type {MoneyRequestUpdateParams} from '@hooks/useMoneyRequestUpdateParams';
import useNestedWheelScroll from '@hooks/useNestedWheelScroll';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useUpdateTransactionDescription from '@hooks/useUpdateTransactionDescription';

import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import {getInlineDescriptionErrorMessage} from '@libs/isValidMoneyRequestDescription';
import Parser from '@libs/Parser';
import {getDescription} from '@libs/TransactionUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

import getTextToSave from './getTextToSave';
import useCenterFocusedField from './useCenterFocusedField';

/** Lines of the description the field shows before it scrolls, so a long description doesn't push the rest of the expense out of view */
const MAX_VISIBLE_LINES = 4;

type DescriptionInputFieldProps = {
    /** Expense whose description is edited */
    transaction: OnyxEntry<OnyxTypes.Transaction>;

    /** What a save needs to recompute the expense's violations, read once by the expense view */
    updateParams: MoneyRequestUpdateParams;

    /** Whether the expense is on a group workspace, where a description can mention a room */
    isReportInGroupPolicy: boolean;

    /** What the expense's category asks the description to say */
    hint?: string;

    /** Violation message for the description, shown while the typed value has no error of its own */
    errorText?: string;
};

function DescriptionInputField({transaction, updateParams, isReportInGroupPolicy, hint, errorText = ''}: DescriptionInputFieldProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const {updateDescription} = useUpdateTransactionDescription({transaction, updateParams});
    const {fieldRef, centerField, prepareCentering} = useCenterFocusedField();
    const [isEditing, setIsEditing] = useState(false);
    const [inputError, setInputError] = useState('');
    // The row and the input are never shown together, so they share one scroller ref.
    const setWheelScroller = useNestedWheelScroll();

    const valueMaxHeight = MAX_VISIBLE_LINES * variables.fontSizeNormalHeight;
    // An input's max height covers its whole box, so the label space above the text and the border are added to give
    // the text as many lines as the row shows, and the field keeps its height when it is pressed.
    const inputMaxHeight = valueMaxHeight + variables.inputPaddingTop + 2 * styles.textInputContainer.borderWidth;
    const rowPaddingBottom = styles.pb1.paddingBottom;
    const rowContentMinHeight = variables.inputHeight - 2 * styles.moneyRequestFieldRow.borderWidth - styles.moneyRequestFieldRow.paddingVertical - rowPaddingBottom;
    const rowLabelLineHeight = styles.textInputContainer.padding + variables.inputPaddingTop - styles.moneyRequestFieldRow.paddingVertical;

    // The saved description is HTML, so it is compared and edited as markdown.
    const savedDescription = Parser.htmlToMarkdown(getDescription(transaction));
    const {inputValue, setInputValue, isEdited, startEditing, finishEditing, discardEditing} = useMirroredInputValue(savedDescription, () => setInputError(''));
    const inputRef = useRef<BaseTextInputRef>(null);
    const {shouldKeepEditOnBlur} = useInlineEditDiscardPrompt({
        hasUnsavedEdit: isEdited && getTextToSave(inputValue) !== savedDescription,
        discardEdit: () => {
            discardEditing();
            setInputError('');
            setIsEditing(false);
        },
        focusInput: () => {
            if (!isTextInputRef(inputRef.current)) {
                return;
            }
            inputRef.current.focus();
        },
    });

    const descriptionHTML = getDescription(transaction);
    const descriptionLabel = translate('common.description');

    const setInputRef = (input: BaseTextInputRef | null) => {
        inputRef.current = input;
        setWheelScroller(input);
    };

    const saveDescription = () => {
        if (shouldKeepEditOnBlur()) {
            return;
        }
        const typedDescription = finishEditing();
        // Leaving the input untouched is not an edit. Comparing against the saved markdown instead would save a
        // description that only differs by the whitespace the conversion from HTML leaves at its end.
        if (typedDescription === undefined) {
            setInputError('');
            setIsEditing(false);
            return;
        }
        const newDescription = getTextToSave(typedDescription);
        const descriptionError = getInlineDescriptionErrorMessage(translate, newDescription);
        if (descriptionError) {
            setInputError(descriptionError);
            return;
        }
        setInputError('');
        setInputValue(newDescription);
        setIsEditing(false);
        if (newDescription === savedDescription) {
            return;
        }
        updateDescription(newDescription);
    };

    const input = (
        <TextInput
            ref={setInputRef}
            autoFocus
            shouldAllowFocusInLandscapeMode
            value={inputValue}
            onChangeText={setInputValue}
            onFocus={(event) => {
                startEditing();
                centerField(event);
            }}
            onBlur={saveDescription}
            label={descriptionLabel}
            accessibilityLabel={descriptionLabel}
            autoGrowHeight
            maxAutoGrowHeight={inputMaxHeight}
            inputStyle={styles.overscrollBehaviorContain}
            type="markdown"
            submitBehavior={canUseTouchScreen() ? 'newline' : 'blurAndSubmit'}
            excludedMarkdownStyles={!isReportInGroupPolicy ? ['mentionReport'] : []}
            hint={hint}
            shouldRenderHintAsHTML={!!hint}
            errorText={inputError || errorText}
            sentryLabel={CONST.SENTRY_LABEL.MONEY_REQUEST_VIEW.DESCRIPTION_FIELD}
        />
    );

    return (
        <View
            ref={fieldRef}
            onTouchStart={prepareCentering}
            style={[styles.mh4, styles.mv2]}
        >
            {!isEditing ? (
                <>
                    <MenuItem.Root
                        onPress={() => setIsEditing(true)}
                        shouldAllowTextSelection={!!descriptionHTML}
                        style={[styles.moneyRequestFieldRow, styles.pb1, !!errorText && styles.borderColorDanger]}
                        accessibilityLabel={[descriptionLabel, Parser.htmlToText(descriptionHTML), Parser.htmlToText(hint ?? ''), errorText].filter(Boolean).join(', ')}
                        sentryLabel={CONST.SENTRY_LABEL.MONEY_REQUEST_VIEW.DESCRIPTION_FIELD}
                    >
                        <MenuItem.Row>
                            <MenuItem.Content style={[styles.gap0, StyleUtils.getMinimumHeight(rowContentMinHeight), !!descriptionHTML && styles.justifyContentStart]}>
                                {descriptionHTML ? (
                                    <>
                                        <MenuItem.FieldName style={StyleUtils.getLineHeightStyle(rowLabelLineHeight)}>{descriptionLabel}</MenuItem.FieldName>
                                        <ScrollView
                                            ref={setWheelScroller}
                                            style={[StyleUtils.getMaximumHeight(valueMaxHeight), styles.overscrollBehaviorContain]}
                                            contentContainerStyle={[styles.flexGrow1, styles.justifyContentCenter]}
                                            // Android only lets a ScrollView inside the report's list take a drag when it takes part in nested scrolling
                                            nestedScrollEnabled
                                            // iOS would otherwise bounce a description that fits and keep the drag from scrolling the report
                                            alwaysBounceVertical={false}
                                            // Otherwise, while another field's keyboard is up, the scroller would take the tap to close the keyboard
                                            // and the row would need a second tap to open its input
                                            keyboardShouldPersistTaps="always"
                                        >
                                            <MenuItem.FieldValueHTML isSelectable>{descriptionHTML}</MenuItem.FieldValueHTML>
                                        </ScrollView>
                                    </>
                                ) : (
                                    <MenuItem.FieldNamePlaceholder>{descriptionLabel}</MenuItem.FieldNamePlaceholder>
                                )}
                            </MenuItem.Content>
                        </MenuItem.Row>
                    </MenuItem.Root>
                    {/* The input shows the error in place of the hint. The row does the same, so the field does not change when it is pressed. */}
                    {!!errorText && <FormHelpMessage message={errorText} />}
                    {!errorText && !!hint && (
                        <FormHelpMessage
                            message={hint}
                            isError={false}
                            shouldShowRedDotIndicator={false}
                            shouldRenderMessageAsHTML
                        />
                    )}
                </>
            ) : (
                input
            )}
        </View>
    );
}

export default DescriptionInputField;
