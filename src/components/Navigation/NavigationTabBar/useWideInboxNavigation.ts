import useIsAnonymousUser from '@hooks/useIsAnonymousUser';
import useIsOwnWorkspaceChatRef from '@hooks/useIsOwnWorkspaceChatRef';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useRootNavigationState from '@hooks/useRootNavigationState';

import shouldOpenOnAdminRoom from '@libs/Navigation/helpers/shouldOpenOnAdminRoom';
import {getTabNavigatorStateKey, isReportsTabPreloaded} from '@libs/Navigation/helpers/tabNavigatorUtils';
import Navigation, {startOpenReportSpan} from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import {isDeletedAction} from '@libs/ReportActionsUtils';
import {findLastAccessedReport} from '@libs/ReportUtils';
import {getSpan} from '@libs/telemetry/activeSpans';
import {startNavigateToInboxTabSpan} from '@libs/telemetry/startTabNavigationSpans';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Report, ReportActions} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {TabActions} from '@react-navigation/native';
import {useEffect, useRef} from 'react';
import Onyx from 'react-native-onyx';

import getLastRoute from './getLastRoute';
import getReusableReportsTabStateKey from './getReusableReportsTabStateKey';
import getStringParam from './getStringParam';

function markNavigateToInboxTabWaitedOnOpenReport() {
    getSpan(CONST.TELEMETRY.SPAN_NAVIGATE_TO_INBOX_TAB)?.setAttribute(CONST.TELEMETRY.ATTRIBUTE_WAITED_ON_OPEN_REPORT, true);
}

function lastReportSelector(report: OnyxEntry<Report>): Pick<Report, 'reportID' | 'isOwnPolicyExpenseChat'> | undefined {
    return report?.reportID ? {reportID: report.reportID, isOwnPolicyExpenseChat: report.isOwnPolicyExpenseChat} : undefined;
}

function makeDoesLastReportActionExistSelector(actionID: string | undefined) {
    return (reportActions: OnyxEntry<ReportActions>) => {
        const reportAction = actionID ? reportActions?.[actionID] : undefined;
        return !!reportAction && !isDeletedAction(reportAction);
    };
}

/**
 * Returns the wide-layout Inbox navigation handler, which reopens the last-viewed report instead of the Inbox root.
 * It subscribes to that report and its actions, so only call it from components that render in the wide layout.
 */
