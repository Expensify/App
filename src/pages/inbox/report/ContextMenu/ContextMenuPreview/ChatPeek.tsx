// A read-only look inside a chat, shown above the context menu of its Inbox row. It draws the same header and rows as the chat,
// but only from what is already on the device, so peeking loads nothing and never marks the chat as read.
import AvatarWithDisplayName from '@components/AvatarWithDisplayName';
import {PressableWithoutFeedback} from '@components/Pressable';
import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';

import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {useDerivedReportNameByReportID} from '@hooks/useReportAttributes';
import useReportsParentHierarchy from '@hooks/useReportsParentHierarchy';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import FS from '@libs/Fullstory';
import {getSortedReportActionsForDisplay, isConsecutiveActionMadeByPreviousActor} from '@libs/ReportActionsUtils';

import ReportActionItem from '@pages/inbox/report/ReportActionItem';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {NavigationProp, ParamListBase} from '@react-navigation/native';

import {NavigationProvider} from '@react-navigation/core';
import React from 'react';
import {View} from 'react-native';
import Animated, {FadeIn} from 'react-native-reanimated';

import type ContextMenuPreviewProps from './types';

type ChatPeekProps = Pick<ContextMenuPreviewProps, 'reportID' | 'sheetHeight' | 'openChat'>;

// The context menu lives outside the navigation tree, and the rows of a chat read their screen from it.
// The preview is always in view and never navigates, so a navigation that is focused and does nothing is enough.
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
const PEEK_NAVIGATION = {
    isFocused: () => true,
    addListener: () => () => {},
    removeListener: () => {},
    getState: () => ({key: 'chat-peek', index: 0, routeNames: [], routes: [], type: 'stack', stale: false}),
    getParent: () => undefined,
    getId: () => undefined,
    canGoBack: () => false,
    navigate: () => {},
    dispatch: () => {},
    goBack: () => {},
    setParams: () => {},
    setOptions: () => {},
} as unknown as NavigationProp<ParamListBase>;

// Rows such as an expense preview also ask the screen they are on whether its opening transition is over.
const PEEK_SCREEN_STATUS = {didScreenTransitionEnd: true, isSafeAreaTopPaddingApplied: false, isSafeAreaBottomPaddingApplied: false};

function ChatPeek({reportID, sheetHeight, openChat}: ChatPeekProps) {
    const styles = useThemeStyles();
    const insets = useSafeAreaInsets();
    const {windowHeight} = useWindowDimensions();
    const {isOffline} = useNetwork();
    const reportName = useDerivedReportNameByReportID(reportID);
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report?.chatReportID}`);
    const [reportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
    const reportsParentHierarchy = useReportsParentHierarchy(reportID);

    // Oldest first, as they read from top to bottom. The card shows the end of the chat and cuts what does not fit above it.
    const actions = [...getSortedReportActionsForDisplay(reportActions, true, false, undefined, reportID)]
        .sort((a, b) => (a.created < b.created ? -1 : 1))
        .slice(-variables.contextMenuPreviewMaxMessages);

    if (sheetHeight === 0 || !reportID) {
        return null;
    }

    return (
        <Animated.View
            entering={FadeIn.duration(CONST.ANIMATED_TRANSITION)}
            style={styles.contextMenuChatPeek(windowHeight - insets.top - sheetHeight - variables.contextMenuPreviewGap * 2, sheetHeight + variables.contextMenuPreviewGap)}
        >
            <PressableWithoutFeedback
                onPress={openChat}
                role={CONST.ROLE.BUTTON}
                accessibilityLabel={reportName ?? ''}
                sentryLabel={CONST.SENTRY_LABEL.LHN.CHAT_PEEK}
                style={styles.flexShrink1}
            >
                <NavigationProvider
                    navigation={PEEK_NAVIGATION}
                    route={{key: 'chat-peek', name: 'ChatPeek', params: {reportID}}}
                >
                    <ScreenWrapperStatusContext.Provider value={PEEK_SCREEN_STATUS}>
                        {/* A tap anywhere on the preview opens the chat, so nothing inside it takes the tap. */}
                        <View style={[styles.flexShrink1, styles.pointerEventsNone]}>
                            <View style={[styles.ph5, styles.pv3, styles.borderBottom]}>
                                <AvatarWithDisplayName
                                    report={report}
                                    // Shows the chat's own name, as the Inbox row does, in place of a list of its members.
                                    isAnonymous
                                    shouldEnableDetailPageNavigation={false}
                                    shouldEnableAvatarNavigation={false}
                                />
                            </View>
                            <View
                                style={[styles.flexShrink1, styles.justifyContentEnd, styles.overflowHidden, styles.pb2]}
                                fsClass={FS.getChatFSClass(report)}
                            >
                                {actions.map((action, index) => (
                                    <ReportActionItem
                                        key={action.reportActionID}
                                        action={action}
                                        report={report}
                                        chatReport={chatReport}
                                        transactionThreadReport={undefined}
                                        parentReportAction={undefined}
                                        displayAsGroup={isConsecutiveActionMadeByPreviousActor(actions, index, isOffline)}
                                        shouldDisplayNewMarker={false}
                                        isFirstVisibleReportAction={false}
                                        shouldDisplayContextMenu={false}
                                        hasActionsAfterCreated={actions.length > 1}
                                        reportsParentHierarchy={reportsParentHierarchy}
                                    />
                                ))}
                            </View>
                        </View>
                    </ScreenWrapperStatusContext.Provider>
                </NavigationProvider>
            </PressableWithoutFeedback>
        </Animated.View>
    );
}

export default ChatPeek;
