import {EditableCell, usePopoverEditState} from '@components/EditableCell';
import type {EditableProps} from '@components/EditableCell';
import TextWithIconCell from '@components/Search/SearchList/ListItem/TextWithIconCell';
import type {ListItem} from '@components/SelectionList/types';
import TextWithTooltip from '@components/TextWithTooltip';
import type {TransactionItemRowProps} from '@components/TransactionItemRow/types';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {getDecodedLeafCategoryName, isCategoryMissing} from '@libs/CategoryUtils';

import CONST from '@src/CONST';

import React from 'react';

import type TransactionDataCellProps from './TransactionDataCellProps';

import InlineCategoryPicker from './InlineCategoryPicker';

type CategoryCellProps = TransactionDataCellProps &
    Omit<EditableProps<string>, 'onSave'> & {
        onSave?: TransactionItemRowProps['onEditCategory'];
        policyID?: string;

        /** The account the expense belongs to, passed only when the current user owns it, so the picker lists just their categories */
        ownerAccountID?: number;

        /** The account the expense belongs to, passed when someone else owns it, so the picker splits the categories by what that member can use */
        submitterAccountID?: number;
    };

function CategoryCell({shouldUseNarrowLayout, shouldShowTooltip, transactionItem, canEdit, onSave, policyID, ownerAccountID, submitterAccountID}: CategoryCellProps) {
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Folder']);
    const styles = useThemeStyles();

    // For display: decoded category name for user-readable text
    const categoryForDisplay = isCategoryMissing(transactionItem?.category) ? '' : getDecodedLeafCategoryName(transactionItem?.category ?? '');

    // For picker comparison: raw category name (empty if missing, matches IOURequestStepCategory)
    const categoryForComparison = isCategoryMissing(transactionItem?.category) ? '' : (transactionItem?.category ?? '');

    const {isEditing, anchorRef, isPopoverVisible, popoverPosition, popoverHeight, anchorAlignment, shouldOpenAbove, startEditing, cancelEditing, handleSave} = usePopoverEditState({
        canEdit,
        value: categoryForComparison,
        onSave,
    });

    const handleCategorySelected = (item: ListItem) => {
        handleSave(item.keyForList);
    };

    const displayContent = shouldUseNarrowLayout ? (
        <TextWithIconCell
            icon={icons.Folder}
            showTooltip={shouldShowTooltip}
            text={categoryForDisplay}
            textStyle={[styles.textMicro, styles.mnh0]}
        />
    ) : (
        <TextWithTooltip
            shouldShowTooltip={shouldShowTooltip}
            text={categoryForDisplay}
            numberOfLines={1}
            style={[styles.lineHeightLarge, styles.justifyContentCenter]}
            isSelectable
        />
    );

    return (
        <EditableCell
            canEdit={canEdit}
            accessibilityLabel={translate('common.category')}
            isEditing={isEditing}
            onStartEditing={startEditing}
            anchorRef={anchorRef}
            popoverContent={
                <InlineCategoryPicker
                    policyID={policyID}
                    onSave={onSave}
                    selectedCategory={categoryForComparison}
                    searchInputThreshold={CONST.INLINE_EDIT_PICKER_SEARCH_INPUT_THRESHOLD}
                    isVisible={isPopoverVisible}
                    onClose={cancelEditing}
                    anchorPosition={popoverPosition}
                    anchorAlignment={anchorAlignment}
                    popoverHeight={popoverHeight}
                    shouldMeasureAnchorPositionFromTop={!shouldOpenAbove}
                    shouldSwitchPositionIfOverflow={false}
                    onSelected={handleCategorySelected}
                    ownerAccountID={ownerAccountID}
                    submitterAccountID={submitterAccountID}
                />
            }
        >
            {displayContent}
        </EditableCell>
    );
}

export default CategoryCell;
