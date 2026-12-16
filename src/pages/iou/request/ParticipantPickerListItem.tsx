/**
 * List-row wrapper that computes a workspace chat's subtitle (alternateText) for the expense participant picker.
 */
import InviteMemberListItem from '@components/SelectionList/ListItem/InviteMemberListItem';
import type {ListItemProps} from '@components/SelectionList/ListItem/types';

import useWorkspaceChatSubtitle from '@hooks/useWorkspaceChatSubtitle';

import type {OptionWithKey} from '@libs/OptionsListUtils/types';

import React from 'react';

/** A row of the participant picker */
type ParticipantPickerOption = OptionWithKey & {
    /** Amount of the expense being created, in cents, so a workspace row names the approver for that amount */
    expenseAmount?: number;
};

type ParticipantPickerListItemProps = ListItemProps<ParticipantPickerOption>;

function WorkspaceChatPickerListItem({item, ...props}: ParticipantPickerListItemProps) {
    const alternateText = useWorkspaceChatSubtitle(item.reportID, item.expenseAmount);

    return (
        <InviteMemberListItem
            {...props}
            item={{...item, alternateText}}
        />
    );
}

function ParticipantPickerListItem({item, ...props}: ParticipantPickerListItemProps) {
    if (item.isPolicyExpenseChat && !item.private_isArchived) {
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
export type {ParticipantPickerOption};
