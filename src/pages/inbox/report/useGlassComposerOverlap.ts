/** Height of the message list covered by the Liquid Glass composer, so the list can scroll behind it. 0 when no glass composer floats over the list. */
import {isFloatingButtonGlassAvailable} from '@components/FloatingButtonGlass';

import useConciergeAskState from '@hooks/useConciergeAskState';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';

import {canUserInteractWithReport, canWriteInReport, isAdminsOnlyPostingRoom, isResolvedSupportTicket, isSupportTicket} from '@libs/ReportUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {isBlockedFromChatSelector} from '@selectors/BlockedFromChat';
import {policyRoleSelector} from '@selectors/Policy';
import {getStableReportSelector} from '@selectors/Report';

const GLASS_FOOTER_HEIGHT = variables.glassComposerHeight + CONST.CHAT_FOOTER_SECONDARY_ROW_HEIGHT + 2 * CONST.CHAT_FOOTER_SECONDARY_ROW_PADDING;

function useShouldHideComposer(reportID: string | undefined) {
    const {isOffline} = useNetwork();
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {selector: getStableReportSelector});
    const isReportArchived = useReportIsArchived(reportID);
    const [isBlockedFromChat] = useOnyx(ONYXKEYS.NVP_BLOCKED_FROM_CHAT, {selector: isBlockedFromChatSelector});
    const [policyRole] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`, {selector: policyRoleSelector});

    const canComment = canUserInteractWithReport(report, isReportArchived) && canWriteInReport(report) && (!isAdminsOnlyPostingRoom(report) || policyRole === CONST.POLICY.ROLE.ADMIN);

    return !canComment || !!isBlockedFromChat || isResolvedSupportTicket(report) || (isOffline && isSupportTicket(report));
}

function useGlassComposerOverlap(reportID: string | undefined) {
    const shouldHideComposer = useShouldHideComposer(reportID);
    const [isComposerFullSize = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${reportID}`);
    const {shouldShowWelcome: shouldShowConciergeWelcome} = useConciergeAskState(reportID);
    const {paddingBottom: bottomSafeAreaPadding} = useSafeAreaPaddings();

    if (shouldHideComposer || isComposerFullSize || shouldShowConciergeWelcome) {
        return 0;
    }
    return GLASS_FOOTER_HEIGHT + bottomSafeAreaPadding;
}

export default isFloatingButtonGlassAvailable ? useGlassComposerOverlap : () => 0;
export {GLASS_FOOTER_HEIGHT};
