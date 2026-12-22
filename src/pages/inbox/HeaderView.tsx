import ReportAvatar from '@components/Avatar/connected/ReportAvatar';
import BookCallButton from '@components/BookCallButton';
import Button from '@components/Button';
import CaretWrapper from '@components/CaretWrapper';
import ChronosTimerHeaderButton from '@components/ChronosTimerHeaderButton';
import DisplayNames from '@components/DisplayNames';
import HeaderLoadingBar from '@components/HeaderLoadingBar';
import Icon from '@components/Icon';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import OnboardingHelpDropdownButton from '@components/OnboardingHelpDropdownButton';
import ParentNavigationSubtitle from '@components/ParentNavigationSubtitle';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import ReportHeaderSkeletonView from '@components/ReportHeaderSkeletonView';
import SearchButton from '@components/Search/SearchRouter/SearchButton';
import SidePanelButton from '@components/SidePanel/SidePanelButton';
import SidePanelExpandButton from '@components/SidePanel/SidePanelExpandButton';
import TalkToHumanButton from '@components/TalkToHumanButton';
import TaskHeaderActionButton from '@components/TaskHeaderActionButton';
import Text from '@components/Text';
import Tooltip from '@components/Tooltip';

import {useMentionedAccountIDToNameMap} from '@hooks/useAccountIDToNameMap';
import useContentHeaderHeight from '@hooks/useContentHeaderHeight';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useHasOwnedPaidPolicy from '@hooks/useHasOwnedPaidPolicy';
import useHasTeam2025Pricing from '@hooks/useHasTeam2025Pricing';
import useHeaderAvatarSize from '@hooks/useHeaderAvatarSize';
import useInitialFocusRef from '@hooks/useInitialFocusRef';
import useIsInConciergePage from '@hooks/useIsInConciergePage';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useIsMobileWebLandscape from '@hooks/useIsMobileWebLandscape';
import useIsPaidPolicyAdmin from '@hooks/useIsPaidPolicyAdmin';
import useIsPastDate from '@hooks/useIsPastDate';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useParentReportAction from '@hooks/useParentReportAction';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import usePolicy from '@hooks/usePolicy';
import {useReportNames} from '@hooks/useReportAttributes';
import {useReportIDToNameMapForReportIDs} from '@hooks/useReportIDToNameMap';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useResponsiveLayoutOnWideRHP from '@hooks/useResponsiveLayoutOnWideRHP';
import useSidePanelActions from '@hooks/useSidePanelActions';
import useStackedHeaderRowPadding from '@hooks/useStackedHeaderRowPadding';
import useSubscriptionPlan from '@hooks/useSubscriptionPlan';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useTopInsetHeaderStyle from '@hooks/useTopInsetHeaderStyle';
import useVerticalBarBackButton from '@hooks/useVerticalBarBackButton';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import getReportRouteForCurrentContext from '@libs/Navigation/helpers/getReportRouteForCurrentContext';
import Navigation from '@libs/Navigation/Navigation';
import Parser from '@libs/Parser';
import {getPersonalDetailsForAccountIDs, getPersonalDetailsListByIDs} from '@libs/PersonalDetailsUtils';
import {getHumanAgentAccountIDFromReportAction, getHumanAgentFirstName, isTransactionThread} from '@libs/ReportActionsUtils';
import {getReportNameFromNames} from '@libs/ReportAttributesUtils';
import {getReportName} from '@libs/ReportNameUtils';
import {
    canJoinChat,
    canUserPerformWriteAction,
    chatIncludesChronos,
    getChatRoomSubtitle,
    getDisplayNamesWithTooltips,
    getInvoiceReceiverPolicyID,
    getParentNavigationSubtitle,
    getParticipantsAccountIDsForDisplay,
    getMentionedReportIDsInDescriptions,
    getPolicyDescriptionText,
    getPolicyName,
    getReportDescription,
    getReportStatusColorStyle,
    getReportStatusTooltipTranslation,
    getReportStatusTranslation,
    hasReportNameError,
    isAdminRoom,
    isChatRoom as isChatRoomReportUtils,
    isChatThread as isChatThreadReportUtils,
    isChatUsedForOnboarding as isChatUsedForOnboardingReportUtils,
    isConciergeChatReport,
    isCurrentUserSubmitter,
    isDeprecatedGroupDM,
    isGroupChat as isGroupChatReportUtils,
    isInvoiceReport,
    isInvoiceRoom,
    isOneOnOneChat,
    isOneTransactionThread,
    isOpenTaskReport,
    isTripRoom,
    isPolicyExpenseChat as isPolicyExpenseChatReportUtils,
    isSelfDM as isSelfDMReportUtils,
    isSupportTicket,
    isTaskReport as isTaskReportReportUtils,
    navigateToDetailsPage,
    shouldDisableDetailPage as shouldDisableDetailPageReportUtils,
    shouldReportShowSubscript,
} from '@libs/ReportUtils';
import StringUtils from '@libs/StringUtils';
import {shouldShowDiscountBanner} from '@libs/SubscriptionUtils';

