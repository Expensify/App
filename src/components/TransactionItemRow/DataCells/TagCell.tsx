import type {EditableProps} from '@components/EditableCell';
import {EditableCell, usePopoverEditState} from '@components/EditableCell';
import TextWithIconCell from '@components/Search/SearchList/ListItem/TextWithIconCell';
import TagPickerModal from '@components/TagPicker/TagPickerModal';
import TextWithTooltip from '@components/TextWithTooltip';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {hasDependentTags} from '@libs/PolicyUtils';
import {getDecodedTagName} from '@libs/TagUtils';
import {getTagForDisplay} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import React from 'react';

import type TransactionDataCellProps from './TransactionDataCellProps';

type TagCellProps = TransactionDataCellProps &
    EditableProps<string> & {
        policyID?: string;
        policy?: Policy;
    };

function TagCell({canEdit, onSave, shouldUseNarrowLayout, shouldShowTooltip, transactionItem, policyID, policy: policyProp}: TagCellProps) {
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Tag']);
    const styles = useThemeStyles();

    const [livePolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`);
    const policy = livePolicy ? {...policyProp, ...livePolicy} : policyProp;

    const policyHasDependentTags = hasDependentTags(policy, policyTags);
    const shouldShowGLCode = !!policy?.showTagGLCodes && !!policy?.glCodes;

    const {isEditing, anchorRef, isPopoverVisible, popoverPosition, popoverHeight, anchorAlignment, shouldOpenAbove, startEditing, cancelEditing, handleSave} = usePopoverEditState({
        canEdit,
        value: transactionItem?.tag ?? '',
        onSave,
    });

    // Decode HTML entities so tags stored with encoding are displayed properly (e.g. `uno &amp; dos` display as `uno & dos`)
    const tagForDisplay = getDecodedTagName(getTagForDisplay(transactionItem));

    const displayContent = shouldUseNarrowLayout ? (
        <TextWithIconCell
            icon={icons.Tag}
            showTooltip={shouldShowTooltip}
            text={tagForDisplay}
            textStyle={[styles.textMicro, styles.mnh0]}
        />
    ) : (
        <TextWithTooltip
            shouldShowTooltip={shouldShowTooltip}
            text={tagForDisplay}
            numberOfLines={1}
            style={[styles.lineHeightLarge, styles.justifyContentCenter]}
            isSelectable
        />
    );

    return (
        <EditableCell
            canEdit={canEdit}
            accessibilityLabel={translate('common.tag')}
            isEditing={isEditing}
            onStartEditing={startEditing}
            anchorRef={anchorRef}
            popoverContent={
                <TagPickerModal
                    policyID={policyID}
                    selectedTag={transactionItem?.tag ?? ''}
                    transactionTag={transactionItem?.tag}
                    hasDependentTags={policyHasDependentTags}
                    shouldShowGLCode={shouldShowGLCode}
                    isVisible={isPopoverVisible}
                    onClose={cancelEditing}
                    anchorPosition={popoverPosition}
                    anchorAlignment={anchorAlignment}
                    searchInputThreshold={CONST.INLINE_EDIT_PICKER_SEARCH_INPUT_THRESHOLD}
                    popoverHeight={popoverHeight}
                    shouldMeasureAnchorPositionFromTop={!shouldOpenAbove}
                    shouldSwitchPositionIfOverflow={false}
                    onSelected={handleSave}
                />
            }
        >
            {displayContent}
        </EditableCell>
    );
}

export default TagCell;
