/**
 * The description of a saved expense, edited in place as markdown on the expense view. The value is saved when the
 * input loses focus, through the same write the description page uses.
 */
import FormHelpMessage from '@components/FormHelpMessage';
import MenuItem from '@components/MenuItem';
import TextInput from '@components/TextInput';

import useLocalize from '@hooks/useLocalize';
import useMirroredInputValue from '@hooks/useMirroredInputValue';
import type {MoneyRequestUpdateParams} from '@hooks/useMoneyRequestUpdateParams';
import useThemeStyles from '@hooks/useThemeStyles';
import useUpdateTransactionDescription from '@hooks/useUpdateTransactionDescription';

import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import {getInlineDescriptionErrorMessage} from '@libs/isValidMoneyRequestDescription';
import Parser from '@libs/Parser';
import StringUtils from '@libs/StringUtils';
import {getDescription} from '@libs/TransactionUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React, {useState} from 'react';
import {View} from 'react-native';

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
    const {translate} = useLocalize();
    const {updateDescription} = useUpdateTransactionDescription({transaction, updateParams});
    const [isEditing, setIsEditing] = useState(false);
    const [inputError, setInputError] = useState('');

    // The saved description is HTML, so it is compared and edited as markdown.
    const savedDescription = Parser.htmlToMarkdown(getDescription(transaction));
    const {inputValue, setInputValue, startEditing, finishEditing} = useMirroredInputValue(savedDescription, () => setInputError(''));
    const descriptionHTML = getDescription(transaction);
    const descriptionLabel = translate('common.description');

    const saveDescription = () => {
        const typedDescription = finishEditing();
        // Leaving the input untouched is not an edit. Comparing against the saved markdown instead would save a
        // description that only differs by the whitespace the conversion from HTML leaves at its end.
        if (typedDescription === undefined) {
            setInputError('');
            setIsEditing(false);
            return;
        }
        // The description page saves the value after its form strips invisible characters and trims it.
        const newDescription = StringUtils.removeInvisibleCharacters(typedDescription).trim();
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
            autoFocus
            shouldAllowFocusInLandscapeMode
            value={inputValue}
            onChangeText={setInputValue}
            onFocus={startEditing}
            onBlur={saveDescription}
            label={descriptionLabel}
            accessibilityLabel={descriptionLabel}
            autoGrowHeight
            maxAutoGrowHeight={variables.textInputAutoGrowMaxHeight}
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
        <View style={[styles.mh4, styles.mv2]}>
            {!isEditing ? (
                <>
                    <MenuItem.Root
                        onPress={() => setIsEditing(true)}
                        shouldAllowTextSelection={!!descriptionHTML}
                        style={[styles.moneyRequestFieldRow, !!errorText && styles.borderColorDanger]}
                        accessibilityLabel={[descriptionLabel, Parser.htmlToText(descriptionHTML), Parser.htmlToText(hint ?? ''), errorText].filter(Boolean).join(', ')}
                        sentryLabel={CONST.SENTRY_LABEL.MONEY_REQUEST_VIEW.DESCRIPTION_FIELD}
                    >
                        <MenuItem.Row>
                            <MenuItem.Content style={styles.gap0}>
                                {descriptionHTML ? (
                                    <>
                                        <MenuItem.FieldName>{descriptionLabel}</MenuItem.FieldName>
                                        <MenuItem.FieldValueHTML isSelectable>{descriptionHTML}</MenuItem.FieldValueHTML>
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
