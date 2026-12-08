import ListItemComposed from '@components/SelectionList/ListItemComposed';
import shouldShowRBRIndicator from '@components/SelectionList/utils/shouldShowRBRIndicator';

import useIsFSMasked from '@hooks/useIsFSMasked';

import React, {useId} from 'react';

import type {BareUserListItemProps, ListItem} from './types';

import UserListItemContent from './UserListItemContent';

/**
 * A variant of UserListItem for lists that never show a selection button.
 * Composes ListItem directly, no checkbox or radio button is rendered.
 *
 * Prefer UserListItem in most cases. Only use where a fully custom
 * right-side component handles selection (such as a standalone action button).
 */
function BareUserListItem<TItem extends ListItem>({
    item,
    isFocused,
    isFocusVisible,
    showTooltip,
    isDisabled,
    onSelectRow,
    onDismissError,
    shouldPreventEnterKeySubmit,
    onFocus,
    shouldSyncFocus,
    wrapperStyle,
    pressableStyle,
    forwardedFSClass,
    shouldDisableHoverStyle,
    shouldHighlightSelectedItem,
    shouldUseOptionRole,
}: BareUserListItemProps<TItem>) {
    // Disable accessible grouping when a right-side button is visible, so VoiceOver can focus it independently.
    const shouldDisableAccessibleGrouping = !!item.actionElement;
    // A masked row's subtitle can be a chat preview, which mustn't end up in the row's label. On the web the row points at the
    // (masked) subtitle instead, so screen readers still read it as the row's description
    const isRowMasked = useIsFSMasked(forwardedFSClass);
    const subtitleID = useId();
    const shouldDescribeWithSubtitle = isRowMasked && !!item.alternateText && !shouldDisableAccessibleGrouping;

    return (
        <ListItemComposed
            item={item}
            shouldShowTooltip={showTooltip}
            isFocused={isFocused}
            isFocusVisible={isFocusVisible}
            isDisabled={isDisabled}
            onSelectRow={onSelectRow}
            onDismissError={onDismissError}
            shouldPreventEnterKeySubmit={shouldPreventEnterKeySubmit}
            pressableStyle={pressableStyle}
            onFocus={onFocus}
            shouldSyncFocus={shouldSyncFocus}
            accessible={shouldDisableAccessibleGrouping ? false : undefined}
            shouldDisableHoverStyle={shouldDisableHoverStyle}
            shouldHighlightSelectedItem={shouldHighlightSelectedItem}
            shouldUseOptionRole={shouldUseOptionRole}
            accessibilityLabel={isRowMasked ? (item.text ?? '') : undefined}
            accessibilityDescribedBy={shouldDescribeWithSubtitle ? subtitleID : undefined}
        >
            <ListItemComposed.Row style={[wrapperStyle, item.itemStyle]}>
                <UserListItemContent
                    item={item}
                    forwardedFSClass={forwardedFSClass}
                    subtitleNativeID={subtitleID}
                />
                {shouldShowRBRIndicator(item) && <ListItemComposed.RBRIndicator item={item} />}
                {item.actionElement}
            </ListItemComposed.Row>
            {!!item.invitedSecondaryLogin && <ListItemComposed.InvitedSecondaryLoginFooter invitedSecondaryLogin={item.invitedSecondaryLogin} />}
        </ListItemComposed>
    );
}

export default BareUserListItem;