function useWideInboxNavigation(isInboxSelected: boolean) {
    const hasVisitedInboxTab = useRef(isInboxSelected);

    useEffect(() => {
        if (!isInboxSelected) {
            return;
        }
        hasVisitedInboxTab.current = true;
    }, [isInboxSelected]);

    const lastReportRouteReportID = useRootNavigationState((rootState) => {
        if (!rootState) {
            return undefined;
        }
        const route = getLastRoute(rootState, NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, SCREENS.REPORT);
        return getStringParam(route?.params, 'reportID');
    });

    const lastReportRouteReportActionID = useRootNavigationState((rootState) => {
        if (!rootState) {
            return undefined;
        }
        const route = getLastRoute(rootState, NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, SCREENS.REPORT);
        return getStringParam(route?.params, 'reportActionID');
    });

    const [lastReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${lastReportRouteReportID}`, {selector: lastReportSelector});
    const doesLastReportExist = !!lastReport;
    const isLastReportOwnWorkspaceChatRef = useIsOwnWorkspaceChatRef(lastReport, lastReportRouteReportID);

    const [doesLastReportActionExist] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${lastReportRouteReportID}`, {
        selector: makeDoesLastReportActionExistSelector(lastReportRouteReportActionID),
    });

    const {isBetaEnabled} = usePermissions();
    const isAnonymousUser = useIsAnonymousUser();

    // The preloaded tab was built on a report that left Onyx while the tab was frozen. Revealing it fires its held
    // OpenReport and then the deletion handler redirects, so the tap opens two reports. Pointing the preloaded route
    // at the last accessed report before the reveal opens only that one. It reads Onyx once at the tap instead of
    // using useFindLastAccessedReport, which would scan every report again on each report write while the tab bar is shown.
    const openLastAccessedReportInPreloadedTab = async (staleReportID: string, tabNavigatorStateKey: string) => {
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the tab bar never renders inside a Search scope, so no snapshot redirect applies here
        const [reportNameValuePairs, guideAccountIDs, reports] = await Onyx.multiGet([
            ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            ONYXKEYS.DERIVED.GUIDE_ACCOUNT_IDS,
            ONYXKEYS.COLLECTION.REPORT,
        ]);
        const lastAccessedReportID = findLastAccessedReport(
            !isBetaEnabled(CONST.BETAS.DEFAULT_ROOMS),
            guideAccountIDs,
            isAnonymousUser,
            shouldOpenOnAdminRoom(),
            staleReportID,
            reportNameValuePairs,
            reports,
        )?.reportID;

        if (!lastAccessedReportID) {
            Navigation.navigate(ROUTES.INBOX);
            return;
        }

        markNavigateToInboxTabWaitedOnOpenReport();
        startOpenReportSpan(ROUTES.REPORT_WITH_ID.getRoute(lastAccessedReportID));
        navigationRef.dispatch({
            ...TabActions.jumpTo(NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, {
                screen: SCREENS.REPORT,
                params: {reportID: lastAccessedReportID},
            }),
            target: tabNavigatorStateKey,
        });
    };

    const navigateToInbox = () => {
        if (isInboxSelected) {
            return;
        }

        startNavigateToInboxTabSpan({isWideLayout: true});

        if (doesLastReportExist) {
            // Fetch route params on-demand to avoid storing the full route object in render-time state
            const rootState = navigationRef.getRootState();
            const lastRoute = rootState ? getLastRoute(rootState, NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, SCREENS.REPORT) : undefined;
            if (lastRoute) {
                const reportID = getStringParam(lastRoute.params, 'reportID');
                const reportActionID = getStringParam(lastRoute.params, 'reportActionID');
                const referrer = getStringParam(lastRoute.params, 'referrer');
                const backTo = getStringParam(lastRoute.params, 'backTo');
                const tabNavigatorStateKey = getTabNavigatorStateKey(rootState);
                const reusableReportsTabStateKey = getReusableReportsTabStateKey(rootState, reportID, reportActionID, doesLastReportActionExist);
                // A preloaded tab already rendered the report, so there is nothing left to defer. Passing nested params
                // here would change the route and fire a second OpenReport. The reusable key is part of the check
                // because preloadedRouteKeys alone can outlive the mounted report route when the TAB_NAVIGATOR remounts,
                // and skipping the defer for a screen that is not actually mounted would jank the tab switch.
                const isPreloaded = isReportsTabPreloaded(rootState) && !!reusableReportsTabStateKey;
                const shouldDeferReportActions = !hasVisitedInboxTab.current && !isPreloaded;
                const reportRoute = ROUTES.REPORT_WITH_ID.getRoute(reportID, doesLastReportActionExist ? reportActionID : undefined, referrer, backTo);

                if (reusableReportsTabStateKey && !shouldDeferReportActions) {
                    if (isPreloaded) {
                        // The preloaded ReportScreen held its OpenReport until the tab is opened, so this tap triggers it.
                        markNavigateToInboxTabWaitedOnOpenReport();
                    }
                    // Focusing the existing tab without nested params preserves the mounted ReportScreen and
                    // avoids rebuilding its cached report list as part of the tab navigation commit.
                    navigationRef.dispatch({
                        ...TabActions.jumpTo(NAVIGATORS.REPORTS_SPLIT_NAVIGATOR),
                        target: reusableReportsTabStateKey,
                    });
                    return;
                }
                if (tabNavigatorStateKey && reportID) {
                    markNavigateToInboxTabWaitedOnOpenReport();
                    startOpenReportSpan(reportRoute);
                    navigationRef.dispatch({
                        ...TabActions.jumpTo(NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, {
                            screen: SCREENS.REPORT,
                            ...(shouldDeferReportActions ? {shouldDeferInitialReportActions: true} : {}),
                            params: {
                                reportID,
                                reportActionID: doesLastReportActionExist ? reportActionID : undefined,
                                referrer,
                                backTo,
                            },
                        }),
                        target: tabNavigatorStateKey,
                    });
                    return;
                }
                markNavigateToInboxTabWaitedOnOpenReport();
                Navigation.navigate(reportRoute);
                return;
            }
        }

        if (lastReportRouteReportID) {
            const rootState = navigationRef.getRootState();
            const tabNavigatorStateKey = getTabNavigatorStateKey(rootState);
            // A vacation delegate split briefly wipes the user's own workspace chat and the report screen fetches it
            // back (#84248), so that chat is not gone. Revealing the tab as before lets the held OpenReport restore it.
            if (isReportsTabPreloaded(rootState) && tabNavigatorStateKey && !isLastReportOwnWorkspaceChatRef.current) {
                openLastAccessedReportInPreloadedTab(lastReportRouteReportID, tabNavigatorStateKey);
                return;
            }
            Navigation.navigate(ROUTES.INBOX);
            return;
        }

        const tabNavigatorStateKey = getTabNavigatorStateKey(navigationRef.getRootState());
        if (tabNavigatorStateKey) {
            navigationRef.dispatch({
                ...TabActions.jumpTo(NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, {
                    shouldDeferInitialReportActions: true,
                }),
                target: tabNavigatorStateKey,
            });
            return;
        }

        Navigation.navigate(ROUTES.INBOX);
    };

    return navigateToInbox;
}

export default useWideInboxNavigation;
