/**
 * A Merchant or Description cell outside the table's edit mode. It shows the value and saves an inline edit on blur or submit.
 */
import {EditableCell, useInlineEditState} from '@components/EditableCell';
import {useEditingCellActions} from '@components/EditableCell/EditingCellContext';
import type {EditableProps} from '@components/EditableCell/types';
import TextWithTooltip from '@components/TextWithTooltip';

import useEditableMerchantOrDescription from '@hooks/useEditableMerchantOrDescription';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {isSameMerchantOrDescription, normalizeMerchantOrDescription} from '@libs/ExpenseTableEditDraftUtils';
import isValidMoneyRequestDescription from '@libs/isValidMoneyRequestDescription';
import Parser from '@libs/Parser';
import showInlineEditError from '@libs/showInlineEditError';
import StringUtils from '@libs/StringUtils';

import React, {useEffect} from 'react';

import MerchantOrDescriptionInput from './MerchantOrDescriptionInput';

type InlineMerchantOrDescriptionCellProps = {
    merchantOrDescription: string;
    shouldUseNarrowLayout?: boolean;
    shouldShowTooltip: boolean;
    isDescription?: boolean;
} & EditableProps<string>;

function InlineMerchantOrDescriptionCell({merchantOrDescription, shouldShowTooltip, shouldUseNarrowLayout, isDescription, canEdit, onSave}: InlineMerchantOrDescriptionCellProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {editableValue, accountIDToName} = useEditableMerchantOrDescription(merchantOrDescription, isDescription);
    const {setShouldPreserveEditorFocus} = useEditingCellActions();

    const text = !isDescription ? merchantOrDescription : StringUtils.lineBreaksToSpaces(Parser.htmlToText(merchantOrDescription, {accountIDToName}));

    const {isEditing, isAwaitingConfirm, localValue, setLocalValue, startEditing, save, cancelEditing} = useInlineEditState(
        canEdit,
        editableValue,
        onSave
            ? (value) => {
                  if (isDescription && !isValidMoneyRequestDescription(StringUtils.removeInvisibleCharacters(value))) {
                      showInlineEditError(translate('iou.error.descriptionTooLong'));
                      return false;
                  }
                  return onSave(normalizeMerchantOrDescription(value, isDescription));
              }
            : undefined,
        (value, originalValue) => isSameMerchantOrDescription(value, originalValue, isDescription),
    );

    // Description replaces its single-line preview with a taller editor, so blurring it early can move a sibling pencil before mouse-up.
    // Release preservation when a save starts, so its eventual completion cannot clear the next editor's flag.
    useEffect(() => {
        if (!isDescription || !isEditing || isAwaitingConfirm) {
            return;
        }
        setShouldPreserveEditorFocus(true);
        return () => setShouldPreserveEditorFocus(false);
    }, [isDescription, isEditing, isAwaitingConfirm, setShouldPreserveEditorFocus]);

    return (
        <EditableCell
            canEdit={canEdit}
            accessibilityLabel={translate(isDescription ? 'common.description' : 'common.merchant')}
            isEditing={isEditing}
            onStartEditing={startEditing}
            editContentContainerStyle={isDescription && styles.mv2}
            editContent={
                <MerchantOrDescriptionInput
                    isDescription={isDescription}
                    value={localValue}
                    onChangeText={setLocalValue}
                    onBlur={save}
                    onSubmitEditing={save}
                    onCancel={cancelEditing}
                    autoFocus
                />
            }
        >
            <TextWithTooltip
                shouldShowTooltip={shouldShowTooltip}
                text={isDescription ? text : localValue}
                numberOfLines={1}
                style={shouldUseNarrowLayout ? [styles.lh20, styles.pre, styles.justifyContentCenter, styles.flex1] : [styles.lineHeightXLarge]}
                isSelectable
            />
        </EditableCell>
    );
}

export default InlineMerchantOrDescriptionCell;
export type {InlineMerchantOrDescriptionCellProps};
