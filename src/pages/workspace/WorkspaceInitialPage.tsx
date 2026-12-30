import UserAvatar from '@components/Avatar/UserAvatar';
import WorkspaceAvatar from '@components/Avatar/WorkspaceAvatar';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import Header from '@components/Header';
import MenuItem from '@components/MenuItem';
import AccountAvatarButton from '@components/Navigation/AccountAvatarButton';
import NavigationSectionHeader from '@components/Navigation/NavigationSectionHeader';
import NAVIGATION_TABS from '@components/Navigation/NavigationTabBar/NAVIGATION_TABS';
import SidebarRowBadge from '@components/Navigation/SidebarRow/SidebarRowBadge';
import SidebarRowTitle from '@components/Navigation/SidebarRow/SidebarRowTitle';
import useTabRootScreenWrapperProps from '@components/Navigation/TabBarBottomContent/useTabRootScreenWrapperProps';
import useTabRootScrollProps from '@components/Navigation/TabBarBottomContent/useTabRootScrollProps';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import SidePanelButton from '@components/SidePanel/SidePanelButton';
import EducationalTooltip from '@components/Tooltip/EducationalTooltip';

import useCardFeedErrors from '@hooks/useCardFeedErrors';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useGetReceiptPartnersIntegrationData from '@hooks/useGetReceiptPartnersIntegrationData';
import useHasApprovalWorkflowWithNonMemberApprover from '@hooks/useHasApprovalWorkflowWithNonMemberApprover';
import useIsWorkspacesTabFocused from '@hooks/useIsWorkspacesTabFocused';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePolicyConnectionsPrefetch from '@hooks/usePolicyConnectionsPrefetch';
import usePrevious from '@hooks/usePrevious';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useScrollEventEmitter from '@hooks/useScrollEventEmitter';
import useShouldShowNewWorkspaceRolesPromotion from '@hooks/useShouldShowNewWorkspaceRolesPromotion';
import useSingleExecution from '@hooks/useSingleExecution';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useWaitForNavigation from '@hooks/useWaitForNavigation';
import useWorkspaceAccountID from '@hooks/useWorkspaceAccountID';
import useWorkspaceAgents from '@hooks/useWorkspaceAgents';

import {isConnectionInProgress} from '@libs/actions/connections';
import {clearErrors, openPolicyInitialPage, removeWorkspace} from '@libs/actions/Policy/Policy';
import {getPolicyRules} from '@libs/actions/Policy/Rules';
import {hasAgentErrorsSelector} from '@libs/AgentUtils';
import goBackFromWorkspaceSettingPages from '@libs/Navigation/helpers/goBackFromWorkspaceSettingPages';
import WorkspaceCreationReveal from '@libs/Navigation/helpers/WorkspaceCreationReveal';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {canMemberRead, shouldShowPolicy as checkIfShouldShowPolicy, goBackFromInvalidPolicy, isPendingDeletePolicy} from '@libs/PolicyUtils';

import type {WorkspaceSplitNavigatorParamList} from '@navigation/types';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {LayoutChangeEvent} from 'react-native';
import type {TupleToUnion} from 'type-fest';

import {findFocusedRoute, useFocusEffect, useIsFocused, useNavigationState} from '@react-navigation/native';
import {createHasExpenseDefaultRuleErrorsSelector} from '@selectors/Rule';
import {emailSelector} from '@selectors/Session';
import React, {useCallback, useEffect, useRef} from 'react';
import {View} from 'react-native';

import type {WithPolicyAndFullscreenLoadingProps} from './withPolicyAndFullscreenLoading';

import useConnectionsMovedTooltip from './connections/useConnectionsMovedTooltip';
import getWorkspaceMenuItems from './getWorkspaceMenuItems';
import withPolicyAndFullscreenLoading from './withPolicyAndFullscreenLoading';
import WorkspaceMenuItemHighlight from './WorkspaceMenuItemHighlight';

type WorkspaceInitialPageProps = WithPolicyAndFullscreenLoadingProps & PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.INITIAL>;

