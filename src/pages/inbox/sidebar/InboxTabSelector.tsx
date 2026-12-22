import {ModalActions} from '@components/Modal/Global/ModalContext';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import PopoverMenu from '@components/PopoverMenu';
import {useProductTrainingContext} from '@components/ProductTrainingContext';
import TabSelectorBase from '@components/TabSelector/TabSelectorBase';
import TabSelectorContextProvider from '@components/TabSelector/TabSelectorContext';
import type {TabSelectorBaseItem, TabSelectorBaseProps} from '@components/TabSelector/types';

import useConfirmModal from '@hooks/useConfirmModal';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMarkAllMessagesAsRead from '@hooks/useMarkAllMessagesAsRead';
import useOnyx from '@hooks/useOnyx';
import usePopoverPosition from '@hooks/usePopoverPosition';
import useReportAttributes from '@hooks/useReportAttributes';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import {useSidebarOrderedReportsActions, useSidebarOrderedReportsState} from '@hooks/useSidebarOrderedReports';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import useIsSidebarRouteActive from '@libs/Navigation/helpers/useIsSidebarRouteActive';

import type {AnchorPosition} from '@styles/index';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import type {WebElement} from '@src/types/utils/PlatformTypes';

import type {ComponentRef} from 'react';
import type {ValueOf} from 'type-fest';

import {reportNameValuePairsArchivedSelector} from '@selectors/ReportNameValuePairs';
import {authTokenTypeSelector} from '@selectors/Session';
import React, {useRef, useState} from 'react';
import {View} from 'react-native';

const anchorAlignment = {
    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
};

const TOOLTIP_HORIZONTAL_MARGIN = 48;

type InboxTabSelectorProps = Pick<TabSelectorBaseProps, 'swipeProgress'>;

