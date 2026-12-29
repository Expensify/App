import AnonymousReportFooter from '@components/AnonymousReportFooter';
import ArchivedReportFooter from '@components/ArchivedReportFooter';
import Banner from '@components/Banner';
import BlockedReportFooter from '@components/BlockedReportFooter';
import MerchantRuleSuggestionBanner from '@components/MerchantRuleSuggestionBanner';
import OfflineIndicator from '@components/OfflineIndicator';
import SupportTicketResolvedFooter from '@components/SupportTicketResolvedFooter';
import SwipeableView from '@components/SwipeableView';
import Text from '@components/Text';

import useConciergeAskState from '@hooks/useConciergeAskState';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useIsReportLoadPending} from '@hooks/useInFlightRequests';
import useIsAnonymousUser from '@hooks/useIsAnonymousUser';
import useIsMobileWebLandscape from '@hooks/useIsMobileWebLandscape';
import useIsReportReadyToDisplay from '@hooks/useIsReportReadyToDisplay';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {
    canUserPerformWriteAction,
    canWriteInReport as canWriteInReportUtil,
    isAdminsOnlyPostingRoom as isAdminsOnlyPostingRoomUtil,
    isArchivedNonExpenseReport,
    isPublicRoom,
    isResolvedSupportTicket,
    isSupportTicket,
    isSystemChat as isSystemChatUtil,
} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useRoute} from '@react-navigation/native';
import {isBlockedFromChatSelector} from '@selectors/BlockedFromChat';
import React from 'react';
import {Keyboard, View} from 'react-native';
import Animated from 'react-native-reanimated';

import EnableNotificationsBanner, {BANNER_COMPOSER_OVERLAP_PX} from './EnableNotificationsBanner';
import ReportActionCompose from './ReportActionCompose/ReportActionCompose';
import SystemChatReportFooterMessage from './SystemChatReportFooterMessage';
import useCollapseComposerBehindKeyboard from './useCollapseComposerBehindKeyboard';
import useGlassComposerOverlap from './useGlassComposerOverlap';
import useReportFooterBottomSafeArea from './useReportFooterBottomSafeArea';
import useShouldShowComposerForActiveEditDraft from './useShouldShowComposerForActiveEditDraft';
import useShouldShowEnableNotificationsBanner from './useShouldShowEnableNotificationsBanner';

const policyRoleSelector = (policy: OnyxEntry<OnyxTypes.Policy>) => policy?.role;

const composerOverlapStyle = {marginTop: -BANNER_COMPOSER_OVERLAP_PX};

/**
 * Footer component that decides between the composer and
 * archived/anonymous/blocked/system chat/admins-only footer.
 */
