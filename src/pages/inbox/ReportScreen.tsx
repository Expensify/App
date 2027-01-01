import CollapsibleHeaderOnKeyboard from '@components/CollapsibleHeaderOnKeyboard';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import WideRHPOverlayWrapper from '@components/WideRHPOverlayWrapper';

import useConciergeAskState from '@hooks/useConciergeAskState';
import useHomeTodoReportContentSwap from '@hooks/useHomeTodoReportContentSwap';
import useHomeTodoReportTransition from '@hooks/useHomeTodoReportTransition';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useRootNavigationState from '@hooks/useRootNavigationState';
import useSubmitToDestinationVisible from '@hooks/useSubmitToDestinationVisible';
import useThemeStyles from '@hooks/useThemeStyles';
import useViewportOffsetTop from '@hooks/useViewportOffsetTop';

import {clearReportErrors, removeFailedReport} from '@libs/actions/Report';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import {isMoneyRequestReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type {ViewStyle} from 'react-native';

import {PortalHost} from '@gorhom/portal';
import React from 'react';
import {View} from 'react-native';
import Reanimated from 'react-native-reanimated';

import type ReportScreenNavigationProps from './types';

import {ActionListContextProvider} from './ActionListContext';
import {AgentZeroStatusProvider} from './AgentZeroStatusContext';
import DeleteTransactionNavigateBackHandler from './DeleteTransactionNavigateBackHandler';
import LinkedActionNotFoundGuard from './LinkedActionNotFoundGuard';
import OneTransactionThreadRedirectHandler from './OneTransactionThreadRedirectHandler';
import ReactionListWrapper from './ReactionListWrapper';
import CollapsibleReportHeader from './report/CollapsibleReportHeader';
import ReportActionCompose from './report/ReportActionCompose/ReportActionCompose';
import {ReportActionEditMessageContextProvider, ReportScreenEditMessageProviderWithTransactionThread} from './report/ReportActionEditMessageContext';
import ReportFooter from './report/ReportFooter';
import useClearReportActionDraftsOnReportChange from './report/useClearReportActionDraftsOnReportChange';
import ReportActionsWithInboxTabDeferredMount from './ReportActionsWithInboxTabDeferredMount';
import ReportDragAndDropProvider from './ReportDragAndDropProvider';
import ReportFetchHandler from './ReportFetchHandler';
import ReportHeader from './ReportHeader';
import ReportLifecycleHandler from './ReportLifecycleHandler';
import ReportNavigateAwayHandler from './ReportNavigateAwayHandler';
import ReportNonEssentialsDeferredMount from './ReportNonEssentialsDeferredMount';
import ReportNotFoundGuard from './ReportNotFoundGuard';
import ReportRouteParamHandler from './ReportRouteParamHandler';
import WideRHPReceiptPanel from './WideRHPReceiptPanel';

type ReportScreenProps = ReportScreenNavigationProps & {
    /** Whether to defer mounting report actions during the initial Inbox tab navigation */
    shouldDeferReportActions?: boolean;
};

type ReportScreenEditMessageProviderProps = {
    reportID: string | undefined;
    children: React.ReactNode;
};

/** Money-request screens need transaction-thread derivation; others use the lighter provider path. */
function ReportScreenEditMessageProvider({reportID, children}: ReportScreenEditMessageProviderProps) {
    const [shouldDeriveMoneyRequestTransactionThread] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
        selector: (reportEntry) => !!reportEntry && isMoneyRequestReport(reportEntry),
    });

    if (shouldDeriveMoneyRequestTransactionThread !== true) {
        return <ReportActionEditMessageContextProvider reportID={reportID}>{children}</ReportActionEditMessageContextProvider>;
    }

    return <ReportScreenEditMessageProviderWithTransactionThread reportID={reportID}>{children}</ReportScreenEditMessageProviderWithTransactionThread>;
}