function InboxTabSelector({swipeProgress}: InboxTabSelectorProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const isScreenFocused = useIsSidebarRouteActive(NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, shouldUseNarrowLayout);
    const styles = useThemeStyles();
    const {pageGutter} = useLayoutSpacing();
    const {activeTab, inboxTabCounts, hasStaleUnreadReport} = useSidebarOrderedReportsState();
    const {setActiveTab, getReportIDsForTab} = useSidebarOrderedReportsActions();
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, {selector: reportNameValuePairsArchivedSelector});
    const reportAttributesDerived = useReportAttributes();
    const markAllMessagesAsRead = useMarkAllMessagesAsRead();
    const icons = useMemoizedLazyExpensifyIcons(['Checkmark', 'Feed', 'ChatBubbleUnread', 'Task']);
    const {showConfirmModal} = useConfirmModal();
    // Only show the tooltip if we have unread message > 3 months old.
    const {renderProductTrainingTooltip, shouldShowProductTrainingTooltip, hideProductTrainingTooltip} = useProductTrainingContext(
        CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.MARK_ALL_AS_READ,
        isScreenFocused && hasStaleUnreadReport,
    );

    // Anchor the popover to the tab it was opened from (not the whole tab row) so it opens at that tab's left edge.
    const allTabRef = useRef<ComponentRef<typeof View> | WebElement<HTMLDivElement>>(null);
    const unreadTabRef = useRef<ComponentRef<typeof View> | WebElement<HTMLDivElement>>(null);
    const todoTabRef = useRef<ComponentRef<typeof View> | WebElement<HTMLDivElement>>(null);
    const tabRefs = {
        [CONST.INBOX_TAB.ALL]: allTabRef,
        [CONST.INBOX_TAB.UNREAD]: unreadTabRef,
        [CONST.INBOX_TAB.TODO]: todoTabRef,
    };
    const {windowWidth} = useWindowDimensions();
    const {calculatePopoverPosition} = usePopoverPosition();
    const [popoverPosition, setPopoverPosition] = useState<AnchorPosition>();
    const [isMenuVisible, setIsMenuVisible] = useState(false);
    const [menuTab, setMenuTab] = useState<ValueOf<typeof CONST.INBOX_TAB>>(CONST.INBOX_TAB.ALL);

    const getBadgeText = (count: number) => (count > 0 ? count.toString() : undefined);

    const isInboxTab = (key: string): key is ValueOf<typeof CONST.INBOX_TAB> => {
        return key === CONST.INBOX_TAB.ALL || key === CONST.INBOX_TAB.UNREAD || key === CONST.INBOX_TAB.TODO;
    };

    const openMarkAllAsReadMenu = (key: string) => {
        if (!isInboxTab(key)) {
            return;
        }
        hideProductTrainingTooltip();
        calculatePopoverPosition(tabRefs[key], anchorAlignment).then((position) => {
            setMenuTab(key);
            setPopoverPosition(position);
            setIsMenuVisible(true);
        });
    };

    const confirmMarkAllAsRead = () => {
        const isTodoTab = menuTab === CONST.INBOX_TAB.TODO;
        showConfirmModal({
            title: translate('inboxTabs.markAllAsRead'),
            prompt: translate(isTodoTab ? 'inboxTabs.markAllTodosAsReadConfirmationPrompt' : 'inboxTabs.markAllAsReadConfirmationPrompt'),
            confirmText: translate('inboxTabs.markAllAsRead'),
            cancelText: translate('common.cancel'),
        }).then(({action}) => {
            if (action !== ModalActions.CONFIRM) {
                return;
            }
            // From the To-dos tab only the chats listed there are marked read. The All and Unread tabs both cover every
            // unread chat, so they mark all of them.
            markAllMessagesAsRead(reportNameValuePairs, isTodoTab ? getReportIDsForTab(CONST.INBOX_TAB.TODO) : undefined, reportAttributesDerived, session);
        });
    };

    const menuItems: PopoverMenuItem[] = [
        {
            text: translate('inboxTabs.markAllAsRead'),
            sentryLabel: CONST.SENTRY_LABEL.LHN.INBOX_TAB_MARK_ALL_AS_READ,
            icon: icons.Checkmark,
            // Wait for the popover to fully hide before showing the confirmation modal so they don't overlap.
            shouldCallAfterModalHide: true,
            onSelected: confirmMarkAllAsRead,
        },
    ];

    const tabs: TabSelectorBaseItem[] = [
        {
            key: CONST.INBOX_TAB.ALL,
            title: translate('inboxTabs.all'),
            sentryLabel: CONST.SENTRY_LABEL.LHN.INBOX_TAB.ALL,
            icon: icons.Feed,
            tabRef: allTabRef,
            // Every tab opens the "Mark all as read" menu on long-press / right-click, so they all wire the secondary
            // interaction (which suppresses the native browser context menu on web).
            shouldEnableLongPress: true,
        },
        {
            key: CONST.INBOX_TAB.UNREAD,
            title: translate('inboxTabs.unread'),
            sentryLabel: CONST.SENTRY_LABEL.LHN.INBOX_TAB.UNREAD,
            icon: icons.ChatBubbleUnread,
            badgeText: getBadgeText(inboxTabCounts[CONST.INBOX_TAB.UNREAD]),
            isBadgeCondensed: true,
            badgeStyles: styles.tabSelectorBadge,
            tabRef: unreadTabRef,
            shouldEnableLongPress: true,
            badgeEducationalTooltipProps: {
                renderTooltipContent: renderProductTrainingTooltip,
                shouldRender: shouldShowProductTrainingTooltip,
                shouldHideOnNavigate: false,
                shouldForceRenderingBelow: true,
                anchorAlignment: {
                    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.CENTER,
                    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM,
                },
                shiftVertical: 8,
                wrapperStyle: styles.productTrainingTooltipWrapper,
                computeHorizontalShiftForNative: true,
                maxWidth: windowWidth - TOOLTIP_HORIZONTAL_MARGIN,
            },
        },
        {
            key: CONST.INBOX_TAB.TODO,
            title: translate('inboxTabs.todo'),
            sentryLabel: CONST.SENTRY_LABEL.LHN.INBOX_TAB.TODO,
            icon: icons.Task,
            badgeText: getBadgeText(inboxTabCounts[CONST.INBOX_TAB.TODO]),
            isBadgeCondensed: true,
            badgeStyles: styles.tabSelectorBadge,
            tabRef: todoTabRef,
            shouldEnableLongPress: true,
        },
    ];

    return (
        <View style={styles.pt1}>
            <TabSelectorContextProvider activeTabKey={activeTab}>
                <TabSelectorBase
                    contentContainerStyles={pageGutter}
                    tabs={tabs}
                    activeTabKey={activeTab}
                    swipeProgress={swipeProgress}
                    onTabPress={(key) => {
                        if (!isInboxTab(key)) {
                            return;
                        }
                        setActiveTab(key);
                    }}
                    onLongTabPress={openMarkAllAsReadMenu}
                />
            </TabSelectorContextProvider>
            <PopoverMenu
                isVisible={isMenuVisible}
                onClose={() => setIsMenuVisible(false)}
                onItemSelected={() => setIsMenuVisible(false)}
                menuItems={menuItems}
                anchorRef={tabRefs[menuTab]}
                anchorPosition={popoverPosition ?? {horizontal: 0, vertical: 0}}
                anchorAlignment={anchorAlignment}
                // Safari ignores shouldCallAfterModalHide by default, which would show the confirmation modal while the
                // popover is still dismissing and its focus trap is active. Avoid that exception so the sequencing holds on Safari too.
                shouldAvoidSafariException
            />
        </View>
    );
}

InboxTabSelector.displayName = 'InboxTabSelector';

export default InboxTabSelector;