function dismissError(policyID: string | undefined, pendingAction: PendingAction | undefined) {
    if (!policyID || pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) {
        goBackFromInvalidPolicy();
        if (policyID) {
            removeWorkspace(policyID);
        }
    } else {
        clearErrors(policyID);
    }
}

function WorkspaceInitialPage({policyDraft, policy: policyProp, route}: WorkspaceInitialPageProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const tabRootScreenWrapperProps = useTabRootScreenWrapperProps(NAVIGATION_TABS.WORKSPACES);
    const tabRootScrollProps = useTabRootScrollProps(styles.flexColumn);
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const menuItemWrapperStyle = styles.sectionMenuItem(shouldUseNarrowLayout);
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {isBetaEnabled} = usePermissions();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();

    const isFocused = useIsFocused();
    const isWorkspacesTabFocused = useIsWorkspacesTabFocused();
    const activeRoute = useNavigationState((state) => findFocusedRoute(state)?.name);
    const waitForNavigate = useWaitForNavigation();
    const {singleExecution} = useSingleExecution();
    const wasRendered = useRef(false);

    const [currentUserLogin] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const policy = policyDraft?.id ? policyDraft : policyProp;
    const policyID = policy?.id;
    const routePolicyID = route.params?.policyID;

    const [connectionSyncProgress] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policyID}`);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${routePolicyID}`);
    const [hasMerchantRuleErrors] = useOnyx(ONYXKEYS.COLLECTION.RULE, {selector: createHasExpenseDefaultRuleErrorsSelector(policyID)});
    const workspaceAccountID = useWorkspaceAccountID(policyID);
    const {shouldShowEnterCredentialsError} = useGetReceiptPartnersIntegrationData(policyID);
    const {shouldShowRbrForWorkspaceAccountID} = useCardFeedErrors();
    const hasApprovalWorkflowWithNonMemberApprover = useHasApprovalWorkflowWithNonMemberApprover(policyID);
    const expensifyIcons = useMemoizedLazyExpensifyIcons([
        'Building',
        'CalendarSolid',
        'Car',
        'Coins',
        'CreditCard',
        'Document',
        'ExpensifyAppIcon',
        'ExpensifyCard',
        'Folder',
        'Gear',
        'Hashtag',
        'InvoiceGeneric',
        'Receipt',
        'Briefcase',
        'Sync',
        'Connect',
        'Tag',
        'Users',
        'Workflows',
        'LuggageWithLines',
        'Clock',
        'Bolt',
        'Bot',
        'UserPlus',
    ]);

    const policyName = policy?.name ?? '';
    const hasPolicyCreationError = policy?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD && !isEmptyObject(policy.errors);
    const shouldShowRBR = shouldShowRbrForWorkspaceAccountID[workspaceAccountID];

    const prevPendingFields = usePrevious(policy?.pendingFields);

    const prevPolicy = usePrevious(policy);
    const shouldShowPolicy = checkIfShouldShowPolicy(policy, true, currentUserLogin, true);
    const isPendingDelete = isPendingDeletePolicy(policy);
    const prevIsPendingDelete = isPendingDeletePolicy(prevPolicy);
    // While the policy is being fetched (e.g., right after joinAccessiblePolicy), the role is not yet populated,
    // so checkIfShouldShowPolicy returns false. Suppress NotFound during this loading window.
    const computedShouldShowNotFoundPage = isWorkspacesTabFocused && !shouldShowPolicy && !policy?.isLoading && (!isPendingDelete || prevIsPendingDelete);
    // Latch to true: once the not-found state is detected, keep showing it so the normal
    // workspace content doesn't flash during the exit animation when navigation state
    // changes (e.g., isWorkspacesTabFocused becomes false after StackActions.pop()).
    const prevShouldShowNotFoundPage = usePrevious(computedShouldShowNotFoundPage);
    const shouldShowNotFoundPage = computedShouldShowNotFoundPage || !!prevShouldShowNotFoundPage;
    const fetchPolicyData = () => {
        if (policyDraft?.id || !isFocused || !routePolicyID) {
            return;
        }
        openPolicyInitialPage(routePolicyID);
        // Deliberately not `useRulesPrefetch`, which fetches once per session for screens that only need a count.
        // Opening a workspace is the point at which its rules have to be current, including after a reconnect.
        getPolicyRules(routePolicyID);
    };
    useNetwork({onReconnect: fetchPolicyData});
    useFocusEffect(
        useCallback(() => {
            fetchPolicyData();
        }, [fetchPolicyData]),
    );

    // Navigate away when workspace is deleted
    useEffect(() => {
        if (!isFocused || isEmptyObject(prevPolicy) || prevIsPendingDelete || !isPendingDelete) {
            return;
        }
        goBackFromInvalidPolicy();
    }, [isFocused, isPendingDelete, policy, prevIsPendingDelete, prevPolicy]);

    // The Vendors row gate below reads policy.connections (via hasVendorFeature and
    // isMatchingVendorListLoaded), which is empty on a non-active workspace until a page
    // requiring connections is opened. Prefetch it here, gated on read-access. It can't be
    // narrowed to vendor-capable workspaces because that answer lives in the very data being
    // fetched. The hook already skips the fetch when the app is offline, when the workspace has
    // no accounting connection, and when the data has already been fetched.
    const canReadVendors = canMemberRead(policy, currentUserLogin ?? '', CONST.POLICY.POLICY_FEATURE.VENDORS);
    usePolicyConnectionsPrefetch(policy, canReadVendors);

    // Agents errors can only exist on manageable agents
    const {manageableWorkspaceAgents} = useWorkspaceAgents(policy);
    const hasAgentErrors = hasAgentErrorsSelector(manageableWorkspaceAgents);

    const shouldShowNewRolesBadge = useShouldShowNewWorkspaceRolesPromotion(policy);
    const workspaceMenuItems = getWorkspaceMenuItems({
        policy,
        policyID,
        currentUserLogin: currentUserLogin ?? undefined,
        currentUserPersonalDetails,
        icons: expensifyIcons,
        isConnectionInProgress: isConnectionInProgress(connectionSyncProgress, policy),
        policyCategories,
        hasAgentErrors,
        hasMerchantRuleErrors,
        previousPendingFields: prevPendingFields,
        shouldShowEnterCredentialsError,
        shouldShowRBR,
        hasApprovalWorkflowWithNonMemberApprover,
        isVendorMatchingBetaEnabled: isBetaEnabled(CONST.BETAS.VENDOR_MATCHING),
        shouldShowNewRolesBadge,
        convertToDisplayString,
    }).map((item) => ({
        ...item,
        action: singleExecution(waitForNavigate(() => Navigation.navigate(item.getRoute()))),
    }));
    // Rows arrive ordered by section, so consecutive rows that share a title form one section. A section with no visible row never gets a title.
    const workspaceMenuSections: Array<{titleKey: TranslationPaths | undefined; firstScreenName: string; items: typeof workspaceMenuItems}> = [];
    for (const item of workspaceMenuItems) {
        const lastSection = workspaceMenuSections.at(-1);
        if (lastSection && lastSection.titleKey === item.sectionTranslationKey) {
            lastSection.items.push(item);
        } else {
            workspaceMenuSections.push({titleKey: item.sectionTranslationKey, firstScreenName: item.screenName, items: [item]});
        }
    }
    const triggerScrollEvent = useScrollEventEmitter();
    const connectionsMenuItem = workspaceMenuItems.find((item) => item.screenName === SCREENS.WORKSPACE.CONNECTIONS);
    const {
        shouldShowTooltip: shouldShowConnectionsTooltip,
        hideTooltip: hideConnectionsTooltip,
        renderTooltipContent: renderConnectionsTooltip,
    } = useConnectionsMovedTooltip(
        // New workspaces never used the old integration pages, so only point this out where something is already connected.
        isWorkspacesTabFocused && !hasPolicyCreationError && (!isEmptyObject(policy?.connections) || !!policy?.receiptPartners?.uber?.enabled) && !!connectionsMenuItem,
        activeRoute,
        !!connectionsMenuItem && [connectionsMenuItem.screenName, ...(connectionsMenuItem.aliasScreenNames ?? [])].some((screenName) => screenName === activeRoute),
        isWorkspacesTabFocused,
    );
    // Close RHP if we land on a route that no longer exists in the menu
    const getItemScreenNames = (item: TupleToUnion<typeof workspaceMenuItems>) => [item.screenName, ...(item.aliasScreenNames ?? [])];
    const canAccessRoute =
        activeRoute && (workspaceMenuItems.some((item) => getItemScreenNames(item).some((screenName) => screenName === activeRoute)) || activeRoute === SCREENS.WORKSPACE.INITIAL);
    useEffect(() => {
        if (!shouldShowNotFoundPage && canAccessRoute) {
            return;
        }
        if (wasRendered.current) {
            return;
        }
        wasRendered.current = true;
        Navigation.isNavigationReady().then(() => {
            Navigation.closeRHPFlow();
        });
    }, [canAccessRoute, shouldShowNotFoundPage]);

    // When this page is revealed from under the RHP during workspace creation (#90985), the RHP
    // slide-out is held until the page has painted. Signal readiness from the first non-empty layout
    // of the actual content (not the navigator container, which lays out at full height before this
    // lazy page mounts) and defer one frame so paint completes before the RHP slides away.
    // notifyRevealUnderRHPReady is a no-op unless a reveal is pending, so this costs nothing on
    // normal navigation.
    const hasReportedRevealReadinessRef = useRef(false);
    const handleRevealContentLayout = (event: LayoutChangeEvent) => {
        if (hasReportedRevealReadinessRef.current || event.nativeEvent.layout.height === 0) {
            return;
        }
        hasReportedRevealReadinessRef.current = true;
        requestAnimationFrame(() => WorkspaceCreationReveal.notifyRevealUnderRHPReady());
    };

    const avatarContainerStyles = [StyleUtils.getWidthAndHeightStyle(StyleUtils.getAvatarSize(CONST.AVATAR_SIZE.SMALL)), styles.mr3];

    return (
        <ScreenWrapper
            testID="WorkspaceInitialPage"
            enableEdgeToEdgeBottomSafeAreaPadding={false}
            {...tabRootScreenWrapperProps}
        >
            <FullPageNotFoundView
                onBackButtonPress={goBackFromWorkspaceSettingPages}
                onLinkPress={Navigation.goBackToHome}
                shouldShow={shouldShowNotFoundPage}
                subtitleKey={shouldShowPolicy ? 'workspace.common.notAuthorized' : undefined}
                addBottomSafeAreaPadding
                shouldForceFullScreen
                shouldDisplaySearchRouter
            >
                <Header>
                    <Header.BackButton onPress={() => Navigation.goBack(route.params?.backTo ?? ROUTES.WORKSPACES_LIST.route)} />
                    {policy ? (
                        <WorkspaceAvatar
                            containerStyles={avatarContainerStyles}
                            size={CONST.AVATAR_SIZE.SMALL}
                            source={policy.avatarURL ?? ''}
                            name={policy.name ?? ''}
                            avatarID={policy.id ?? CONST.DEFAULT_NUMBER_ID}
                        />
                    ) : (
                        <UserAvatar
                            containerStyles={avatarContainerStyles}
                            size={CONST.AVATAR_SIZE.SMALL}
                            source={expensifyIcons.ExpensifyAppIcon}
                            accountID={CONST.DEFAULT_NUMBER_ID}
                        />
                    )}
                    <Header.Title
                        shouldShowTooltip
                        title={policyName}
                        titleStyles={[styles.textHeadlineH2, styles.noWrap]}
                    />
                    {shouldUseNarrowLayout && <SidePanelButton />}
                    <AccountAvatarButton />
                </Header>

                <ScrollView
                    {...tabRootScrollProps}
                    onScroll={triggerScrollEvent}
                    scrollEventThrottle={CONST.TIMING.MIN_SMOOTH_SCROLL_EVENT_THROTTLE}
                >
                    <OfflineWithFeedback
                        pendingAction={policy?.pendingAction}
                        onClose={() => dismissError(policyID, policy?.pendingAction)}
                        errors={policy?.errors}
                        errorRowStyles={[styles.ph5, styles.pv2]}
                        shouldDisableStrikeThrough={false}
                        shouldHideOnDelete={false}
                        shouldShowErrorMessages={false}
                    >
                        <View
                            style={[styles.pb4, styles.mh3, styles.mt3, styles.gap4]}
                            onLayout={handleRevealContentLayout}
                        >
                            {workspaceMenuSections.map((section) => (
                                <View key={section.firstScreenName}>
                                    {!!section.titleKey && (
                                        <NavigationSectionHeader>
                                            <NavigationSectionHeader.Title>{translate(section.titleKey)}</NavigationSectionHeader.Title>
                                        </NavigationSectionHeader>
                                    )}
                                    {section.items.map((item) => {
                                        const isConnectionsItem = item.screenName === SCREENS.WORKSPACE.CONNECTIONS;
                                        const isItemFocused = getItemScreenNames(item).some((screenName) => activeRoute?.startsWith(screenName));
                                        const badgeText = item.badgeTranslationKey ? translate(item.badgeTranslationKey) : item.badgeText;
                                        const onPress = () => {
                                            if (isConnectionsItem) {
                                                hideConnectionsTooltip();
                                            }
                                            item.action();
                                        };
                                        return (
                                            <WorkspaceMenuItemHighlight
                                                key={item.translationKey}
                                                isHighlighted={!!item?.highlighted}
                                            >
                                                <EducationalTooltip
                                                    shouldRender={isConnectionsItem && shouldShowConnectionsTooltip}
                                                    renderTooltipContent={renderConnectionsTooltip}
                                                    wrapperStyle={styles.productTrainingTooltipWrapper}
                                                    anchorAlignment={{horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT, vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP}}
                                                    onTooltipPress={onPress}
                                                    // The workspace menu is the sidebar, which isn't the navigation-focused screen on wide layouts.
                                                    shouldHideOnNavigate={false}
                                                    shouldHideOnScroll
                                                    shouldCheckVisibilityOnFirstDisplay={shouldUseNarrowLayout}
                                                >
                                                    {/* The tooltip measures its child with onLayout, which the row does not take */}
                                                    <View>
                                                        <MenuItem.Root
                                                            isDisabled={hasPolicyCreationError}
                                                            isFocused={isItemFocused}
                                                            onPress={onPress}
                                                            linkRoute={item.getRoute()}
                                                            role={CONST.ROLE.TAB}
                                                            sentryLabel={item.sentryLabel}
                                                            style={menuItemWrapperStyle}
                                                        >
                                                            <MenuItem.Row>
                                                                <MenuItem.Leading>
                                                                    <MenuItem.Icon src={item.icon} />
                                                                </MenuItem.Leading>
                                                                <MenuItem.Content>
                                                                    <SidebarRowTitle>{translate(item.translationKey)}</SidebarRowTitle>
                                                                </MenuItem.Content>
                                                                {(!!badgeText || !!item.brickRoadIndicator) && (
                                                                    <MenuItem.Trailing>
                                                                        {!!badgeText && (
                                                                            <SidebarRowBadge
                                                                                text={badgeText}
                                                                                success={item.isBadgeSuccess}
                                                                            />
                                                                        )}
                                                                        {!!item.brickRoadIndicator && <MenuItem.BrickRoadIndicator status={item.brickRoadIndicator} />}
                                                                    </MenuItem.Trailing>
                                                                )}
                                                            </MenuItem.Row>
                                                        </MenuItem.Root>
                                                    </View>
                                                </EducationalTooltip>
                                            </WorkspaceMenuItemHighlight>
                                        );
                                    })}
                                </View>
                            ))}
                        </View>
                    </OfflineWithFeedback>
                </ScrollView>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default withPolicyAndFullscreenLoading(WorkspaceInitialPage);
export {WorkspaceInitialPage};
