import AnchorPressOverrideContext from '@components/HTMLEngineProvider/HTMLRenderers/AnchorPressOverrideContext';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useSidePanelActions from '@hooks/useSidePanelActions';

import {navigateToAndOpenChildReport} from '@libs/actions/Report';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getAllPersonalDetails} from '@libs/PersonalDetailsStore';
import {getParticipantsPersonalDetails} from '@libs/PersonalDetailsUtils';
import {getExportIntegrationMessageHTML, getOriginalMessage, hasReasoning} from '@libs/ReportActionsUtils';

import ReportActionItemMessageWithExplain from '@pages/inbox/report/ReportActionItemMessageWithExplain';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {hasSeenTourSelector} from '@selectors/Onboarding';
import React from 'react';
import Onyx from 'react-native-onyx';

type ExportIntegrationProps = {
    action: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION>>;

    /** Original report from which the given reportAction is first created */
    originalReport: OnyxEntry<Report>;
};

function ExportIntegration({action, originalReport}: ExportIntegrationProps) {
    const {translate} = useLocalize();
    const [childReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(action?.childReportID)}`);
    const {accountID} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const isInSidePanel = useIsInSidePanel();
    const {openSidePanel} = useSidePanelActions();

    const openExportThread = async () => {
        if (!action) {
            return;
        }
        const [introSelected, onboarding, conciergeReportID] = await Onyx.multiGet([ONYXKEYS.NVP_INTRO_SELECTED, ONYXKEYS.NVP_ONBOARDING, ONYXKEYS.CONCIERGE_REPORT_ID]);
        const conciergeChat = await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
        const participantsPersonalDetails = getParticipantsPersonalDetails([accountID, Number(action.actorAccountID)], getAllPersonalDetails());
        navigateToAndOpenChildReport(
            childReport,
            action,
            originalReport,
            accountID,
            introSelected,
            participantsPersonalDetails,
            hasSeenTourSelector(onboarding),
            conciergeChat,
            onboarding?.hasCompletedGuidedSetupFlow,
            delegateAccountID,
            isInSidePanel ? (threadReportID) => openSidePanel({reportID: threadReportID}) : undefined,
        );
    };
    const getAnchorPressOverride = (_href: string, attributes?: Record<string, string>) =>
        attributes?.[CONST.EXPORT_INTEGRATION_THREAD_LINK_ATTRIBUTE] === 'true'
            ? () => {
                  openExportThread();
              }
            : undefined;

    // Omit the period inside the expense link when AskToExplain, which supplies it, follows.
    const message = getExportIntegrationMessageHTML(translate, action, getOriginalMessage(action)?.label, hasReasoning(action), originalReport, true);

    return (
        <AnchorPressOverrideContext.Provider value={getAnchorPressOverride}>
            <ReportActionItemMessageWithExplain
                message={message}
                action={action}
                childReport={childReport}
                originalReport={originalReport}
            />
        </AnchorPressOverrideContext.Provider>
    );
}

export default ExportIntegration;
