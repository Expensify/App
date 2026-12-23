import Button from '@components/Button';
import Icon from '@components/Icon';
import Text from '@components/Text';

import useIndicatorStatus from '@hooks/useIndicatorStatus';
import useIsMobileWebLandscape from '@hooks/useIsMobileWebLandscape';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReportAttributes from '@hooks/useReportAttributes';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useRootNavigationState from '@hooks/useRootNavigationState';
import {useSidebarOrderedReportsState} from '@hooks/useSidebarOrderedReports';
import useSidePanelDisplayStatus from '@hooks/useSidePanelDisplayStatus';
import useSidePanelState from '@hooks/useSidePanelState';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import getFocusedLeafScreenName from '@libs/Navigation/helpers/getFocusedLeafScreenName';
import isTabRouteAtRoot from '@libs/Navigation/helpers/isTabRouteAtRoot';
import Navigation from '@libs/Navigation/Navigation';
import {getChatTabBrickRoadReportID} from '@libs/WorkspacesSettingsUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {ReimbursementAccount} from '@src/types/onyx';
import type IndicatorStatus from '@src/types/utils/IndicatorStatus';

import type {NavigationState} from '@react-navigation/native';
import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import useNavigationBarWidth from './FlatNavigationBar/useNavigationBarWidth';
import NAVIGATION_TABS from './NavigationTabBar/NAVIGATION_TABS';

const FULL_WIDTH_TAB_ROOT_SCREENS = new Set<string>([SCREENS.WORKSPACES_LIST, SCREENS.DOMAINS_LIST]);

function getActiveTabRoute(rootState: NavigationState | undefined) {
    if (!rootState) {
        return undefined;
    }
    // Multiple TAB_NAVIGATOR instances can exist in the root stack (e.g. workspace nav from RHP
    // pushes a new one). Use `findLast` to read state from the most recent tab navigator,
    // even when the focused root route is a modal — the bar should stay mounted under the RHP
    // and just be visually covered by it.
    const tabRoute = rootState.routes.findLast((route) => route.name === NAVIGATORS.TAB_NAVIGATOR);
    return tabRoute?.state?.routes?.[tabRoute.state.index ?? 0];
}

function useDebugTabViewHeight(): number {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const [isDebugModeEnabled] = useOnyx(ONYXKEYS.IS_DEBUG_MODE_ENABLED);
    const {status} = useIndicatorStatus();

    if (shouldUseNarrowLayout || !isDebugModeEnabled || !getSettingsMessage(status)) {
        return 0;
    }

    return variables.debugTabViewHeight;
}

