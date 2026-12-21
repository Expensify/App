import DropdownField from '@components/DropdownField';
import DropdownFieldRow from '@components/DropdownFieldRow';
import ExpenseFieldContainer from '@components/MoneyRequestConfirmationList/sections/ExpenseFieldContainer';
import {SELECTION_LIST_POPOVER_HEADER_HEIGHT} from '@components/SelectionListPopoverHeader';
import TagPickerModal from '@components/TagPicker/TagPickerModal';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getTagLists, hasDependentTags as hasDependentTagsPolicyUtils} from '@libs/PolicyUtils';
import {applyTagChanges, hasEnabledTags} from '@libs/TagsOptionsListUtils';
import {getTag, getTagForDisplay} from '@libs/TransactionUtils';

import {isFixResolvedByValue} from '@pages/ViolationFixer/getViolationFixes';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

import type ViolationFixProps from './types';

import useConfirmFieldDelete from './useConfirmFieldDelete';
import useViolationMessages from './useViolationMessages';

/** One tag level's row on a violation fixer card. The picked tag waits in the draft until Next. */
function TagFix({fix, data, draft, onDraftChange}: ViolationFixProps) {
    const {translate} = useLocalize();
    const tagListIndex = fix.tagListIndex ?? 0;
    const [policyTagLists] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(data.policy?.id)}`);
    const tagLists = getTagLists(policyTagLists);
    const tagListName = tagLists.at(tagListIndex)?.name;
    const confirmFieldDelete = useConfirmFieldDelete();
    const messages = useViolationMessages(fix.violations, data);
    const transactionTag = getTag(data.transaction);
    const hasDependentTags = hasDependentTagsPolicyUtils(data.policy, policyTagLists);
    // The tag as it will be saved, so a level below a picked parent is cleared and its list follows the new parent.
    const draftTag = applyTagChanges(transactionTag, draft.tagChanges ?? {}, {
        policyTags: policyTagLists,
        hasDependentTags,
        hasMultipleTagLists: data.policy?.hasMultipleTagLists ?? false,
    });
    const pickedTag = draft.tagChanges?.[tagListIndex];
    // As on the full expense: with tags off or none left enabled there is nothing to pick, so the row only offers to delete the tag.
    const canOnlyDeleteTag = (!data.policy?.areTagsEnabled || !hasEnabledTags(tagLists)) && !!transactionTag;
    const isFixed = isFixResolvedByValue(fix, pickedTag, {policyTagLists});
    const tag = getTag({tag: draftTag}, tagListIndex);
    const name = tagListName ?? translate('common.tag');
    const value = getTagForDisplay({tag: draftTag}, tagListIndex);
    const errorText = isFixed ? undefined : messages.join('\n');

    // Clears only this level, so the other levels of a multi-level tag are kept.
    const confirmTagDelete = () => {
        confirmFieldDelete(
            {
                title: translate('iou.tagDisabledAlert.title'),
                prompt: translate('iou.tagDisabledAlert.prompt'),
                confirmText: translate('iou.tagDisabledAlert.confirmText'),
            },
            () => onDraftChange({tagChanges: {...draft.tagChanges, [tagListIndex]: ''}}),
        );
    };

    if (canOnlyDeleteTag) {
        // Once the tag is deleted there is nothing left to fix here.
        if (pickedTag === '') {
            return null;
        }
        return (
            <ExpenseFieldContainer>
                <DropdownFieldRow
                    name={name}
                    value={value}
                    numberOfLinesValue={2}
                    errorText={errorText}
                    errorSize={CONST.FORM_HELP_MESSAGE_SIZE.COMPACT}
                    onPress={confirmTagDelete}
                    sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.TAG_FIELD}
                />
            </ExpenseFieldContainer>
        );
    }

    return (
        <ExpenseFieldContainer>
            <DropdownField
                name={name}
                value={value}
                numberOfLinesValue={2}
                errorText={errorText}
                errorSize={CONST.FORM_HELP_MESSAGE_SIZE.COMPACT}
                shouldOpenInDropdown
                listHeaderHeight={SELECTION_LIST_POPOVER_HEADER_HEIGHT}
                renderDropdown={({onClose, ...popoverProps}) => (
                    <TagPickerModal
                        {...popoverProps}
                        onClose={onClose}
                        shouldFitContentHeight
                        shouldShowHeader
                        policyID={data.policy?.id}
                        tagListIndex={tagListIndex}
                        selectedTag={tag}
                        transactionTag={draftTag}
                        hasDependentTags={hasDependentTags}
                        onSelected={(selectedTag) => {
                            // The list hands back an empty tag when the picked tag is tapped again, which keeps it picked.
                            if (!selectedTag) {
                                return;
                            }
                            // A new parent clears the levels below it, so a tag picked there earlier no longer applies.
                            const tagChanges = Object.fromEntries(Object.entries(draft.tagChanges ?? {}).filter(([index]) => !hasDependentTags || Number(index) < tagListIndex));
                            onDraftChange({tagChanges: {...tagChanges, [tagListIndex]: selectedTag}});
                        }}
                    />
                )}
                sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.TAG_FIELD}
            />
        </ExpenseFieldContainer>
    );
}

export default TagFix;
