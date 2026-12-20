import AnchorRenderer from '@components/HTMLEngineProvider/HTMLRenderers/AnchorRenderer';
import {useSession} from '@components/OnyxListItemProvider';
import RenderHTML from '@components/RenderHTML';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {openLink} from '@libs/actions/Link';
import {explain} from '@libs/actions/Report';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import {getAllPersonalDetails} from '@libs/PersonalDetailsStore';
import {getParticipantsPersonalDetails} from '@libs/PersonalDetailsUtils';
import {hasReasoning} from '@libs/ReportActionsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import type {CustomRendererProps, CustomTagRendererRecord, TPhrasing, TText} from '@native-html/render';
import type {GestureResponderEvent} from 'react-native';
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

function MessageAnchorRenderer(props: CustomRendererProps<TText | TPhrasing>) {
    if (props.tnode.attributes.href?.endsWith(CONST.CONCIERGE_EXPLAIN_LINK_PATH)) {
        // Only Explain uses the custom press handler; destinations keep the standard link tooltip and menu.
        const {InternalRenderer} = props;
        return <InternalRenderer {...props} />;
    }

    return <AnchorRenderer {...props} />;
}

const MESSAGE_RENDERERS: CustomTagRendererRecord = {a: MessageAnchorRenderer};

/**
 * Wrapper component that renders a message and automatically appends the "Explain" link
 * if the action has reasoning.
 */
function ReportActionItemMessageWithExplain({message, action, childReport, originalReport}: ReportActionItemMessageWithExplainProps) {
    const {translate} = useLocalize();
    const personalDetail = useCurrentUserPersonalDetails();
    const {environmentURL} = useEnvironment();
    const session = useSession();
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

    const handleLinkPress = (event: GestureResponderEvent | KeyboardEvent, href: string) => {
        // Handle the special "Explain" link
        if (href.endsWith(CONST.CONCIERGE_EXPLAIN_LINK_PATH)) {
            explainAction();
            return;
        }

        // For all other links, use the default link handler
        openLink(href, environmentURL, false, session);
    };

    return (
        <ReportActionItemBasicMessage>
            <RenderHTML
                html={`<comment><muted-text>${computedMessage}</muted-text></comment>`}
                isSelectable={!canUseTouchScreen() || !shouldUseNarrowLayout}
                onLinkPress={handleLinkPress}
                customRenderers={MESSAGE_RENDERERS}
            />
        </ReportActionItemBasicMessage>
    );
}

ReportActionItemMessageWithExplain.displayName = 'ReportActionItemMessageWithExplain';

export default ReportActionItemMessageWithExplain;
