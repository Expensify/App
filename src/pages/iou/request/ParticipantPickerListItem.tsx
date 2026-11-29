/**
 * List-row wrapper that computes a workspace chat's subtitle (alternateText) for the expense participant picker.
 */
import InviteMemberListItem from '@components/SelectionList/ListItem/InviteMemberListItem';
import type {ListItemProps} from '@components/SelectionList/ListItem/types';

import useWorkspaceChatSubtitle from '@hooks/useWorkspaceChatSubtitle';

import type {OptionWithKey} from '@libs/OptionsListUtils/types';

import React from 'react';

type ParticipantPickerListItemProps = ListItemProps<OptionWithKey>;

function WorkspaceChatPickerListItem({item, ...props}: ParticipantPickerListItemProps) {
    const alternateText = useWorkspaceChatSubtitle(item.reportID);

    return (
        <InviteMemberListItem
            {...props}
            item={{...item, alternateText}}
        />
    );
}

function ParticipantPickerListItem({item, ...props}: ParticipantPickerListItemProps) {
    // A selected workspace chat keeps the "Workspace" subtitle getPolicyExpenseReportOption gives it, and an archived one keeps its own.
    if (item.isPolicyExpenseChat && !item.isSelected && !item.private_isArchived) {
        return (
            <WorkspaceChatPickerListItem
                {...props}
                item={item}
            />
        );
    }

    return (
        <InviteMemberListItem
            {...props}
            item={item}
        />
    );
}

export default ParticipantPickerListItem;
