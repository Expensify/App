/**
 * List-row wrapper that computes the participant row's subtitle (alternateText) for the money request confirmation list.
 */
import BareUserListItem from '@components/SelectionList/ListItem/BareUserListItem';
import type {BareUserListItemProps} from '@components/SelectionList/ListItem/types';

import useLocalize from '@hooks/useLocalize';
import useWorkspaceChatSubtitle from '@hooks/useWorkspaceChatSubtitle';

import React from 'react';

import type {MoneyRequestConfirmationListItem} from './types';

type ConfirmationParticipantListItemProps = BareUserListItemProps<MoneyRequestConfirmationListItem>;

function WorkspaceChatParticipantListItem({item, ...props}: ConfirmationParticipantListItemProps) {
    const alternateText = useWorkspaceChatSubtitle(item.reportID, item.expenseAmount);

    return (
        <BareUserListItem
            {...props}
            item={{...item, alternateText}}
        />
    );
}

function ConfirmationParticipantListItem({item, ...props}: ConfirmationParticipantListItemProps) {
    const {translate} = useLocalize();

    if (item.isPolicyExpenseChat) {
        return (
            <WorkspaceChatParticipantListItem
                {...props}
                item={item}
            />
        );
    }

    let alternateText = item.alternateText;
    if (item.isSelfDM) {
        alternateText = translate('reportActionsView.yourSpace');
    } else if (item.isInvoiceRoom) {
        alternateText = translate('workspace.common.invoices');
    }

    return (
        <BareUserListItem
            {...props}
            item={alternateText === item.alternateText ? item : {...item, alternateText}}
        />
    );
}

export default ConfirmationParticipantListItem;