function getSettingsMessage(status: IndicatorStatus | undefined): TranslationPaths | undefined {
    switch (status) {
        case CONST.INDICATOR_STATUS.HAS_CUSTOM_UNITS_ERROR:
        case CONST.INDICATOR_STATUS.HAS_UK_FUEL_RATE_TAX_ERROR:
            return 'debug.indicatorStatus.theresAWorkspaceWithCustomUnitsErrors';
        case CONST.INDICATOR_STATUS.HAS_EMPLOYEE_LIST_ERROR:
            return 'debug.indicatorStatus.theresAProblemWithAWorkspaceMember';
        case CONST.INDICATOR_STATUS.HAS_REIMBURSEMENT_EXPORT_ERROR:
            return 'debug.indicatorStatus.theresAProblemWithAWorkspaceReimbursementExport';
        case CONST.INDICATOR_STATUS.HAS_LOGIN_LIST_ERROR:
            return 'debug.indicatorStatus.theresAProblemWithAContactMethod';
        case CONST.INDICATOR_STATUS.HAS_LOGIN_LIST_INFO:
            return 'debug.indicatorStatus.aContactMethodRequiresVerification';
        case CONST.INDICATOR_STATUS.HAS_PAYMENT_METHOD_ERROR:
            return 'debug.indicatorStatus.theresAProblemWithAPaymentMethod';
        case CONST.INDICATOR_STATUS.HAS_POLICY_ERRORS:
            return 'debug.indicatorStatus.theresAProblemWithAWorkspace';
        case CONST.INDICATOR_STATUS.HAS_REIMBURSEMENT_ACCOUNT_ERRORS:
            return 'debug.indicatorStatus.theresAProblemWithYourReimbursementAccount';
        case CONST.INDICATOR_STATUS.HAS_SUBSCRIPTION_ERRORS:
            return 'debug.indicatorStatus.theresABillingProblemWithYourSubscription';
        case CONST.INDICATOR_STATUS.HAS_SUBSCRIPTION_INFO:
            return 'debug.indicatorStatus.yourSubscriptionHasBeenSuccessfullyRenewed';
        case CONST.INDICATOR_STATUS.HAS_SYNC_ERRORS:
            return 'debug.indicatorStatus.theresWasAProblemDuringAWorkspaceConnectionSync';
        case CONST.INDICATOR_STATUS.HAS_USER_WALLET_ERRORS:
            return 'debug.indicatorStatus.theresAProblemWithYourWallet';
        case CONST.INDICATOR_STATUS.HAS_WALLET_TERMS_ERRORS:
            return 'debug.indicatorStatus.theresAProblemWithYourWalletTerms';
        case CONST.INDICATOR_STATUS.HAS_LOCKED_BANK_ACCOUNT:
            return 'debug.indicatorStatus.aBankAccountIsLocked';
        case CONST.INDICATOR_STATUS.HAS_MERGE_HR_SETUP_NEEDED:
            return 'debug.indicatorStatus.completeHrSetup';
        case CONST.INDICATOR_STATUS.HAS_HR_CONNECTION_ERROR:
            return 'debug.indicatorStatus.theresAProblemWithAnHRConnection';
        case CONST.INDICATOR_STATUS.HAS_AGENT_ERRORS:
            return 'debug.indicatorStatus.theresAProblemWithYourAgent';
        case CONST.INDICATOR_STATUS.HAS_VALIDATION_FAILED_BANK_ACCOUNT:
            return 'debug.indicatorStatus.aBankAccountFailedValidation';
        case CONST.INDICATOR_STATUS.HAS_GMAIL_CONNECTION_ERRORS:
            return 'debug.indicatorStatus.theresAProblemWithAGmailConnection';
        default:
            return undefined;
    }
}

function getSettingsRoute(status: IndicatorStatus | undefined, reimbursementAccount: OnyxEntry<ReimbursementAccount>, indicatorPolicyID = ''): Route | undefined {
    switch (status) {
        case CONST.INDICATOR_STATUS.HAS_CUSTOM_UNITS_ERROR:
            return ROUTES.WORKSPACE_DISTANCE_RATES.getRoute(indicatorPolicyID);
        case CONST.INDICATOR_STATUS.HAS_UK_FUEL_RATE_TAX_ERROR:
            return ROUTES.WORKSPACE_DISTANCE_RATES_SETTINGS.getRoute(indicatorPolicyID);
        case CONST.INDICATOR_STATUS.HAS_EMPLOYEE_LIST_ERROR:
            return ROUTES.WORKSPACE_MEMBERS.getRoute(indicatorPolicyID);
        case CONST.INDICATOR_STATUS.HAS_LOGIN_LIST_ERROR:
            return createDynamicRoute(DYNAMIC_ROUTES.CONTACT_METHODS.path);
        case CONST.INDICATOR_STATUS.HAS_LOGIN_LIST_INFO:
            return createDynamicRoute(DYNAMIC_ROUTES.CONTACT_METHODS.path);
        case CONST.INDICATOR_STATUS.HAS_PAYMENT_METHOD_ERROR:
            return ROUTES.SETTINGS_WALLET;
        case CONST.INDICATOR_STATUS.HAS_POLICY_ERRORS:
            return ROUTES.WORKSPACE_INITIAL.getRoute(indicatorPolicyID);
        case CONST.INDICATOR_STATUS.HAS_REIMBURSEMENT_ACCOUNT_ERRORS:
            return ROUTES.BANK_ACCOUNT_WITH_STEP_TO_OPEN.getRoute({policyID: reimbursementAccount?.achData?.policyID});
        case CONST.INDICATOR_STATUS.HAS_SUBSCRIPTION_ERRORS:
            return ROUTES.SETTINGS_SUBSCRIPTION.route;
        case CONST.INDICATOR_STATUS.HAS_SUBSCRIPTION_INFO:
            return ROUTES.SETTINGS_SUBSCRIPTION.route;
        case CONST.INDICATOR_STATUS.HAS_SYNC_ERRORS:
            return ROUTES.WORKSPACE_CONNECTIONS_ACCOUNTING.getRoute(indicatorPolicyID);
        case CONST.INDICATOR_STATUS.HAS_USER_WALLET_ERRORS:
        case CONST.INDICATOR_STATUS.HAS_WALLET_TERMS_ERRORS:
        case CONST.INDICATOR_STATUS.HAS_LOCKED_BANK_ACCOUNT:
        case CONST.INDICATOR_STATUS.HAS_VALIDATION_FAILED_BANK_ACCOUNT:
            return ROUTES.SETTINGS_WALLET;
        case CONST.INDICATOR_STATUS.HAS_MERGE_HR_SETUP_NEEDED:
        case CONST.INDICATOR_STATUS.HAS_HR_CONNECTION_ERROR:
            return ROUTES.WORKSPACE_CONNECTIONS_HR.getRoute(indicatorPolicyID);
        case CONST.INDICATOR_STATUS.HAS_AGENT_ERRORS:
            return ROUTES.SETTINGS_AGENTS;
        case CONST.INDICATOR_STATUS.HAS_GMAIL_CONNECTION_ERRORS:
            return ROUTES.SETTINGS_CONNECTIONS;
        default:
            return undefined;
    }
}