import EarlyDiscountBanner from '@pages/settings/Subscription/CardSection/BillingBanner/EarlyDiscountBanner';
import FreeTrial from '@pages/settings/Subscription/FreeTrial';

import {joinRoom} from '@userActions/Report';
import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {useRoute} from '@react-navigation/native';
import {accountGuideDetailsSelector} from '@selectors/Account';
import {accountIDSelector, isPersonalDetailOptimistic} from '@selectors/PersonalDetails';
import {getStableReportSelector, isConciergeDescendantSelector} from '@selectors/Report';
import {pendingChatMembersSelector} from '@selectors/ReportMetaData';
import {latestCalendlyCallSelector} from '@selectors/ReportNameValuePairs';
import {authTokenTypeSelector} from '@selectors/Session';
import React from 'react';
import {Keyboard, View} from 'react-native';

import {useConciergeChatHistoryActions} from './ConciergeChatHistoryContext';
import ConciergeNewChatIconButton from './ConciergeNewChatIconButton';
import ConciergePageHistoryButton from './ConciergePageHistoryButton';
import TripRoomApproveAllButton from './TripRoomApproveAllButton';
import TripRoomDeadline from './TripRoomDeadline';

type HeaderViewProps = {
    /** Toggles the navigationMenu open and closed */
    onNavigationMenuButtonClicked: () => void;

    reportID: string | undefined;
};

