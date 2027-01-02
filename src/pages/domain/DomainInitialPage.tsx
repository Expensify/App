import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItem from '@components/MenuItem';
import AccountAvatarButton from '@components/Navigation/AccountAvatarButton';
import NAVIGATION_TABS from '@components/Navigation/NavigationTabBar/NAVIGATION_TABS';
import SidebarRowTitle from '@components/Navigation/SidebarRow/SidebarRowTitle';
import useTabRootScreenWrapperProps from '@components/Navigation/TabBarBottomContent/useTabRootScreenWrapperProps';
import useTabRootScrollProps from '@components/Navigation/TabBarBottomContent/useTabRootScrollProps';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import SidePanelButton from '@components/SidePanel/SidePanelButton';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDocumentTitle from '@hooks/useDocumentTitle';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePendingAccountMergeApprovals from '@hooks/usePendingAccountMergeApprovals';
import usePermissions from '@hooks/usePermissions';
import usePrevious from '@hooks/usePrevious';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSingleExecution from '@hooks/useSingleExecution';
import useThemeStyles from '@hooks/useThemeStyles';
import useWaitForNavigation from '@hooks/useWaitForNavigation';

import {clearStaleAdminshipRequesterErrors, openDomainPage} from '@libs/actions/Domain';
import {getStaleAdminshipRequesterErrorAccountIDs, hasPendingDomainAdminRequestsToReview} from '@libs/DomainUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';

import type {DomainSplitNavigatorParamList} from '@navigation/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {isAdminSelector, pendingAdminRequesterAccountIDsSelector, reviewableMergeRequestIDsSelector} from '@src/selectors/Domain';

import {findFocusedRoute, useNavigationState} from '@react-navigation/native';
import {Str} from 'expensify-common';
import React, {useEffect} from 'react';
import {View} from 'react-native';

import getDomainMenuItems, {DOMAIN_MENU_ICON_NAMES} from './getDomainMenuItems';

type DomainInitialPageProps = PlatformStackScreenProps<DomainSplitNavigatorParamList, typeof SCREENS.DOMAIN.INITIAL>;

function DomainInitialPage({route}: DomainInitialPageProps) {
    const icons = useMemoizedLazyExpensifyIcons(DOMAIN_MENU_ICON_NAMES);
    const styles = useThemeStyles();
    const tabRootScreenWrapperProps = useTabRootScreenWrapperProps(NAVIGATION_TABS.WORKSPACES);
    const tabRootScrollProps = useTabRootScrollProps(styles.flexColumn);
    const waitForNavigate = useWaitForNavigation();
    const {singleExecution} = useSingleExecution();
    const activeRoute = useNavigationState((state) => findFocusedRoute(state)?.name);
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const menuItemWrapperStyle = styles.sectionMenuItem(shouldUseNarrowLayout);
    const {translate} = useLocalize();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const domainAccountID = route.params?.domainAccountID;
    const [domain] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`);
    const domainName = domain?.email ? Str.extractEmailDomain(domain.email) : undefined;
    useDocumentTitle(domainName ?? '');
    const isAdmin = isAdminSelector(currentUserAccountID)(domain);
    const [domainErrors] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`);
    const [domainPendingActions] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`);
    const {isBetaEnabled} = usePermissions();
    const canUseMergeDomainAccounts = isBetaEnabled(CONST.BETAS.MERGE_DOMAIN_ACCOUNTS);
    const {domainAccountIDs: pendingAccountMergeDomainAccountIDs} = usePendingAccountMergeApprovals();
    const [reviewableMergeRequestIDs] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUESTS_TO_REVIEW}${domainAccountID}`, {selector: reviewableMergeRequestIDsSelector});
    const requesterAccountIDs = pendingAdminRequesterAccountIDsSelector(domain);
    const previousRequesterAccountIDs = usePrevious(requesterAccountIDs);
    const hasPendingAdminRequests = hasPendingDomainAdminRequestsToReview(domain, currentUserAccountID, domainPendingActions);

    useEffect(() => {
        clearStaleAdminshipRequesterErrors(domainAccountID, getStaleAdminshipRequesterErrorAccountIDs(previousRequesterAccountIDs, requesterAccountIDs, domainErrors));
    }, [domainAccountID, previousRequesterAccountIDs, requesterAccountIDs, domainErrors]);

    const domainMenuItems = getDomainMenuItems({
        domainAccountID,
        domainErrors,
        hasPendingAdminRequests,
        hasPendingMergeRequests: pendingAccountMergeDomainAccountIDs.includes(Number(domainAccountID)),
        domain,
        reviewableMergeRequestIDs: canUseMergeDomainAccounts ? reviewableMergeRequestIDs : undefined,
        icons,
    }).map((item) => ({
        ...item,
        action: singleExecution(waitForNavigate(() => Navigation.navigate(item.route))),
    }));

    const fetchDomainData = () => {
        if (!domainAccountID) {
            return;
        }
        openDomainPage(domainAccountID);
    };

    useEffect(() => {
        fetchDomainData();
    }, [fetchDomainData]);

    useNetwork({onReconnect: fetchDomainData});

    useEffect(() => {
        if (domain && isAdmin) {
            return;
        }

        Navigation.goBack(ROUTES.DOMAINS_LIST.route);
    }, [domain, isAdmin]);

    return (
        <ScreenWrapper
            testID="DomainInitialPage"
            enableEdgeToEdgeBottomSafeAreaPadding={false}
            {...tabRootScreenWrapperProps}
        >
            <FullPageNotFoundView
                onBackButtonPress={() => Navigation.dismissModal()}
                onLinkPress={Navigation.goBackToHome}
                shouldShow={!domain || !isAdmin}
                addBottomSafeAreaPadding
                shouldForceFullScreen
                shouldDisplaySearchRouter
            >
                <HeaderWithBackButtonAndTitle
                    title={domainName ?? ''}
                    titleStyles={styles.textHeadlineH2}
                    onBackButtonPress={() => Navigation.goBack(ROUTES.DOMAINS_LIST.route)}
                >
                    {shouldUseNarrowLayout && <SidePanelButton />}
                    <AccountAvatarButton />
                </HeaderWithBackButtonAndTitle>

                <ScrollView {...tabRootScrollProps}>
                    <View style={[styles.pb4, styles.mh3, styles.mt3]}>
                        {domainMenuItems.map((item) => {
                            const isItemFocused = !!(item.screenName && activeRoute?.startsWith(item.screenName));
                            return (
                                <MenuItem.Root
                                    key={item.translationKey}
                                    isFocused={isItemFocused}
                                    onPress={item.action}
                                    linkRoute={item.route}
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
                                        {!!item.brickRoadIndicator && (
                                            <MenuItem.Trailing>
                                                <MenuItem.BrickRoadIndicator status={item.brickRoadIndicator} />
                                            </MenuItem.Trailing>
                                        )}
                                    </MenuItem.Row>
                                </MenuItem.Root>
                            );
                        })}
                    </View>
                </ScrollView>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default DomainInitialPage;