type Props = {
    selectedTab: ValueOf<typeof NAVIGATION_TABS>;

    /** Renders an invisible copy that only takes the banner's space, so a screen the banner is drawn over can end above it */
    isPlaceholder?: boolean;
};

function DebugTabView({selectedTab, isPlaceholder = false}: Props) {
    const StyleUtils = useStyleUtils();
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout, isExtraLargeScreenWidth} = useResponsiveLayout();
    const isMobileWebLandscape = useIsMobileWebLandscape();
    const {shouldHideSidePanel} = useSidePanelDisplayStatus();
    const {windowWidth} = useWindowDimensions();
    const {sidePanelWidth} = useSidePanelState();
    const navigationBarWidth = useNavigationBarWidth();
    const sidePanelOffset = isExtraLargeScreenWidth && !shouldHideSidePanel ? sidePanelWidth : 0;
    const reportAttributes = useReportAttributes();
    const {status, indicatorColor, indicatorPolicyID} = useIndicatorStatus();
    const {orderedReportIDs, chatTabBrickRoad} = useSidebarOrderedReportsState();
    const icons = useMemoizedLazyExpensifyIcons(['DotIndicator']);

    const isAtRoot = useRootNavigationState((rootState) => {
        const activeRoute = getActiveTabRoute(rootState);
        return activeRoute ? isTabRouteAtRoot(activeRoute) : false;
    });

    const isOnFullWidthTabRoot = useRootNavigationState((rootState) => {
        const activeRoute = getActiveTabRoute(rootState);
        if (!activeRoute) {
            return false;
        }
        const focusedLeaf = getFocusedLeafScreenName(activeRoute.state) ?? activeRoute.name;
        // Both roots of the Workspaces tab render WorkspaceListLayout and have no sidebar.
        return FULL_WIDTH_TAB_ROOT_SCREENS.has(focusedLeaf);
    });

    let message: TranslationPaths | undefined;
    let indicator;
    if (selectedTab === NAVIGATION_TABS.INBOX) {
        if (chatTabBrickRoad === CONST.BRICK_ROAD_INDICATOR_STATUS.INFO) {
            message = 'debug.indicatorStatus.theresAReportAwaitingAction';
            indicator = theme.success;
        } else if (chatTabBrickRoad === CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR) {
            message = 'debug.indicatorStatus.theresAReportWithErrors';
            indicator = theme.danger;
        }
    } else if (selectedTab === NAVIGATION_TABS.SETTINGS || selectedTab === NAVIGATION_TABS.WORKSPACES) {
        message = getSettingsMessage(status);
        indicator = status ? indicatorColor : undefined;
    }

    const navigateTo = async () => {
        if (selectedTab === NAVIGATION_TABS.INBOX && !!chatTabBrickRoad) {
            const reportID = getChatTabBrickRoadReportID(orderedReportIDs, reportAttributes);

            if (reportID) {
                Navigation.navigate(ROUTES.DEBUG_REPORT.getRoute(reportID));
            }
        }
        if (selectedTab === NAVIGATION_TABS.SETTINGS || selectedTab === NAVIGATION_TABS.WORKSPACES) {
            const reimbursementAccount = await Onyx.get(ONYXKEYS.REIMBURSEMENT_ACCOUNT);
            const route = getSettingsRoute(status, reimbursementAccount, indicatorPolicyID);

            if (route) {
                Navigation.navigate(route);
            }
        }
    };

    if (
        (shouldUseNarrowLayout && !isAtRoot) ||
        !([NAVIGATION_TABS.INBOX, NAVIGATION_TABS.SETTINGS, NAVIGATION_TABS.WORKSPACES] as string[]).includes(selectedTab) ||
        !indicator ||
        !message
    ) {
        return null;
    }

    let positionStyle: {bottom?: number; top?: number; left: number; right?: number; width?: number};
    const verticalAnchor = selectedTab === NAVIGATION_TABS.SETTINGS && !shouldUseNarrowLayout ? {top: 0} : {bottom: 0};
    if (shouldUseNarrowLayout) {
        positionStyle = {bottom: 0, left: 0, right: 0};
    } else if (isOnFullWidthTabRoot) {
        positionStyle = {...verticalAnchor, left: navigationBarWidth, width: windowWidth - navigationBarWidth - sidePanelOffset};
    } else {
        const lhnWidth = selectedTab === NAVIGATION_TABS.INBOX ? variables.inboxSideBarWidth : variables.sideBarWithLHBWidth;
        positionStyle = {...verticalAnchor, left: navigationBarWidth, width: lhnWidth - variables.cropBorderWidth};
    }

    // pAbsolute is only applied on wide layouts. On narrow layout the bar is placed by its parent
    // (above the bottom tab bar), so detaching it with absolute positioning breaks both the FAB
    // and the DebugTabView's own placement. The wide placeholder must also stay in normal flow
    // so it reserves the banner's height instead of floating over the sidebar.
    let containerPositionStyle;
    if (shouldUseNarrowLayout) {
        containerPositionStyle = positionStyle;
    } else if (!isPlaceholder) {
        containerPositionStyle = {...styles.pAbsolute, ...positionStyle};
    }

    return (
        <View
            testID={isPlaceholder ? undefined : 'DebugTabViewContainer'}
            style={[
                containerPositionStyle,
                // Native keeps its floating buttons above a full-width bar, so only the mobile web bar needs this.
                isMobileWebLandscape && styles.debugTabViewMobileWebLandscape,
                isPlaceholder && styles.visibilityHidden,
            ]}
            pointerEvents={isPlaceholder ? 'none' : 'box-none'}
            aria-hidden={isPlaceholder}
        >
            <View
                testID={isPlaceholder ? undefined : 'DebugTabView'}
                style={[
                    StyleUtils.getBackgroundColorStyle(theme.cardBG),
                    styles.p3,
                    styles.flexRow,
                    styles.justifyContentBetween,
                    styles.alignItemsCenter,
                    StyleUtils.getMinimumHeight(variables.debugTabViewHeight),
                ]}
            >
                <View style={[styles.flexRow, styles.gap2, styles.flex1, styles.alignItemsCenter]}>
                    <Icon
                        src={icons.DotIndicator}
                        fill={indicator}
                    />
                    {!!message && <Text style={[StyleUtils.getColorStyle(theme.text), styles.lh20]}>{translate(message)}</Text>}
                </View>
                <Button
                    onPress={navigateTo}
                    sentryLabel={CONST.SENTRY_LABEL.DEBUG_TAB_VIEW.VIEW_BUTTON}
                >
                    <Button.Text>{translate('common.view')}</Button.Text>
                </Button>
            </View>
        </View>
    );
}

export {getSettingsMessage, getSettingsRoute, useDebugTabViewHeight};
export default DebugTabView;
