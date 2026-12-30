/**
 * Popover role picker for inline editing a workspace member's role from the members table.
 */
import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {ComponentRef} from 'react';
import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React, {useRef} from 'react';
import {View} from 'react-native';

import type PopoverWithMeasuredContentProps from './PopoverWithMeasuredContent/types';
import type {ListItemType} from './WorkspaceMemberRoleList';

import PopoverWithMeasuredContent from './PopoverWithMeasuredContent';
import SelectionList from './SelectionList';
import SingleSelectListItem from './SelectionList/ListItem/SingleSelectListItem';
import {getAssignableWorkspaceMemberRoleItems} from './WorkspaceMemberRoleList';

const DEFAULT_ANCHOR_ALIGNMENT = {
    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
};

type WorkspaceMemberRolePickerModalProps = {
    onClose: () => void;

    /** The policy whose assignable roles should be shown */
    policy: OnyxEntry<Policy>;

    selectedRole?: string;

    /** When provided, restricts the selectable roles to this set (e.g. an Authorized Payer may only be an Admin or Payments Admin) */
    allowedRoles?: Array<ValueOf<typeof CONST.POLICY.ROLE>>;

    onSelected?: (role: ValueOf<typeof CONST.POLICY.ROLE>) => void;

    /** Height of the picker. Defaults to the height its roles need. */
    popoverHeight?: number;
} & Omit<PopoverWithMeasuredContentProps, 'anchorRef' | 'children' | 'onClose'>;

/**
 * Authorized Payer rows only show two roles, so inversion has to use that shorter height instead of the full dropdown max.
 */
function useWorkspaceMemberRolePickerPopover({policy, selectedRole, allowedRoles}: Pick<WorkspaceMemberRolePickerModalProps, 'policy' | 'selectedRole' | 'allowedRoles'>) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {windowHeight} = useWindowDimensions();
    const {isInLandscapeMode} = useResponsiveLayout();
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();

    const availableRoleItems = getAssignableWorkspaceMemberRoleItems(translate, selectedRole, policy, currentUserLogin, allowedRoles);
    // Padding sits outside the list, matching Spend tag / GroupBy, so it is not clipped into a scrollbar.
    // The popover adds the top padding, the gap above Save, the Save button and the footer's bottom padding.
    const listHeight = styles.getSelectionListPopoverHeight({
        itemCount: availableRoleItems.length || 1,
        itemHeight: variables.optionRowHeight,
        windowHeight,
        isInLandscapeMode,
        hasButton: true,
    }).height;
    const popoverHeight = Math.min(
        styles.pt4.paddingTop + listHeight + styles.mt4.marginTop + variables.componentSizeLarge + styles.pb5.paddingBottom,
        styles.getPopoverMaxHeight(windowHeight, isInLandscapeMode).maxHeight,
    );

    return {availableRoleItems, popoverHeight};
}

type RoleSelectionProps = {
    items: ListItemType[];
    onSelected: WorkspaceMemberRolePickerModalProps['onSelected'];
    onClose: () => void;
};

function RoleSelection({items, onSelected, onClose}: RoleSelectionProps) {
    const styles = useThemeStyles();
    const draft = useAccountingSelectionDraft(items, (item) => {
        onSelected?.(item.value);
        onClose();
    });
    return (
        <SelectionList
            data={draft.data}
            ListItem={SingleSelectListItem}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={{...draft.confirmButtonOptions, style: styles.mt4}}
            initiallyFocusedItemKey={items.find((item) => item.isSelected)?.keyForList}
            style={{contentContainerStyle: [styles.pb0]}}
        />
    );
}

function WorkspaceMemberRolePickerModal({
    isVisible,
    onClose,
    anchorPosition,
    policy,
    selectedRole,
    allowedRoles,
    onSelected,
    anchorAlignment = DEFAULT_ANCHOR_ALIGNMENT,
    shouldMeasureAnchorPositionFromTop = false,
    shouldSwitchPositionIfOverflow = true,
    popoverHeight,
}: WorkspaceMemberRolePickerModalProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const anchorRef = useRef<ComponentRef<typeof View>>(null);

    const {availableRoleItems, popoverHeight: contentHeight} = useWorkspaceMemberRolePickerPopover({policy, selectedRole, allowedRoles});
    const resolvedHeight = popoverHeight ?? contentHeight;

    return (
        <PopoverWithMeasuredContent
            anchorRef={anchorRef}
            isVisible={isVisible}
            onClose={onClose}
            anchorPosition={anchorPosition}
            popoverDimensions={{
                width: CONST.POPOVER_DROPDOWN_WIDTH,
                height: resolvedHeight,
            }}
            anchorAlignment={anchorAlignment}
            innerContainerStyle={StyleUtils.getWidthStyle(CONST.POPOVER_DROPDOWN_WIDTH)}
            restoreFocusType={CONST.MODAL.RESTORE_FOCUS_TYPE.DELETE}
            shouldSwitchPositionIfOverflow={shouldSwitchPositionIfOverflow}
            shouldEnableNewFocusManagement
            shouldMeasureAnchorPositionFromTop={shouldMeasureAnchorPositionFromTop}
            shouldDisplayBelowModals
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <View style={[StyleUtils.getHeight(resolvedHeight), styles.flexColumn, styles.pt4]}>
                {isVisible && (
                    <RoleSelection
                        items={availableRoleItems}
                        onSelected={onSelected}
                        onClose={onClose}
                    />
                )}
            </View>
        </PopoverWithMeasuredContent>
    );
}

export default WorkspaceMemberRolePickerModal;
export {useWorkspaceMemberRolePickerPopover};
