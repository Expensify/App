/**
 * List-row wrapper that computes the participant row's subtitle (alternateText) for the money request confirmation list.
 */
import BareUserListItem from '@components/SelectionList/ListItem/BareUserListItem';
import type {BareUserListItemProps} from '@components/SelectionList/ListItem/types';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import {usePersonalDetail} from '@hooks/usePersonalDetails';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getSubmitToEmail} from '@libs/PolicyUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetails} from '@src/types/onyx';

import {loginSelector} from '@selectors/PersonalDetails';
import React from 'react';

import type {MoneyRequestConfirmationListItem} from './types';

type ConfirmationParticipantListItemProps = BareUserListItemProps<MoneyRequestConfirmationListItem>;

const displayNameOrLoginSelector = (personalDetails: PersonalDetails | undefined) => personalDetails?.displayName ?? personalDetails?.login;

function WorkspaceChatParticipantListItem({item, ...props}: ConfirmationParticipantListItemProps) {
    const {translate} = useLocalize();

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(item.reportID)}`);
    const [reportDraft] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${getNonEmptyStringOnyxID(item.reportID)}`);
    const workspaceChat = report ?? reportDraft;
    const [realPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(workspaceChat?.policyID)}`);
    const [policyDraft] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${getNonEmptyStringOnyxID(workspaceChat?.policyID)}`);
    const policy = realPolicy ?? policyDraft;
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [ownerLogin] = usePersonalDetail(workspaceChat?.ownerAccountID, loginSelector);

    const submitToLogin = workspaceChat?.policyID ? getSubmitToEmail(policy, workspaceChat, ownerLogin, rules) : undefined;
    const submitToName = usePersonalDetailByLogin(submitToLogin, displayNameOrLoginSelector);

    return (
        <BareUserListItem
            {...props}
            item={{...item, alternateText: submitToName ? translate('iou.submitsTo', submitToName) : translate('workspace.common.workspace')}}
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
