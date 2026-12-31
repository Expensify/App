import Button from '@components/Button';
import RenderHTML from '@components/RenderHTML';
import ActionableItemButtons from '@components/ReportActionItem/ActionableItemButtons';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import usePressLoadingGroup from '@hooks/usePressLoadingGroup';
import useReportIsArchived from '@hooks/useReportIsArchived';

import {isPolicyAdmin, isPolicyMember, isPolicyOwner} from '@libs/PolicyUtils';
import {getActionableMentionWhisperMessage, getOriginalMessage, isSystemUserMentioned} from '@libs/ReportActionsUtils';
import {canInviteMembersToReport, isSupportTicket} from '@libs/ReportUtils';

import ReportActionItemBasicMessage from '@pages/inbox/report/ReportActionItemBasicMessage';

import {resolveActionableMentionWhisper} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React from 'react';

type MentionWhisperContentProps = {
    action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER>;

    /** ID of the original report from which the given reportAction is first created */
    originalReportID: string | undefined;

    /** Report that owns this action for mutations (thread / merged-list cases use originalReport). This is a stable projection (heartbeat fields stripped). */
    actionOwnerReportStable: OnyxEntry<Report>;

    parentReport?: OnyxEntry<Report>;

    /** Policy ID for the current report */
    policyID: string | undefined;
};

function MentionWhisperContent({action, actionOwnerReportStable, parentReport, originalReportID, policyID}: MentionWhisperContentProps) {
    const {translate} = useLocalize();
    const isOriginalReportArchived = useReportIsArchived(originalReportID);
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const [personalPolicyID] = useOnyx(ONYXKEYS.PERSONAL_POLICY_ID);
    const {isButtonLoading, pressButton} = usePressLoadingGroup();

    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);

    // Subscribe to the full report here — the resolve action needs heartbeat fields for its failure-revert payload.
    const [actionOwnerReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${actionOwnerReportStable?.reportID}`);
    const [targetAccountDetails] = usePersonalDetailsByIDs(getOriginalMessage(action)?.inviteeAccountIDs);

    const isReportInPolicy = !!policyID && policyID !== CONST.POLICY.ID_FAKE && personalPolicyID !== policyID;
    const hasMentionedPolicyMembers = getOriginalMessage(action)?.inviteeEmails?.every((login) => isPolicyMember(policy, login));
    const canInviteToChat = !isSupportTicket(actionOwnerReportStable) || canInviteMembersToReport(actionOwnerReport, policy, isOriginalReportArchived, currentUserAccountID);

    const canInviteToSubmitExpense =
        !isSupportTicket(actionOwnerReportStable) &&
        (isPolicyAdmin(policy) || isPolicyOwner(policy, currentUserAccountID)) &&
        isReportInPolicy &&
        !isSystemUserMentioned(action) &&
        !hasMentionedPolicyMembers;

    const resolveWhisper = (resolution: ValueOf<typeof CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION>) =>
        pressButton(resolution, () => resolveActionableMentionWhisper(actionOwnerReport, action, resolution, isOriginalReportArchived, currentUserAccountID, parentReport));

    return (
        <ReportActionItemBasicMessage>
            <RenderHTML html={getActionableMentionWhisperMessage(translate, action, targetAccountDetails)} />
            <ActionableItemButtons layout="vertical">
                {canInviteToSubmitExpense && (
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.REPORT.MENTION_WHISPER_INVITE_TO_SUBMIT_BUTTON}
                        isLoading={isButtonLoading(CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE_TO_SUBMIT_EXPENSE)}
                        onPress={() => resolveWhisper(CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE_TO_SUBMIT_EXPENSE)}
                    >
                        <Button.Text>{translate('actionableMentionWhisperOptions.inviteToSubmitExpense')}</Button.Text>
                    </Button>
                )}
                {canInviteToChat && (
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.REPORT.MENTION_WHISPER_INVITE_TO_CHAT_BUTTON}
                        isLoading={isButtonLoading(CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE)}
                        onPress={() => resolveWhisper(CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE)}
                    >
                        <Button.Text>{translate('actionableMentionWhisperOptions.inviteToChat')}</Button.Text>
                    </Button>
                )}
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.REPORT.MENTION_WHISPER_NOTHING_BUTTON}
                    isLoading={isButtonLoading(CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.NOTHING)}
                    onPress={() => resolveWhisper(CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.NOTHING)}
                >
                    <Button.Text>{translate('actionableMentionWhisperOptions.nothing')}</Button.Text>
                </Button>
            </ActionableItemButtons>
        </ReportActionItemBasicMessage>
    );
}

export default MentionWhisperContent;