function ReportScreen({route, navigation, shouldDeferReportActions = false}: ReportScreenProps) {
    const styles = useThemeStyles();
    const reportIDFromRoute = getNonEmptyStringOnyxID(route.params?.reportID);
    useHomeTodoReportTransition(route.key, reportIDFromRoute);
    const {fadeStyle: homeTodoContentFadeStyle, shiftStyle: homeTodoContentShiftStyle} = useHomeTodoReportContentSwap(route.key, reportIDFromRoute);
    const {shouldCenterWelcomeWithComposer} = useConciergeAskState(reportIDFromRoute);
    const {isInNarrowPaneModal} = useResponsiveLayout();
    const isTopMostReportId = useRootNavigationState((state) => !!state && Navigation.getTopmostReportId(state) === reportIDFromRoute);
    const viewportOffsetTop = useViewportOffsetTop();
    const screenWrapperStyle: ViewStyle[] = [styles.appContent, styles.flex1, {marginTop: viewportOffsetTop}];

    useSubmitToDestinationVisible(
        [CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.DISMISS_MODAL_AND_OPEN_REPORT, CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.DISMISS_MODAL_ONLY],
        reportIDFromRoute,
        CONST.TELEMETRY.SUBMIT_TO_DESTINATION_VISIBLE_TRIGGER.FOCUS,
    );

    const [reportPendingActionAndErrors] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportIDFromRoute}`, {
        selector: (r) => ({
            reportPendingAction: r?.pendingFields?.createReport ?? r?.pendingFields?.reportName,
            // Fall back to the report errors (e.g. a failed submit) so they can be shown and dismissed in the report
            reportErrors: r?.errorFields?.createReport ?? r?.errors,
            hasReportCreationErrors: !!r?.errorFields?.createReport,
        }),
    });
    const {reportPendingAction, reportErrors, hasReportCreationErrors} = reportPendingActionAndErrors ?? {};

    const dismissReportCreationError = () => {
        if (!hasReportCreationErrors) {
            clearReportErrors(reportIDFromRoute);
            return;
        }
        Navigation.goBack(undefined, {
            afterTransition: () => removeFailedReport(reportIDFromRoute),
        });
    };

    useClearReportActionDraftsOnReportChange(reportIDFromRoute);

    return (
        <ReportScreenEditMessageProvider reportID={reportIDFromRoute}>
            <WideRHPOverlayWrapper shouldWrap={route.name === SCREENS.RIGHT_MODAL.SEARCH_REPORT}>
                <ActionListContextProvider>
                    <ReactionListWrapper>
                        <ScreenWrapper
                            navigation={navigation}
                            style={screenWrapperStyle}
                            shouldEnableKeyboardAvoidingView={isTopMostReportId || isInNarrowPaneModal}
                            testID={`report-screen-${reportIDFromRoute}`}
                        >
                            <ReportNonEssentialsDeferredMount reportID={reportIDFromRoute}>
                                <DeleteTransactionNavigateBackHandler reportID={reportIDFromRoute} />
                                <ReportRouteParamHandler />
                                <OneTransactionThreadRedirectHandler />
                                <ReportFetchHandler />
                                <ReportNavigateAwayHandler />
                            </ReportNonEssentialsDeferredMount>
                            <Reanimated.View style={[styles.flex1, homeTodoContentFadeStyle]}>
                                <ReportNotFoundGuard>
                                    <LinkedActionNotFoundGuard>
                                        <ReportDragAndDropProvider>
                                            <ReportNonEssentialsDeferredMount reportID={reportIDFromRoute}>
                                                <ReportLifecycleHandler reportID={reportIDFromRoute} />
                                            </ReportNonEssentialsDeferredMount>
                                            <CollapsibleReportHeader>
                                                <CollapsibleHeaderOnKeyboard>
                                                    <ReportHeader />
                                                </CollapsibleHeaderOnKeyboard>
                                            </CollapsibleReportHeader>
                                            <Reanimated.View style={[styles.flex1, homeTodoContentShiftStyle]}>
                                                <OfflineWithFeedback
                                                    pendingAction={reportPendingAction}
                                                    errors={reportErrors}
                                                    onClose={dismissReportCreationError}
                                                    needsOffscreenAlphaCompositing
                                                    style={styles.flex1}
                                                    contentContainerStyle={styles.flex1}
                                                    errorRowStyles={[styles.ph5, styles.mv2]}
                                                >
                                                    <View style={[styles.flex1, styles.flexRow]}>
                                                        <ReportNonEssentialsDeferredMount reportID={reportIDFromRoute}>
                                                            <WideRHPReceiptPanel />
                                                        </ReportNonEssentialsDeferredMount>
                                                        <AgentZeroStatusProvider reportID={reportIDFromRoute}>
                                                            <View
                                                                style={[
                                                                    styles.flex1,
                                                                    shouldCenterWelcomeWithComposer ? styles.justifyContentCenter : styles.justifyContentEnd,
                                                                    styles.overflowHidden,
                                                                ]}
                                                                testID="report-actions-view-wrapper"
                                                            >
                                                                <ReportActionsWithInboxTabDeferredMount
                                                                    reportID={reportIDFromRoute}
                                                                    shouldDefer={shouldDeferReportActions}
                                                                />
                                                                <ReportNonEssentialsDeferredMount
                                                                    reportID={reportIDFromRoute}
                                                                    placeholder={<ReportActionCompose.Placeholder />}
                                                                >
                                                                    <ReportFooter />
                                                                </ReportNonEssentialsDeferredMount>
                                                            </View>
                                                        </AgentZeroStatusProvider>
                                                    </View>
                                                </OfflineWithFeedback>
                                            </Reanimated.View>
                                            <PortalHost name="suggestions" />
                                        </ReportDragAndDropProvider>
                                    </LinkedActionNotFoundGuard>
                                </ReportNotFoundGuard>
                            </Reanimated.View>
                        </ScreenWrapper>
                    </ReactionListWrapper>
                </ActionListContextProvider>
            </WideRHPOverlayWrapper>
        </ReportScreenEditMessageProvider>
    );
}

export default ReportScreen;
export type {ReportScreenProps};
