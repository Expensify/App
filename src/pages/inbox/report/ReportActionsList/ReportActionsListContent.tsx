import {renderScrollComponent as renderActionSheetAwareScrollView} from '@components/ActionSheetAwareScrollView';
import InvertedFlashList from '@components/FlashList/InvertedFlashList';
import MerchantRuleSuggestionBanner from '@components/MerchantRuleSuggestionBanner';
import {ReportActionsAnimatedSkeletonCover} from '@components/ReportActionsSkeletonCover';
import ReportActionsSkeletonView from '@components/ReportActionsSkeletonView';

import useConciergePageReportID from '@hooks/useConciergePageReportID';
import useEnvironment from '@hooks/useEnvironment';
import useInitial from '@hooks/useInitial';
import useIsFinancialReportOrExpenseThread from '@hooks/useIsFinancialReportOrExpenseThread';
import useIsInConciergePage from '@hooks/useIsInConciergePage';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useLinkedMessageOfflineLoading from '@hooks/useLinkedMessageOfflineLoading';
import useLocalize from '@hooks/useLocalize';
import useMarkAsRead from '@hooks/useMarkAsRead';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {useReportStatus} from '@hooks/useReportAttributes';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useRetireMerchantRuleSuggestionOnLeave from '@hooks/useRetireMerchantRuleSuggestionOnLeave';
import useSidePanelActions from '@hooks/useSidePanelActions';
import useThemeStyles from '@hooks/useThemeStyles';
import useUnreadMarker from '@hooks/useUnreadMarker';

import {isConciergePageThread} from '@libs/isInConciergeConversation';
import {isMobilePhoneWeb} from '@libs/isInLandscapeMode';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import {isArchivedReport} from '@libs/ReportUtils';

import type {ReportsSplitNavigatorParamList} from '@navigation/types';

import {useActionListContext} from '@pages/inbox/ActionListContext';
import {useConciergeChatHistoryActions} from '@pages/inbox/ConciergeChatHistoryContext';
import AskConciergeWelcome from '@pages/inbox/report/AskConciergeWelcome';
import CollapsedReportHeaderSpacer from '@pages/inbox/report/CollapsibleReportHeader/CollapsedReportHeaderSpacer';
import ConciergeChatHistoryToggle from '@pages/inbox/report/ConciergeChatHistoryToggle';
import {useReportActionsListActions, useReportActionsListState} from '@pages/inbox/report/ReportActionsListContext';
import ReportActionsListHeader from '@pages/inbox/report/ReportActionsListHeader';
import ReportActionsListPaddingView from '@pages/inbox/report/ReportActionsListPaddingView';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {useRoute} from '@react-navigation/native';
import React, {useState} from 'react';

import type {ReportActionsListProps} from './types';

import ReportActionsListFloatingMessageCounter from './ReportActionsListFloatingMessageCounter';
import useReportActionsListData from './useReportActionsListData';
import useReportActionsListProps from './useReportActionsListProps';
import useReportActionsListRenderItem from './useReportActionsListRenderItem';
import useReportActionsListTelemetry from './useReportActionsListTelemetry';
import useRevealFocusedInputInList from './useRevealFocusedInputInList';

/**
 * Renders the report-actions list. Reads its data from `ReportActionsListStateContext` / `ReportActionsListActionsContext` and holds the
 * UI-close hooks (`useUnreadMarker` / `useMarkAsRead` / `useReportActionsScrollBehavior`). `ReportActionsSkeletonGuard`
 * mounts it only once content is ready, so those hooks never run while a skeleton shows.
 */