function ReportFooter() {
    const route = useRoute();
    const routeParams = route.params as {reportID?: string} | undefined;
    const reportIDFromRoute = getNonEmptyStringOnyxID(routeParams?.reportID);

    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {bottomSafeAreaPadding, bottomSafeAreaPaddingStyle} = useReportFooterBottomSafeArea();
    // shouldUseNarrowLayout drives layout-only spacing, while the offline indicator keys off isSmallScreenWidth:
    // only actual small screens get the page-level indicator from ScreenWrapper, so RHP footers on wide screens
    // must keep rendering their own inline one.
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {shouldUseNarrowLayout, isSmallScreenWidth} = useResponsiveLayout();
    const shouldUseCompactChrome = useIsMobileWebLandscape();
    const glassComposerOverlap = useGlassComposerOverlap(reportIDFromRoute);
    const {collapseStyle, storeFooterHeight, isCollapsed: isComposerCollapsed} = useCollapseComposerBehindKeyboard(bottomSafeAreaPadding, glassComposerOverlap);
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Lightbulb']);

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportIDFromRoute}`);

    const isReportArchived = useReportIsArchived(report?.reportID);
    const {isCurrentReportLoadedFromOnyx} = useIsReportReadyToDisplay(report, reportIDFromRoute, isReportArchived);

    const isAnonymousUser = useIsAnonymousUser();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const [isBlockedFromChat] = useOnyx(ONYXKEYS.NVP_BLOCKED_FROM_CHAT, {
        selector: isBlockedFromChatSelector,
    });
    const [policyRole] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`, {
        selector: policyRoleSelector,
    });
    const [isComposerFullSize = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${reportIDFromRoute}`);
    const [reportNameValuePairs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportIDFromRoute}`);
    const isLoadingInitialReportActions = useIsReportLoadPending(reportIDFromRoute);

    const isUserPolicyAdmin = policyRole === CONST.POLICY.ROLE.ADMIN;
    const isArchivedRoom = isArchivedNonExpenseReport(report, isReportArchived);
    const shouldShowEnableNotificationsBanner = useShouldShowEnableNotificationsBanner(report, currentUserAccountID);

    const shouldShowComposerOptimistically = !isAnonymousUser && isPublicRoom(report) && !!isLoadingInitialReportActions;
    const canPerformWriteAction = canUserPerformWriteAction(report, isReportArchived) ?? shouldShowComposerOptimistically;
    const shouldHideComposer = !canPerformWriteAction || (isBlockedFromChat ?? false) || isResolvedSupportTicket(report) || (isOffline && isSupportTicket(report));
    const canWriteInReport = canWriteInReportUtil(report);
    const isSystemChat = isSystemChatUtil(report);
    const isAdminsOnlyPostingRoom = isAdminsOnlyPostingRoomUtil(report);
    const shouldShowComposerForActiveEditDraft = useShouldShowComposerForActiveEditDraft();
    const {shouldShowWelcome: shouldShowConciergeWelcome, isHistoryExpanded: isConciergeHistoryExpanded} = useConciergeAskState(reportIDFromRoute);
    const shouldShowResolvedSupportTicketFooter = isResolvedSupportTicket(report) && report?.ownerAccountID === currentUserAccountID;

    if (!isCurrentReportLoadedFromOnyx || !report || !reportIDFromRoute) {
        return null;
    }

    const chatFooterMinHeight = !isOffline && !shouldUseCompactChrome ? CONST.CHAT_FOOTER_MIN_HEIGHT : 0;
    const chatFooterStyles = {...styles.chatFooter, minHeight: chatFooterMinHeight};

    if (shouldShowResolvedSupportTicketFooter) {
        return (
            <View style={[styles.chatFooter, styles.mt4, styles.mb5, bottomSafeAreaPaddingStyle]}>
                <SupportTicketResolvedFooter
                    reportID={reportIDFromRoute}
                    isOffline={isOffline}
                    shouldShowReopenButton={!reportNameValuePairs?.reopenedAsReportID}
                />
            </View>
        );
    }

    // Happy path — user can compose
    if (!shouldHideComposer) {
        const composer = (
            <SwipeableView onSwipeDown={() => Keyboard.dismiss()}>
                <ReportActionCompose reportID={reportIDFromRoute} />
            </SwipeableView>
        );
        // The callout decides for itself whether this mount suits the layout and the composer size.
        const merchantRuleBanner = (
            <MerchantRuleSuggestionBanner
                reportID={reportIDFromRoute}
                policyID={report.policyID}
                containerStyles={[styles.mh4, styles.mb3]}
                overlayStyles={styles.merchantRuleCalloutComposerOverlay}
                isAnchoredToBottom
            />
        );
        return (
            <Animated.View
                style={[
                    chatFooterStyles,
                    glassComposerOverlap > 0 && styles.chatFooterGlass(glassComposerOverlap),
                    bottomSafeAreaPaddingStyle,
                    shouldShowConciergeWelcome && styles.conciergeAskColumn,
                    isComposerFullSize && styles.chatFooterFullCompose,
                    collapseStyle,
                ]}
                onLayout={storeFooterHeight}
                aria-hidden={isComposerCollapsed}
            >
                {merchantRuleBanner}
                {isConciergeHistoryExpanded && !isComposerFullSize && (
                    <Text style={[styles.textLabelSupporting, styles.pb5, styles.appBG]}>{translate('common.concierge.askNewQuestion')}</Text>
                )}
                {shouldShowEnableNotificationsBanner && <EnableNotificationsBanner />}
                {/* Keep the wrapper stable so toggling the banner does not invalidate attachment preview callbacks by remounting the composer. */}
                <View style={[shouldShowEnableNotificationsBanner && composerOverlapStyle, isComposerFullSize && styles.flex1]}>{composer}</View>
            </Animated.View>
        );
    }

    // Archived room
    if (isArchivedRoom) {
        return (
            <View style={[styles.chatFooter, styles.mt4, shouldUseNarrowLayout && styles.mb5, bottomSafeAreaPaddingStyle]}>
                <ArchivedReportFooter reportID={reportIDFromRoute} />
                {!isSmallScreenWidth && (
                    <View style={styles.offlineIndicatorContainer}>
                        <OfflineIndicator containerStyles={[styles.chatItemComposeSecondaryRow]} />
                    </View>
                )}
            </View>
        );
    }

    // Anonymous user
    if (isAnonymousUser) {
        return (
            <View style={[styles.chatFooter, styles.mt4, shouldUseNarrowLayout && styles.mb5, bottomSafeAreaPaddingStyle]}>
                <AnonymousReportFooter reportID={reportIDFromRoute} />
                {!isSmallScreenWidth && (
                    <View style={styles.offlineIndicatorContainer}>
                        <OfflineIndicator containerStyles={[styles.chatItemComposeSecondaryRow]} />
                    </View>
                )}
            </View>
        );
    }

    // Blocked from chat
    if (isBlockedFromChat) {
        return (
            <View style={[styles.chatFooter, styles.mt4, shouldUseNarrowLayout && styles.mb5, bottomSafeAreaPaddingStyle]}>
                <BlockedReportFooter />
                {!isSmallScreenWidth && (
                    <View style={styles.offlineIndicatorContainer}>
                        <OfflineIndicator containerStyles={[styles.chatItemComposeSecondaryRow]} />
                    </View>
                )}
            </View>
        );
    }

    // System chat where user can't write
    if (!canWriteInReport && isSystemChat) {
        return (
            <View style={[styles.chatFooter, styles.mt4, shouldUseNarrowLayout && styles.mb5, bottomSafeAreaPaddingStyle]}>
                <SystemChatReportFooterMessage />
                {!isSmallScreenWidth && (
                    <View style={styles.offlineIndicatorContainer}>
                        <OfflineIndicator containerStyles={[styles.chatItemComposeSecondaryRow]} />
                    </View>
                )}
            </View>
        );
    }

    // Admins-only room — keep the banner visible; mount the composer above it while editing on narrow screens.
    if (isAdminsOnlyPostingRoom && !isUserPolicyAdmin) {
        const isEditingWithComposer = shouldShowComposerForActiveEditDraft;

        return (
            <View style={[styles.chatFooter, !isEditingWithComposer && styles.mt4, shouldUseNarrowLayout && styles.mb5, bottomSafeAreaPaddingStyle]}>
                {isEditingWithComposer && (
                    <View style={[isComposerFullSize ? styles.chatFooterFullCompose : undefined, styles.mb2]}>
                        <SwipeableView onSwipeDown={() => Keyboard.dismiss()}>
                            <ReportActionCompose.EditOnly reportID={reportIDFromRoute} />
                        </SwipeableView>
                    </View>
                )}
                <Banner
                    containerStyles={[styles.chatFooterBanner, isEditingWithComposer && styles.mt2]}
                    text={translate('adminOnlyCanPost')}
                    icon={expensifyIcons.Lightbulb}
                    shouldShowIcon
                />
                {!isSmallScreenWidth && (
                    <View style={styles.offlineIndicatorContainer}>
                        <OfflineIndicator containerStyles={[styles.chatItemComposeSecondaryRow]} />
                    </View>
                )}
            </View>
        );
    }

    // Permissions-based lockout: the report's permissions array is non-empty and excludes both
    // "write" and "auditor" (e.g. "read" only via Report::inviteToRoom, donor-matching shares,
    // anonymous access to public rooms). Render a neutral banner so the user isn't left with an
    // empty footer. Other reasons the composer is hidden (creation errorFields, money-request
    // pending deletion, mobile keyboard dismiss) fall through to null so their more specific
    // indicators keep priority.
    if (!canWriteInReport) {
        return (
            <View style={[styles.chatFooter, styles.mt4, shouldUseNarrowLayout && styles.mb5, bottomSafeAreaPaddingStyle]}>
                <Banner
                    containerStyles={[styles.chatFooterBanner]}
                    text={translate('readOnlyConversation')}
                    icon={expensifyIcons.Lightbulb}
                    shouldShowIcon
                />
                {!isSmallScreenWidth && (
                    <View style={styles.offlineIndicatorContainer}>
                        <OfflineIndicator containerStyles={[styles.chatItemComposeSecondaryRow]} />
                    </View>
                )}
            </View>
        );
    }

    return <View style={bottomSafeAreaPaddingStyle} />;
}

export default ReportFooter;