function HeaderView({onNavigationMenuButtonClicked, reportID}: HeaderViewProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {selector: getStableReportSelector});
    const parentReportAction = useParentReportAction(report, {shouldIgnoreThreadReplies: true});

    const icons = useMemoizedLazyExpensifyIcons(['BackArrow', 'Close', 'DotIndicator', 'Plus']);
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, shouldUseNarrowLayout, isInLandscapeMode} = useResponsiveLayout();
    const {isWideRHPDisplayedOnWideLayout} = useResponsiveLayoutOnWideRHP();
    // The join button row starts from pb2, not the pb3 of useStackedHeaderRowPadding, so it picks its own compact padding.
    const shouldUseCompactJoinRow = useIsMobileWebLandscape();
    const isInSidePanel = useIsInSidePanel();
    const {openSidePanel} = useSidePanelActions();
    const route = useRoute();
    const openParentReportInCurrentTab = route.name === SCREENS.RIGHT_MODAL.SEARCH_REPORT;
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.parentReportID) ?? getNonEmptyStringOnyxID(report?.reportID)}`, {
        selector: getStableReportSelector,
    });
    const [grandParentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(parentReport?.parentReportID)}`);
    const grandParentReportAction = useParentReportAction(parentReport, {shouldIgnoreThreadReplies: true});
    const [grandParentReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(parentReport?.parentReportID)}`);
    const policy = usePolicy(report?.policyID);
    const isPaidPolicyAdmin = useIsPaidPolicyAdmin();
    const [userBillingFundID] = useOnyx(ONYXKEYS.NVP_BILLING_FUND_ID);
    const [firstDayFreeTrial] = useOnyx(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL);
    const [lastDayFreeTrial] = useOnyx(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL);
    const [accountGuideDetails] = useOnyx(ONYXKEYS.ACCOUNT, {selector: accountGuideDetailsSelector});
    const [bookCallDetails] = useOnyx(ONYXKEYS.ACCOUNT, {
        selector: (account) => ({
            accountManagerAccountID: account?.accountManagerAccountID,
            accountManagerCalendarLink: account?.accountManagerCalendarLink,
            partnerManagerAccountID: account?.partnerManagerAccountID,
            partnerManagerCalendarLink: account?.partnerManagerCalendarLink,
        }),
    });
    const [latestScheduledCall] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report?.reportID}`, {selector: latestCalendlyCallSelector});
    const isScheduledCallPast = useIsPastDate(latestScheduledCall?.eventTime);
    const [reportMetadata] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${report?.reportID}`, {selector: pendingChatMembersSelector});
    const isReportArchived = useReportIsArchived(report?.reportID);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);

    const {translate, localeCompare, formatPhoneNumber} = useLocalize();
    const theme = useTheme();
    const styles = useThemeStyles();
    const stackedRowBottomPadding = useStackedHeaderRowPadding();
    const avatarSize = useHeaderAvatarSize();
    const {contentHeaderHeightStyle} = useContentHeaderHeight();
    // The first row is the one beside the status ring. The rows stacked under it and the loading bar stay below the ring.
    const titleRowStyle = [styles.appContentHeader, contentHeaderHeightStyle, styles.pr3];
    const topInsetHeaderStyle = useTopInsetHeaderStyle(titleRowStyle);
    const setBackButtonRef = useInitialFocusRef({shouldClaimOnlyForScreenReader: true});
    const isSelfDM = isSelfDMReportUtils(report);
    const isGroupChat = isGroupChatReportUtils(report) || isDeprecatedGroupDM(report, isReportArchived);
    const isConciergeChat = isConciergeChatReport(report, conciergeReportID);
    const {collapseHistory: collapseConciergeHistory} = useConciergeChatHistoryActions();
    const [isConciergeThread = false] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {
        selector: isConciergeDescendantSelector(report?.parentReportID ? report.reportID : undefined, conciergeReportID),
    });
    const isInConciergePage = useIsInConciergePage();

    // The Concierge page starts new conversations from the New button of its list
    const shouldShowNewConciergeChatButton = !isInConciergePage && isConciergeThread;
    const isInNarrowConciergePage = isInConciergePage && shouldUseNarrowLayout;
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [onboarding] = useOnyx(ONYXKEYS.NVP_ONBOARDING);
    const allParticipants = getParticipantsAccountIDsForDisplay(report, reportMetadata, false, true);
    const shouldAddEllipsis = allParticipants?.length > CONST.DISPLAY_PARTICIPANTS_LIMIT;
    const participants = allParticipants.slice(0, CONST.DISPLAY_PARTICIPANTS_LIMIT);
    const isMultipleParticipant = participants.length > 1;
    const firstParticipantAccountID = participants.at(0) ?? CONST.DEFAULT_NUMBER_ID;
    const humanAgentAccountID = getHumanAgentAccountIDFromReportAction(parentReportAction);
    // The header shows only its participants and the human agent, so it doesn't re-render when anyone else's details change.
    // The list stays undefined until it loads, so the participants aren't shown with empty details in the meantime.
    const [personalDetails] = useAllPersonalDetails((personalDetailsList) => personalDetailsList && getPersonalDetailsListByIDs([...participants, humanAgentAccountID], personalDetailsList));

    const participantPersonalDetails = getPersonalDetailsForAccountIDs(participants, personalDetails);
    const displayNamesWithTooltips = getDisplayNamesWithTooltips(participantPersonalDetails, isMultipleParticipant, localeCompare, formatPhoneNumber, translate, undefined, isSelfDM);

    const isChatThread = isChatThreadReportUtils(report);
    const shouldShowChronosTimerButton = !isChatThread && chatIncludesChronos(report);
    const isChatRoom = isChatRoomReportUtils(report);
    const isPolicyExpenseChat = isPolicyExpenseChatReportUtils(report);
    const isTaskReport = isTaskReportReportUtils(report);
    const isSupportTicketReport = isSupportTicket(report);
    // Transaction threads under an invoice use the invoice report header. Other threads use their parent action message.
    const isParentInvoiceAndIsTransactionThread = isChatThread && !!parentReport && isInvoiceReport(parentReport) && isTransactionThread(parentReportAction);
    const reportHeaderData = (!isTaskReport && !isSupportTicketReport && !isChatThread && report?.parentReportID) || isParentInvoiceAndIsTransactionThread ? parentReport : report;
    const isParentOneTransactionThread = isOneTransactionThread(parentReport, grandParentReport, grandParentReportAction, undefined, grandParentReportActions);
    const parentNavigationReport = isParentOneTransactionThread ? parentReport : reportHeaderData;
    const [invoiceReceiverPolicyID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(parentNavigationReport?.parentReportID)}`, {
        selector: getInvoiceReceiverPolicyID,
    });
    const invoiceReceiverPolicy = usePolicy(invoiceReceiverPolicyID);
    const derivedNames = useReportNames([parentNavigationReport?.parentReportID, reportHeaderData?.reportID]);
    const derivedParentReportName = getReportNameFromNames(derivedNames, parentNavigationReport?.parentReportID);
    const derivedReportHeaderName = getReportNameFromNames(derivedNames, reportHeaderData?.reportID);
    const isReportHeaderDataArchived = useReportIsArchived(reportHeaderData?.reportID);
    const reportHeaderDataPolicy = usePolicy(reportHeaderData?.policyID);
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const hasOwnedPaidPolicy = useHasOwnedPaidPolicy();
    // Use sorted display names for the title for group chats on native small screen widths
    const title = getReportName(reportHeaderData, derivedReportHeaderName);
    const chatRoomSubtitle = getChatRoomSubtitle(reportHeaderData, reportHeaderDataPolicy, conciergeReportID, translate, undefined, isReportHeaderDataArchived);
    const subtitle = isConciergeChat ? translate('common.concierge.subtitle') : chatRoomSubtitle;
    // This is used to get the status badge for invoice report subtitle.
    const statusTextForInvoiceReport = isParentInvoiceAndIsTransactionThread
        ? getReportStatusTranslation({stateNum: reportHeaderData?.stateNum, statusNum: reportHeaderData?.statusNum, translate})
        : undefined;
    const statusColorForInvoiceReport = isParentInvoiceAndIsTransactionThread ? getReportStatusColorStyle(theme, reportHeaderData?.stateNum, reportHeaderData?.statusNum) : {};
    const statusTooltipForInvoiceReport = isParentInvoiceAndIsTransactionThread
        ? getReportStatusTooltipTranslation({stateNum: reportHeaderData?.stateNum, statusNum: reportHeaderData?.statusNum, translate})
        : undefined;
    const isParentReportHeaderDataArchived = useReportIsArchived(reportHeaderData?.parentReportID);
    const parentNavigationSubtitleData = getParentNavigationSubtitle({
        report: parentNavigationReport,
        policy,
        invoiceReceiverPolicy,
        translate,
        formatPhoneNumber,
        parentReportName: derivedParentReportName,
        isParentReportArchived: isParentReportHeaderDataArchived,
        currentUserAccountID,
    });
    const humanAgentName = getHumanAgentFirstName(parentReportAction, personalDetails);
    const reportDescriptionHTML = getReportDescription(report);
    const accountIDToName = useMentionedAccountIDToNameMap(reportDescriptionHTML);
    const descriptionReportIDToName = useReportIDToNameMapForReportIDs(getMentionedReportIDsInDescriptions(report, policy));
    // A thread title is parsed from its parent message, so it can hold mention-user tags too.
    const titleAccountIDToName = useMentionedAccountIDToNameMap(title);
    const reportDescription = StringUtils.lineBreaksToSpaces(Parser.htmlToText(reportDescriptionHTML, {accountIDToName, reportIDToName: descriptionReportIDToName}));
    const policyName = getPolicyName({report, returnEmptyIfNotFound: true});
    // Only policy expense chats show the workspace description, and only for them does descriptionReportIDToName hold its room mentions
    const policyDescription = isPolicyExpenseChat ? StringUtils.lineBreaksToSpaces(getPolicyDescriptionText(policy, descriptionReportIDToName)) : '';
    const isPersonalExpenseChat = isPolicyExpenseChat && isCurrentUserSubmitter(report);
    const hasTeam2025Pricing = useHasTeam2025Pricing();
    // This is used to ensure that we display the text exactly as the user entered it when displaying thread header text, instead of parsing their text to HTML.
    const shouldParseFullTitle = parentReportAction?.actionName !== CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT && !isGroupChat;
    const subscriptionPlan = useSubscriptionPlan();

    const shouldShowSubtitle = () => {
        if (!subtitle) {
            return false;
        }
        if (isInvoiceRoom(reportHeaderData)) {
            return true;
        }
        if (isChatRoom) {
            return !reportDescription;
        }
        if (isPolicyExpenseChat) {
            return !policyDescription;
        }
        return true;
    };

    const shouldShowGuideBooking =
        !!accountGuideDetails &&
        accountGuideDetails?.email !== CONST.EMAIL.CONCIERGE &&
        !!accountGuideDetails?.calendarLink &&
        isAdminRoom(report) &&
        !!canUserPerformWriteAction(report, isReportArchived) &&
        !isChatThread &&
        introSelected?.companySize !== CONST.ONBOARDING_COMPANY_SIZE.MICRO_SMALL;

    const accountManagerAccountID = bookCallDetails?.accountManagerAccountID;
    const partnerManagerAccountID = bookCallDetails?.partnerManagerAccountID;
    const guideAccountID = usePersonalDetailByLogin(accountGuideDetails?.email, accountIDSelector);

    // The guide book-call button is only shown before an account manager has been assigned, mirroring the #admins onboarding flow's guide-then-AM handoff
    const isGuideEligibleForBooking =
        !accountManagerAccountID &&
        !!accountGuideDetails?.calendarLink &&
        accountGuideDetails?.email !== CONST.EMAIL.CONCIERGE &&
        introSelected?.companySize !== CONST.ONBOARDING_COMPANY_SIZE.MICRO_SMALL;

    const shouldShowBookCallInDM = (supportAccountID: number | undefined, calendarLink: string | undefined) =>
        !!supportAccountID &&
        !!calendarLink &&
        isOneOnOneChat(report) &&
        !!report?.participants?.[supportAccountID] &&
        !!canUserPerformWriteAction(report, isReportArchived) &&
        !isChatThread;

    const shouldShowAccountManagerBookCall = shouldShowBookCallInDM(accountManagerAccountID, bookCallDetails?.accountManagerCalendarLink);
    const shouldShowPartnerManagerBookCall = shouldShowBookCallInDM(partnerManagerAccountID, bookCallDetails?.partnerManagerCalendarLink);
    const shouldShowGuideBookCall = shouldShowBookCallInDM(isGuideEligibleForBooking ? guideAccountID : undefined, accountGuideDetails?.calendarLink);
    const shouldShowSupportTicketBookCall = isSupportTicketReport && !!report?.supportTicketCalendarLink && isPaidPolicyAdmin;

    const shouldShowBookCall = shouldShowAccountManagerBookCall || shouldShowPartnerManagerBookCall || shouldShowGuideBookCall || shouldShowSupportTicketBookCall;

    // Each Concierge conversation is its own thread on the Concierge page, so its threads offer a human too. A support ticket already has one.
    const shouldShowTalkToHuman = isConciergeChat || (isInConciergePage && isConciergeThread && !isSupportTicketReport);
    const shouldShowCallAction = shouldShowTalkToHuman || shouldShowBookCall;

    // Render the button full width below the header whenever the available space is narrow, which includes the side panel (e.g. Concierge third-panel)
    const shouldStackCallAction = shouldUseNarrowLayout || isInSidePanel;

    // A single 1:1 chat can only match one of these roles, so precedence (account manager, then partner manager, then guide) resolves any overlap
    let bookCallCalendarLink: string | undefined;
    let bookCallAvatarAccountID: number | undefined;
    if (shouldShowSupportTicketBookCall) {
        bookCallCalendarLink = report?.supportTicketCalendarLink;
        bookCallAvatarAccountID = report?.managerID;
    } else if (shouldShowAccountManagerBookCall) {
        bookCallCalendarLink = bookCallDetails?.accountManagerCalendarLink;
    } else if (shouldShowPartnerManagerBookCall) {
        bookCallCalendarLink = bookCallDetails?.partnerManagerCalendarLink;
    } else if (shouldShowGuideBookCall) {
        bookCallCalendarLink = accountGuideDetails?.calendarLink;
    }

    const callActionButton = shouldShowTalkToHuman ? (
        <TalkToHumanButton />
    ) : (
        <BookCallButton
            calendarLink={bookCallCalendarLink ?? ''}
            avatarAccountID={bookCallAvatarAccountID}
        />
    );

    const join = callIfAuthenticated(() => joinRoom(report, currentUserAccountID), session);

    const canJoin = canJoinChat(report, parentReportAction, policy, parentReport, isReportArchived);

    const joinButton = (
        <Button
            sentryLabel={CONST.SENTRY_LABEL.HEADER_VIEW.JOIN_BUTTON}
            variant={CONST.BUTTON_VARIANT.SUCCESS}
            onPress={join}
        >
            <Button.Text>{translate('common.join')}</Button.Text>
        </Button>
    );

    const startNewConciergeChat = () => {
        collapseConciergeHistory();
        if (isInSidePanel) {
            openSidePanel({forceConcierge: true});
            return;
        }
        Navigation.navigate(getReportRouteForCurrentContext({reportID: conciergeReportID}));
    };

    const newConciergeChatButtonBase = (
        <Button
            sentryLabel={CONST.SENTRY_LABEL.HEADER_VIEW.NEW_CONCIERGE_CHAT_BUTTON}
            variant={CONST.BUTTON_VARIANT.SUCCESS}
            onPress={startNewConciergeChat}
            accessibilityLabel={translate('common.concierge.newChat')}
        >
            <Button.Icon src={icons.Plus} />
            {!isInSidePanel && <Button.Text>{translate('common.concierge.newChat')}</Button.Text>}
        </Button>
    );
    const newConciergeChatButton = isInSidePanel ? (
        <Tooltip text={translate('common.concierge.newChat')}>
            <View>{newConciergeChatButtonBase}</View>
        </Tooltip>
    ) : (
        newConciergeChatButtonBase
    );

    const renderAdditionalText = () => {
        if (shouldShowSubtitle() || isPersonalExpenseChat || !policyName || !isEmptyObject(parentNavigationSubtitleData) || isSelfDM) {
            return null;
        }
        return (
            <>
                <Text style={[styles.sidebarLinkText, styles.textLabelSupporting]}> {translate('threads.in')} </Text>
                <Text style={[styles.sidebarLinkText, styles.textLabelSupporting, styles.textStrong]}>{policyName}</Text>
            </>
        );
    };

    // shouldShowDiscountBanner is pure, so every input it depends on is passed in.
    const shouldShowDiscount =
        shouldShowDiscountBanner(hasOwnedPaidPolicy, hasTeam2025Pricing, subscriptionPlan, firstDayFreeTrial, lastDayFreeTrial, userBillingFundID) && !isReportArchived;

    const shouldShowSubscript = shouldReportShowSubscript(report, isReportArchived);
    const brickRoadIndicator = hasReportNameError(report) ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : '';
    const isParticipantOptimistic = isPersonalDetailOptimistic(personalDetails?.[firstParticipantAccountID]);
    const shouldDisableDetailPage = shouldDisableDetailPageReportUtils(report, isParticipantOptimistic);
    const openReportDetails = () => navigateToDetailsPage(report, isInSidePanel);
    const shouldUseGroupTitle = isGroupChat && (!!report?.reportName || !isMultipleParticipant);
    const isLoading = !report?.reportID || !title;
    const isParentReportLoading = !!report?.parentReportID && !parentReport;

    const isReportInRHP = route.name === SCREENS.RIGHT_MODAL.SEARCH_REPORT;
    // AGENT_REPORT is only ever opened as an RHP (see AddAgentPage) and should mirror the Concierge
    // side-panel chrome: no search button, no help dropdown/banners, close instead of back.
    const isAgentReportInRHP = route.name === SCREENS.RIGHT_MODAL.AGENT_REPORT;
    const shouldMirrorSidePanelHeader = isInSidePanel || isAgentReportInRHP;
    const shouldDisplaySearchRouter = !shouldMirrorSidePanelHeader && (!isReportInRHP || isSmallScreenWidth);
    const [onboardingPurposeSelected] = useOnyx(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED);
    const isChatUsedForOnboarding = isChatUsedForOnboardingReportUtils(report, onboarding, conciergeReportID, onboardingPurposeSelected);
    const shouldShowRegisterForWebinar =
        (introSelected?.companySize === CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO || introSelected?.companySize === CONST.ONBOARDING_COMPANY_SIZE.MICRO_SMALL) &&
        (isChatUsedForOnboarding || (isAdminRoom(report) && !isChatThread)) &&
        !shouldMirrorSidePanelHeader;
    const shouldShowOnBoardingHelpDropdownButton = (shouldShowRegisterForWebinar || shouldShowGuideBooking) && !isReportArchived && !shouldMirrorSidePanelHeader;
    const shouldShowEarlyDiscountBanner = shouldShowDiscount && isChatUsedForOnboarding && !shouldMirrorSidePanelHeader;
    // On narrow layouts, the discount banner renders the help button, so grouping it here would show it twice.
    const shouldGroupConciergeActions = shouldShowTalkToHuman && shouldStackCallAction && shouldShowOnBoardingHelpDropdownButton && !shouldShowEarlyDiscountBanner;
    const hasActiveScheduledCall = !!latestScheduledCall && !isScheduledCallPast && latestScheduledCall.status !== CONST.SCHEDULE_CALL_STATUS.CANCELLED;
    // Not gated on !shouldUseNarrowLayout like the side-panel case: isInNarrowPaneModal makes
    // shouldUseNarrowLayout true for any RHP regardless of actual screen width.
    const shouldShowCloseButton = (!!isInSidePanel && !shouldUseNarrowLayout) || isAgentReportInRHP;
    const shouldShowBackButton = (shouldUseNarrowLayout || !!isInSidePanel) && !shouldShowCloseButton;
    // The vertical bar of a foldable iPhone has the back button instead.
    const isBackButtonInVerticalBar = useVerticalBarBackButton(onNavigationMenuButtonClicked, shouldShowBackButton);
    const shouldShowHeaderBackButton = shouldShowBackButton && !isBackButtonInVerticalBar;

    const onboardingHelpDropdownButton = (
        <OnboardingHelpDropdownButton
            reportID={report?.reportID}
            shouldUseNarrowLayout={shouldUseNarrowLayout}
            shouldShowRegisterForWebinar={shouldShowRegisterForWebinar}
            shouldShowGuideBooking={shouldShowGuideBooking}
            hasActiveScheduledCall={hasActiveScheduledCall}
        />
    );

    const multipleAvatars = (
        <ReportAvatar
            reportID={report?.reportID}
            size={avatarSize}
            singleAvatarContainerStyle={[styles.actionAvatar, styles.mr3]}
        />
    );

    return (
        <>
            <View
                style={styles.borderBottom}
                dataSet={{dragArea: true}}
                onTouchStart={isInLandscapeMode ? () => Keyboard.dismiss() : undefined}
            >
                <View style={[titleRowStyle, topInsetHeaderStyle]}>
                    {isLoading ? (
                        <ReportHeaderSkeletonView onBackButtonPress={onNavigationMenuButtonClicked} />
                    ) : (
                        <View style={[styles.appContentHeaderTitle, (!shouldUseNarrowLayout || isAgentReportInRHP || isBackButtonInVerticalBar) && !isLoading && styles.pl5]}>
                            {shouldShowHeaderBackButton && (
                                <PressableWithoutFeedback
                                    ref={setBackButtonRef}
                                    onPress={onNavigationMenuButtonClicked}
                                    style={[styles.LHNToggle, contentHeaderHeightStyle, shouldUseNarrowLayout && styles.pl5]}
                                    accessibilityHint={translate('accessibilityHints.navigateToChatsList')}
                                    accessibilityLabel={translate('common.back')}
                                    role={CONST.ROLE.BUTTON}
                                    sentryLabel={CONST.SENTRY_LABEL.HEADER_VIEW.BACK_BUTTON}
                                >
                                    <Tooltip
                                        text={translate('common.back')}
                                        shiftVertical={4}
                                    >
                                        <View>
                                            <Icon
                                                src={icons.BackArrow}
                                                fill={theme.icon}
                                            />
                                        </View>
                                    </Tooltip>
                                </PressableWithoutFeedback>
                            )}
                            <View style={[styles.flex1, styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween]}>
                                <View style={[styles.flexRow, styles.alignItemsCenter, styles.flex1]}>
                                    <PressableWithoutFeedback
                                        onPress={openReportDetails}
                                        disabled={shouldDisableDetailPage}
                                        // Hidden from screen readers because the title button below already opens the details page.
                                        accessible={false}
                                        aria-hidden
                                        accessibilityElementsHidden
                                        importantForAccessibility="no-hide-descendants"
                                        sentryLabel={CONST.SENTRY_LABEL.HEADER_VIEW.DETAILS_BUTTON}
                                    >
                                        {shouldShowSubscript ? multipleAvatars : <OfflineWithFeedback pendingAction={report?.pendingFields?.avatar}>{multipleAvatars}</OfflineWithFeedback>}
                                    </PressableWithoutFeedback>
                                    <View
                                        fsClass={CONST.FULLSTORY.CLASS.UNMASK}
                                        style={[styles.flex1, styles.flexColumn]}
                                    >
                                        <PressableWithoutFeedback
                                            onPress={openReportDetails}
                                            style={[styles.flexRow, styles.alignItemsCenter]}
                                            disabled={shouldDisableDetailPage}
                                            accessibilityLabel={title}
                                            role={CONST.ROLE.BUTTON}
                                            sentryLabel={CONST.SENTRY_LABEL.HEADER_VIEW.DETAILS_BUTTON}
                                        >
                                            <CaretWrapper style={styles.flex1}>
                                                <DisplayNames
                                                    fullTitle={title}
                                                    displayNamesWithTooltips={displayNamesWithTooltips}
                                                    shouldParseFullTitle={shouldParseFullTitle && !isGroupChat}
                                                    accountIDToName={titleAccountIDToName}
                                                    tooltipEnabled
                                                    numberOfLines={1}
                                                    textStyles={[styles.headerText, styles.pre]}
                                                    shouldUseFullTitle={
                                                        isChatRoom || isPolicyExpenseChat || isChatThread || isTaskReport || isSupportTicketReport || shouldUseGroupTitle || isReportArchived
                                                    }
                                                    renderAdditionalText={renderAdditionalText}
                                                    shouldAddEllipsis={shouldAddEllipsis}
                                                />
                                            </CaretWrapper>
                                        </PressableWithoutFeedback>
                                        {/* Keeps the subtitle tappable to open details, while the "From {user}" link stays its own accessible element. */}
                                        <PressableWithoutFeedback
                                            onPress={openReportDetails}
                                            disabled={shouldDisableDetailPage}
                                            accessible={false}
                                            sentryLabel={CONST.SENTRY_LABEL.HEADER_VIEW.DETAILS_BUTTON}
                                        >
                                            {!isEmptyObject(parentNavigationSubtitleData) && (
                                                <ParentNavigationSubtitle
                                                    statusText={statusTextForInvoiceReport}
                                                    statusTooltipText={statusTooltipForInvoiceReport}
                                                    statusTextColor={statusColorForInvoiceReport?.textColor}
                                                    statusTextBackgroundColor={statusColorForInvoiceReport?.backgroundColor}
                                                    parentNavigationSubtitleData={parentNavigationSubtitleData}
                                                    reportID={parentNavigationReport?.reportID}
                                                    parentReportID={parentNavigationReport?.parentReportID}
                                                    parentReportActionID={isParentOneTransactionThread ? undefined : parentNavigationReport?.parentReportActionID}
                                                    pressableStyles={[styles.alignSelfStart, styles.mw100]}
                                                    openParentReportInCurrentTab={openParentReportInCurrentTab}
                                                    humanAgentAccountID={humanAgentAccountID}
                                                    humanAgentName={humanAgentName}
                                                />
                                            )}
                                            {shouldShowSubtitle() && (
                                                <Text
                                                    style={[styles.sidebarLinkText, styles.optionAlternateText, styles.textLabelSupporting]}
                                                    numberOfLines={1}
                                                >
                                                    {subtitle}
                                                </Text>
                                            )}
                                            {isChatRoom && !isInvoiceRoom(reportHeaderData) && !!reportDescription && isEmptyObject(parentNavigationSubtitleData) && (
                                                <View style={[styles.alignSelfStart, styles.mw100]}>
                                                    <Text
                                                        style={[styles.sidebarLinkText, styles.optionAlternateText, styles.textLabelSupporting]}
                                                        numberOfLines={1}
                                                    >
                                                        {reportDescription}
                                                    </Text>
                                                </View>
                                            )}
                                            {isPolicyExpenseChat && !!policyDescription && isEmptyObject(parentNavigationSubtitleData) && (
                                                <View style={[styles.alignSelfStart, styles.mw100]}>
                                                    <Text
                                                        style={[styles.sidebarLinkText, styles.optionAlternateText, styles.textLabelSupporting]}
                                                        numberOfLines={1}
                                                    >
                                                        {policyDescription}
                                                    </Text>
                                                </View>
                                            )}
                                        </PressableWithoutFeedback>
                                    </View>
                                    {brickRoadIndicator === CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR && (
                                        <View style={[styles.alignItemsCenter, styles.justifyContentCenter]}>
                                            <Icon
                                                src={icons.DotIndicator}
                                                fill={theme.danger}
                                            />
                                        </View>
                                    )}
                                </View>
                                <View style={[styles.reportOptions, styles.flexRow, styles.alignItemsCenter, styles.gap2]}>
                                    {shouldShowNewConciergeChatButton && (isInSidePanel || !shouldUseNarrowLayout) && newConciergeChatButton}
                                    {shouldShowCallAction && !shouldStackCallAction && callActionButton}
                                    {shouldShowOnBoardingHelpDropdownButton && !shouldUseNarrowLayout && onboardingHelpDropdownButton}
                                    {!shouldUseNarrowLayout && !isConciergeChat && !shouldShowDiscount && isChatUsedForOnboarding && (
                                        <FreeTrial
                                            pressable
                                            success={!hasActiveScheduledCall}
                                        />
                                    )}
                                    {!shouldUseNarrowLayout && shouldShowChronosTimerButton && <ChronosTimerHeaderButton report={report} />}
                                    {!shouldUseNarrowLayout && isOpenTaskReport(report, parentReportAction) && <TaskHeaderActionButton reportID={report.reportID} />}
                                    {!shouldUseNarrowLayout && !!report && isTripRoom(report) && <TripRoomApproveAllButton reportID={report.reportID} />}
                                    {!isParentReportLoading && canJoin && !shouldUseNarrowLayout && joinButton}
                                </View>
                                {isInNarrowConciergePage && !isConciergeChat && <ConciergeNewChatIconButton />}
                                {isInNarrowConciergePage && <ConciergePageHistoryButton />}
                                <SidePanelExpandButton reportID={reportID} />
                                {shouldShowCloseButton && (
                                    <Tooltip text={translate('common.close')}>
                                        <PressableWithoutFeedback
                                            onPress={onNavigationMenuButtonClicked}
                                            style={[styles.touchableButtonImage]}
                                            role={CONST.ROLE.BUTTON}
                                            accessibilityLabel={translate('common.close')}
                                            sentryLabel={CONST.SENTRY_LABEL.HEADER_VIEW.BACK_BUTTON}
                                        >
                                            <Icon
                                                src={icons.Close}
                                                fill={theme.icon}
                                            />
                                        </PressableWithoutFeedback>
                                    </Tooltip>
                                )}
                                {shouldDisplaySearchRouter && !isInNarrowConciergePage && <SearchButton style={styles.ml2} />}
                                {!shouldMirrorSidePanelHeader && !isConciergeChat && !isInConciergePage && <SidePanelButton />}
                            </View>
                        </View>
                    )}
                </View>
                {!isParentReportLoading && !isLoading && canJoin && shouldUseNarrowLayout && (
                    <View style={[styles.ph5, shouldUseCompactJoinRow ? styles.pb1 : styles.pb2]}>{joinButton}</View>
                )}
                {!isLoading && !isInSidePanel && shouldShowNewConciergeChatButton && shouldUseNarrowLayout && (
                    <View style={[styles.ph5, stackedRowBottomPadding]}>{newConciergeChatButton}</View>
                )}
                {shouldGroupConciergeActions && (
                    <View style={[styles.flexRow, styles.flexWrap, styles.gap2, styles.ph5, stackedRowBottomPadding]}>
                        <View style={[styles.flex1, styles.minWidthAuto, styles.mw100]}>{callActionButton}</View>
                        <View style={[styles.flex1, styles.minWidthAuto, styles.mw100]}>{onboardingHelpDropdownButton}</View>
                    </View>
                )}
                {shouldShowCallAction && shouldStackCallAction && !shouldGroupConciergeActions && <View style={[styles.ph5, stackedRowBottomPadding]}>{callActionButton}</View>}
                <View style={shouldShowOnBoardingHelpDropdownButton && [styles.flexRow, styles.alignItemsCenter, styles.gap1, styles.ph5]}>
                    {!shouldShowEarlyDiscountBanner && shouldShowOnBoardingHelpDropdownButton && shouldUseNarrowLayout && !shouldGroupConciergeActions && (
                        <View style={[styles.flex1, stackedRowBottomPadding]}>{onboardingHelpDropdownButton}</View>
                    )}
                    {!isLoading && !isConciergeChat && !shouldShowDiscount && isChatUsedForOnboarding && shouldUseNarrowLayout && (
                        <FreeTrial
                            pressable
                            addSpacing
                            success={!hasActiveScheduledCall}
                            inARow={shouldShowOnBoardingHelpDropdownButton}
                        />
                    )}
                </View>
                {!!report && shouldUseNarrowLayout && shouldShowChronosTimerButton && (
                    <View style={[styles.appBG, styles.pl0]}>
                        <View style={[styles.ph5, stackedRowBottomPadding]}>
                            <ChronosTimerHeaderButton report={report} />
                        </View>
                    </View>
                )}
                {!!report && shouldUseNarrowLayout && isOpenTaskReport(report, parentReportAction) && (
                    <View style={[styles.appBG, styles.pl0]}>
                        <View style={[styles.ph5, stackedRowBottomPadding]}>
                            <TaskHeaderActionButton reportID={report.reportID} />
                        </View>
                    </View>
                )}
                {!!report && isTripRoom(report) && (
                    // The wide RHP has room for Approve all beside the deadline, narrow layouts stack it under the deadline
                    // The padding sits on the children, so a trip room with neither leaves no gap under the header
                    <View style={isWideRHPDisplayedOnWideLayout && [styles.flexRow, styles.alignItemsCenter, styles.pr5]}>
                        <TripRoomDeadline
                            reportID={report.reportID}
                            style={isWideRHPDisplayedOnWideLayout ? [styles.flex1, stackedRowBottomPadding] : styles.pb3}
                        />
                        {shouldUseNarrowLayout && (
                            <TripRoomApproveAllButton
                                reportID={report.reportID}
                                style={[!isWideRHPDisplayedOnWideLayout && styles.ph5, stackedRowBottomPadding]}
                            />
                        )}
                    </View>
                )}
                <HeaderLoadingBar />
            </View>
            {shouldShowEarlyDiscountBanner && (
                <EarlyDiscountBanner
                    onboardingHelpDropdownButton={shouldUseNarrowLayout && shouldShowOnBoardingHelpDropdownButton ? onboardingHelpDropdownButton : undefined}
                    isSubscriptionPage={false}
                    hasActiveScheduledCall={hasActiveScheduledCall}
                />
            )}
        </>
    );
}

export default HeaderView;
