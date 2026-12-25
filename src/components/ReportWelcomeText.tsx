import {useMentionedAccountIDToNameMap} from '@hooks/useAccountIDToNameMap';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import usePreferredPolicy from '@hooks/usePreferredPolicy';
import {useReportName} from '@hooks/useReportAttributes';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useThemeStyles from '@hooks/useThemeStyles';

import {getPersonalDetailsForAccountIDs} from '@libs/PersonalDetailsUtils';
import {buildRoomPlaceholderMap} from '@libs/ReportIDToNameMapUtils';
import {getReportName} from '@libs/ReportNameUtils';
import {
    getInvoiceReceiverPolicyID,
    getMentionedReportIDsInDescriptions,
    getParticipantsAccountIDsForDisplay,
    getPolicyName,
    isChatRoom as isChatRoomReportUtils,
    isConciergeChatReport,
    isInvoiceRoom as isInvoiceRoomReportUtils,
    isPolicyExpenseChat as isPolicyExpenseChatReportUtils,
    isSelfDM as isSelfDMReportUtils,
    isSystemChat as isSystemChatReportUtils,
    temporary_getMoneyRequestOptions,
} from '@libs/ReportUtils';
import SidebarUtils from '@libs/SidebarUtils';

import CONST from '@src/CONST';
import type {IOUType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Policy, Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import React from 'react';
import {View} from 'react-native';

import RenderHTML from './RenderHTML';
import Text from './Text';

type ReportWelcomeTextProps = {
    report: OnyxEntry<Report>;

    /** The policy for the current route */
    policy: OnyxEntry<Policy>;
};

function ReportWelcomeText({report, policy}: ReportWelcomeTextProps) {
    const {translate, localeCompare, formatPhoneNumber} = useLocalize();
    const styles = useThemeStyles();
    const {environmentURL} = useEnvironment();
    const buildDynamicRoute = useScreenBoundDynamicRoute();
    const derivedReportName = useReportName(report?.reportID);
    const {isRestrictedToPreferredPolicy} = usePreferredPolicy();
    const isPolicyExpenseChat = isPolicyExpenseChatReportUtils(report);
    const [reportMetadata] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${report?.reportID || undefined}`);
    const invoiceReceiverPolicyID = getInvoiceReceiverPolicyID(report);
    const [invoiceReceiverPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${invoiceReceiverPolicyID}`);
    const isReportArchived = useReportIsArchived(report?.reportID);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const isConciergeChat = isConciergeChatReport(report, conciergeReportID);
    const isChatRoom = isChatRoomReportUtils(report);
    const isSelfDM = isSelfDMReportUtils(report);
    const isInvoiceRoom = isInvoiceRoomReportUtils(report);
    const isSystemChat = isSystemChatReportUtils(report);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const isDefault = !(isChatRoom || isPolicyExpenseChat || isSelfDM || isSystemChat);
    const participantAccountIDs = getParticipantsAccountIDsForDisplay(report, reportMetadata, undefined, true, true);
    const moneyRequestOptions = temporary_getMoneyRequestOptions(report, policy, participantAccountIDs, rules, isReportArchived, isRestrictedToPreferredPolicy);
    const policyName = getPolicyName({report, unavailableTranslation: translate('workspace.common.unavailable')});
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const accountIDToName = useMentionedAccountIDToNameMap(isPolicyExpenseChat ? policy?.description : undefined);

    const filteredOptions = moneyRequestOptions.filter(
        (
            item,
        ): item is Exclude<
            IOUType,
            typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND | typeof CONST.IOU.TYPE.CREATE | typeof CONST.IOU.TYPE.INVOICE | typeof CONST.IOU.TYPE.SPLIT_EXPENSE
        > => item !== CONST.IOU.TYPE.INVOICE,
    );
    const additionalText = filteredOptions
        .map(
            (item, index) =>
                `${index === filteredOptions.length - 1 && index > 0 ? `${translate('common.or')} ` : ''}${translate(
                    item === 'submit' ? `reportActionsView.create` : `reportActionsView.iouTypes.${item}`,
                )}`,
        )
        .join(', ');
    const reportName = getReportName(report, derivedReportName);
    const shouldShowUsePlusButtonText =
        moneyRequestOptions.includes(CONST.IOU.TYPE.PAY) ||
        moneyRequestOptions.includes(CONST.IOU.TYPE.SUBMIT) ||
        moneyRequestOptions.includes(CONST.IOU.TYPE.TRACK) ||
        moneyRequestOptions.includes(CONST.IOU.TYPE.SPLIT);

    const reportDetailsPath = buildDynamicRoute(DYNAMIC_ROUTES.REPORT_DETAILS.path);
    const reportDetailsLink = report?.reportID ? `${environmentURL}/${reportDetailsPath}` : '';

    let welcomeHeroText = translate('reportActionsView.sayHello');
    if (isConciergeChat) {
        welcomeHeroText = translate('reportActionsView.askMeAnything');
    } else if (isInvoiceRoom) {
        welcomeHeroText = translate('reportActionsView.sayHello');
    } else if (isChatRoom) {
        welcomeHeroText = translate('reportActionsView.welcomeToRoom', reportName);
    } else if (isSelfDM) {
        welcomeHeroText = translate('reportActionsView.yourSpace');
    } else if (isSystemChat) {
        welcomeHeroText = reportName;
    } else if (isPolicyExpenseChat) {
        welcomeHeroText = translate('reportActionsView.welcomeToRoom', policyName);
    }

    // If we are the only participant (e.g. solo group chat) then keep the current user personal details so the welcome message does not show up empty.
    const shouldExcludeCurrentUser = participantAccountIDs.length > 0;
    const participantAccountIDsExcludeCurrentUser = getParticipantsAccountIDsForDisplay(report, undefined, undefined, undefined, shouldExcludeCurrentUser);
    // Only the people the welcome message names are read, so writes to anyone else's profile skip this message
    const [personalDetails] = usePersonalDetailsByIDs(participantAccountIDsExcludeCurrentUser);
    const participantPersonalDetailListExcludeCurrentUser = Object.values(getPersonalDetailsForAccountIDs(participantAccountIDsExcludeCurrentUser, personalDetails));
    const welcomeMessage = SidebarUtils.getWelcomeMessage({
        report,
        policy,
        invoiceReceiverPolicy,
        participantPersonalDetailList: participantPersonalDetailListExcludeCurrentUser,
        translate,
        localeCompare,
        conciergeReportID,
        derivedReportName,
        isReportArchived,
        reportDetailsLink,
        shouldShowUsePlusButtonText,
        additionalText,
        isTrackIntentUser: !!isTrackIntentUser,
        currentUserAccountID,
        formatPhoneNumber,
        // Rooms and workspace chats render the description as HTML, and only self DMs and system chats show messageText, so the room names in it are never shown
        reportIDToName: buildRoomPlaceholderMap(getMentionedReportIDsInDescriptions(report, policy)),
        accountIDToName,
    });

    return (
        <>
            <View>
                <Text style={[styles.textHero]}>{welcomeHeroText}</Text>
            </View>
            <View style={[styles.mt3, styles.mw100]}>
                {(isChatRoom || isPolicyExpenseChat) && !!welcomeMessage.messageHtml && (
                    <View style={[styles.renderHTML, styles.cursorText]}>
                        <RenderHTML html={welcomeMessage.messageHtml} />
                    </View>
                )}
                {isSelfDM && (
                    <Text>
                        <Text>{welcomeMessage.messageText}</Text>
                        {shouldShowUsePlusButtonText && <Text>{translate('reportActionsView.usePlusButton', additionalText)}</Text>}
                    </Text>
                )}
                {isSystemChat && (
                    <Text>
                        <Text>{welcomeMessage.messageText}</Text>
                    </Text>
                )}
                {isDefault && !!welcomeMessage.messageHtml && <RenderHTML html={welcomeMessage.messageHtml} />}
            </View>
        </>
    );
}

export default ReportWelcomeText;