function ReportActionsListContent({reportID, onLayout}: ReportActionsListProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isProduction} = useEnvironment();

    const {
        report,
        hasOnceLoadedReportActions,
        isWaitingForOlderActions,
        hasReportLoadFinished,
        hasNewerActions,
        oldestUnreadReportAction,
        transactionThreadReport,
        sortedReportActions,
        sortedVisibleReportActions,
        visibleActionsWithHiddenSurveys,
        shouldShowConciergeWelcome,
        isConciergeHistoryExpanded,
    } = useReportActionsListState();
    const conciergePageReportID = useConciergePageReportID();
    const shouldAlignListToTop = useIsFinancialReportOrExpenseThread(reportID) || isConciergePageThread(report, conciergePageReportID);

    const {handleShowPreviousMessages: onShowPreviousMessages} = useReportActionsListActions();

    const {isOffline} = useNetwork();
    const isInConciergePage = useIsInConciergePage();
    const {isInNarrowPaneModal} = useResponsiveLayout();
    const route = useRoute<PlatformStackRouteProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>>();
    const linkedReportActionID = route?.params?.reportActionID;
    const {collapseHistory: collapseConciergeHistory} = useConciergeChatHistoryActions();
    const isInSidePanel = useIsInSidePanel();
    const {openSidePanel} = useSidePanelActions();

    const recordTimeToMeasureItemLayout = useReportActionsListTelemetry({reportID, onLayout});

    useLinkedMessageOfflineLoading({reportID: report?.reportID ?? reportID, reportActionIDFromRoute: linkedReportActionID});

    // Owned here rather than by the callout, which unmounts as the layout and composer change size.
    useRetireMerchantRuleSuggestionOnLeave(reportID);

    const [reportNameValuePairs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`);
    const isReportArchived = !!isArchivedReport(reportNameValuePairs);

    const reportAttributes = useReportStatus(reportID);

    const {getScrollOffset} = useActionListContext();
    const [hasScrolledOverThreshold, setHasScrolledOverThreshold] = useState(() => getScrollOffset() >= CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD);

    const {unreadMarkerReportActionID} = useUnreadMarker({
        reportID,
        sortedVisibleReportActions,
        sortedReportActions,
        oldestUnreadReportActionID: oldestUnreadReportAction?.reportActionID,
        isScrolledOverThreshold: hasScrolledOverThreshold,
        hasOnceLoadedReportActions: !!hasOnceLoadedReportActions,
    });

    const {markNewestActionAsRead, completeSkippedMarkAsRead} = useMarkAsRead({
        reportID,
        scopeKey: isInConciergePage ? SCREENS.CONCIERGE : undefined,
        transactionThreadReport,
        sortedVisibleReportActions,
        isScrolledToEnd: !hasScrolledOverThreshold,
        hasNewerActions,
        // An RHP left under another screen is still mounted, so don't mark it read while it's out of focus
        shouldRequireScreenFocus: isInNarrowPaneModal,
        oldestUnreadReportActionID: oldestUnreadReportAction?.reportActionID,
        hasReportLoadFinished,
        // On the Concierge page each Concierge message stays unread until the user opens it
        areMessagesHidden: shouldShowConciergeWelcome && isInConciergePage,
    });

    const reportActionsListData = useReportActionsListData({
        sortedVisibleReportActions,
        linkedReportActionID,
        unreadMarkerReportActionID,
    });
    const {listData, reportActionIDToDisplayIndex, unreadMarkerListIndex, focusRequestedReportActionID, draftAutoScrollKey, isDraftPendingCompletion} = reportActionsListData;

    const {listID, listProps, isFloatingMessageCounterVisible, isActionBadgeAboveViewport, isActionBadgeBelowViewport, scrollToBottomAndMarkReportAsRead, scrollToActionBadgeTarget} =
        useReportActionsListProps({
            reportID,
            // Hidden surveys still prove that the selected page contains the newest action.
            sortedVisibleReportActions: visibleActionsWithHiddenSurveys,
            renderedVisibleReportActions: listData,
            reportActionIDToDisplayIndex,
            hasScrolledOverThreshold,
            markNewestActionAsRead,
            completeSkippedMarkAsRead,
            unreadMarkerReportActionID,
            unreadMarkerReportActionIndex: unreadMarkerListIndex,
            draftAutoScrollKey,
            focusRequestedReportActionID,
            actionBadgeTargetID: reportAttributes?.actionTargetReportActionID,
            linkedReportActionID,
            onScrolledOverThresholdChange: setHasScrolledOverThreshold,
            onLayout: recordTimeToMeasureItemLayout,
        });

    useRevealFocusedInputInList();

    const shouldShowActionBadgePill = !isProduction && (isActionBadgeAboveViewport || isActionBadgeBelowViewport);

    const {renderItem, extraData} = useReportActionsListRenderItem({
        ...reportActionsListData,
        reportID,
        reportNameValuePairs,
        isReportArchived,
        isOffline,
        sortedReportActions,
        unreadMarkerReportActionID,
        linkedReportActionID,
    });

    const listHeaderComponent = (
        <>
            {isConciergeHistoryExpanded && (
                <ConciergeChatHistoryToggle
                    isHistoryShown
                    onPress={() => {
                        collapseConciergeHistory();
                        if (!linkedReportActionID) {
                            return;
                        }
                        // The side panel's route is built from its NVP, so the linked message is cleared there instead of in the route.
                        if (isInSidePanel) {
                            openSidePanel({reportID: route.params.reportID});
                            return;
                        }
                        Navigation.setParams({reportActionID: ''}, route.key);
                    }}
                />
            )}
            <ReportActionsListHeader
                reportID={reportID}
                isDraftPendingCompletion={isDraftPendingCompletion}
            />
        </>
    );

    const isMissingOldestAction = !sortedVisibleReportActions.some((action) => action.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED);
    const hasShownOfflineHistorySkeleton = useInitial(isOffline && isMissingOldestAction ? true : undefined);

    // Once shown offline, the skeleton keeps holding the space of the missing history after reconnecting until older
    // actions replace it. Removing it on reconnect would shrink the list and move the messages the user is reading.
    const shouldShowHistorySkeleton = isMissingOldestAction && (isOffline || (!!hasShownOfflineHistorySkeleton && isWaitingForOlderActions));

    const listFooterComponent =
        isMobilePhoneWeb || shouldShowHistorySkeleton ? (
            <>
                <CollapsedReportHeaderSpacer />
                {shouldShowHistorySkeleton && <ReportActionsSkeletonView shouldAnimate={false} />}
            </>
        ) : undefined;

    // The guard only mounts this content when the report is loaded, so this is effectively unreachable.
    // It narrows `report` to non-undefined for the render below and stays a safe fallback if the report
    // is cleared mid-session while the latch keeps the content mounted.
    if (!report) {
        return <ReportActionsAnimatedSkeletonCover />;
    }

    if (shouldShowConciergeWelcome) {
        return (
            <AskConciergeWelcome
                reportID={reportID}
                onShowPreviousMessages={onShowPreviousMessages}
            />
        );
    }

    return (
        <>
            {/* Pinned over the top of the list rather than laid out inside it, so scrolling the expense detail view
                does not carry it out of sight. Renders nothing on the layouts the composer mount serves. */}
            <MerchantRuleSuggestionBanner
                reportID={reportID}
                policyID={report?.policyID}
                containerStyles={[styles.mh4, styles.mt2]}
                overlayStyles={styles.merchantRuleCalloutOverlay}
            />
            <ReportActionsListFloatingMessageCounter
                report={report}
                hasNewMessages={!!unreadMarkerReportActionID}
                isActive={isFloatingMessageCounterVisible}
                onClick={scrollToBottomAndMarkReportAsRead}
                actionBadge={shouldShowActionBadgePill ? reportAttributes?.actionBadge : undefined}
                actionBadgeBrickRoadStatus={shouldShowActionBadgePill ? reportAttributes?.brickRoadStatus : undefined}
                isActionBadgeTargetBelow={isActionBadgeBelowViewport}
                onActionBadgePress={scrollToActionBadgeTarget}
            />
            <ReportActionsListPaddingView
                report={report}
                isReportArchived={isReportArchived}
            >
                <InvertedFlashList
                    {...listProps}
                    accessibilityLabel={translate('sidebarScreen.listOfChatMessages')}
                    testID={CONST.TEST_ID.REPORT_ACTIONS_LIST}
                    style={styles.overscrollBehaviorContain}
                    data={listData}
                    renderItem={renderItem}
                    drawDistance={1500}
                    renderScrollComponent={renderActionSheetAwareScrollView}
                    contentContainerStyle={[styles.chatContentScrollView, isInConciergePage && shouldAlignListToTop && styles.pb3]}
                    ListHeaderComponent={listHeaderComponent}
                    ListHeaderComponentStyle={shouldAlignListToTop ? styles.flex1 : undefined}
                    ListFooterComponent={listFooterComponent}
                    keyboardShouldPersistTaps="handled"
                    // Android scrolls a focused input into view from where it would sit if its row were not flipped by the
                    // inverted list, which throws an input in a tall row, like an expense's amount, out of view.
                    scrollsChildToFocus={false}
                    extraData={extraData}
                    key={listID}
                />
            </ReportActionsListPaddingView>
        </>
    );
}

export default ReportActionsListContent;
