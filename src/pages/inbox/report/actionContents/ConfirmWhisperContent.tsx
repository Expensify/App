import Button from '@components/Button';
import MentionReportContext from '@components/HTMLEngineProvider/HTMLRenderers/MentionReportRenderer/MentionReportContext';
import ActionableItemButtons from '@components/ReportActionItem/ActionableItemButtons';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {useReportIDToNameMapForRecentMessages} from '@hooks/useReportIDToNameMap';
import useReportIsArchived from '@hooks/useReportIsArchived';

import {resolveActionableMentionConfirmWhisper} from '@libs/actions/Report';

import ReportActionItemMessage from '@pages/inbox/report/ReportActionItemMessage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';

type ConfirmWhisperContentProps = {
    action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_INVITE_TO_SUBMIT_EXPENSE_CONFIRM_WHISPER>;
    reportID: string | undefined;

    /** ID of the original report from which the given reportAction is first created */
    originalReportID: string | undefined;

    /** Report that owns this action for mutations (thread / merged-list cases use originalReport). This is a stable projection (heartbeat fields stripped). */
    actionOwnerReportStable: OnyxEntry<Report>;
};

function ConfirmWhisperContent({action, reportID, originalReportID, actionOwnerReportStable}: ConfirmWhisperContentProps) {
    const isOriginalReportArchived = useReportIsArchived(originalReportID);
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const {translate} = useLocalize();
    const mentionReportContextValue = {currentReportID: reportID, exactlyMatch: true};

    // Subscribe to the full report here — the resolve action needs heartbeat fields for its failure-revert payload.
    const [actionOwnerReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${actionOwnerReportStable?.reportID}`);

    // Names of the rooms the report's last messages mention, which resolving the whisper writes back as its optimistic last message
    const reportIDToName = useReportIDToNameMapForRecentMessages([actionOwnerReportStable?.reportID], currentUserAccountID);

    return (
        <MentionReportContext.Provider value={mentionReportContextValue}>
            <View>
                <ReportActionItemMessage
                    action={action}
                    reportID={reportID}
                    displayAsGroup
                />
                <ActionableItemButtons layout="horizontal">
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.REPORT.CONFIRM_WHISPER_CONFIRM_BUTTON}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        onPress={() =>
                            resolveActionableMentionConfirmWhisper(
                                actionOwnerReport,
                                action,
                                CONST.REPORT.ACTIONABLE_MENTION_INVITE_TO_SUBMIT_EXPENSE_CONFIRM_WHISPER.DONE,
                                isOriginalReportArchived,
                                currentUserAccountID,
                                reportIDToName,
                            )
                        }
                    >
                        <Button.Text>{translate('common.buttonConfirm')}</Button.Text>
                    </Button>
                </ActionableItemButtons>
            </View>
        </MentionReportContext.Provider>
    );
}

export default ConfirmWhisperContent;
