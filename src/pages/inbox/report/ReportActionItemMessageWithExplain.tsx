import ExplainLinkPressContext from '@components/HTMLEngineProvider/HTMLRenderers/ExplainLinkPressContext';
import RenderHTML from '@components/RenderHTML';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {explain} from '@libs/actions/Report';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import {getAllPersonalDetails} from '@libs/PersonalDetailsStore';
import {getParticipantsPersonalDetails} from '@libs/PersonalDetailsUtils';
import {hasReasoning} from '@libs/ReportActionsUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {hasSeenTourSelector} from '@selectors/Onboarding';
import React from 'react';
import Onyx from 'react-native-onyx';

import ReportActionItemBasicMessage from './ReportActionItemBasicMessage';

type ReportActionItemMessageWithExplainProps = {
    message: string;
    action: OnyxEntry<ReportAction>;
    childReport: OnyxEntry<Report>;

    /** Original report from which the given reportAction is first created */
    originalReport: OnyxEntry<Report>;
};

/**
 * Wrapper component that renders a message and automatically appends the "Explain" link
 * if the action has reasoning.
 */
function ReportActionItemMessageWithExplain({message, action, childReport, originalReport}: ReportActionItemMessageWithExplainProps) {
    const {translate} = useLocalize();
    const personalDetail = useCurrentUserPersonalDetails();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const delegateAccountID = useDelegateAccountID();

    const actionHasReasoning = hasReasoning(action);
    const computedMessage = actionHasReasoning ? `${message}${translate('iou.AskToExplain')}` : message;

    const explainAction = async () => {
        const [introSelected, onboarding, conciergeReportID] = await Onyx.multiGet([ONYXKEYS.NVP_INTRO_SELECTED, ONYXKEYS.NVP_ONBOARDING, ONYXKEYS.CONCIERGE_REPORT_ID]);
        const conciergeChat = await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
        const participantsPersonalDetails = getParticipantsPersonalDetails([personalDetail.accountID, Number(action?.actorAccountID)], getAllPersonalDetails());
        explain({
            childReport,
            originalReport,
            reportAction: action,
            translate,
            currentUserAccountID: personalDetail.accountID,
            introSelected,
            conciergeChat,
            isSelfTourViewed: hasSeenTourSelector(onboarding),
            // The stored flag, not the selector value, which answers `true` for an NVP with no flag and would skip the guided setup
            hasCompletedGuidedSetupFlow: onboarding?.hasCompletedGuidedSetupFlow,
            delegateAccountID,
            participantsPersonalDetails,
            timezone: personalDetail?.timezone,
        });
    };

    const startExplanation = () => {
        explainAction();
    };

    return (
        <ReportActionItemBasicMessage>
            <ExplainLinkPressContext.Provider value={startExplanation}>
                <RenderHTML
                    html={`<comment><muted-text>${computedMessage}</muted-text></comment>`}
                    isSelectable={!canUseTouchScreen() || !shouldUseNarrowLayout}
                />
            </ExplainLinkPressContext.Provider>
        </ReportActionItemBasicMessage>
    );
}

ReportActionItemMessageWithExplain.displayName = 'ReportActionItemMessageWithExplain';

export default ReportActionItemMessageWithExplain;
