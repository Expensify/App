import DebugTabViewPlaceholder from '@components/Navigation/DebugTabViewPlaceholder';
import NAVIGATION_TABS from '@components/Navigation/NavigationTabBar/NAVIGATION_TABS';
import useTabRootScreenWrapperProps from '@components/Navigation/TabBarBottomContent/useTabRootScreenWrapperProps';
import TopBarWithLoadingBar from '@components/Navigation/TopBarWithLoadingBar';
import OptionsListSkeletonView from '@components/OptionsListSkeletonView';
import ScreenWrapper from '@components/ScreenWrapper';
import useTabSwipeProgress from '@components/TabSwipeArea/useTabSwipeProgress';

import {useAppLoadSkeletonState} from '@hooks/useInFlightRequests';
import useIsMobileWebLandscape from '@hooks/useIsMobileWebLandscape';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import {isMobile} from '@libs/Browser';
import {getSpan} from '@libs/telemetry/activeSpans';

import CONST from '@src/CONST';

import React, {useEffect} from 'react';
import {View} from 'react-native';

import InboxTabSelector from './InboxTabSelector';
import SidebarLinksData from './SidebarLinksData';

function BaseSidebarScreen() {
    const styles = useThemeStyles();
    const tabRootScreenWrapperProps = useTabRootScreenWrapperProps(NAVIGATION_TABS.INBOX);
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const shouldScrollMainHeader = useIsMobileWebLandscape();
    const shouldShowSkeleton = useAppLoadSkeletonState();
    const swipeProgress = useTabSwipeProgress();

    // Tag an in-flight inbox-tab navigation span when the app-loading skeleton is shown instead of the
    // report list, so durations that include the openApp wait can be queried separately in Sentry.
    useEffect(() => {
        if (!shouldShowSkeleton) {
            return;
        }
        getSpan(CONST.TELEMETRY.SPAN_NAVIGATE_TO_INBOX_TAB)?.setAttribute(CONST.TELEMETRY.ATTRIBUTE_SKELETON_SHOWN, true);
    }, [shouldShowSkeleton]);

    const header = (
        <>
            <TopBarWithLoadingBar
                breadcrumbLabel={translate('common.inbox')}
                shouldDisplaySearch={shouldUseNarrowLayout}
                shouldDisplayHelpButton={shouldUseNarrowLayout}
            />
            {!shouldShowSkeleton && <InboxTabSelector swipeProgress={swipeProgress} />}
        </>
    );

    const shouldRenderHeaderInList = shouldScrollMainHeader && !shouldShowSkeleton;

    return (
        <ScreenWrapper
            shouldEnableKeyboardAvoidingView={false}
            style={[styles.sidebar, isMobile() ? styles.userSelectNone : {}]}
            testID={CONST.TEST_ID.BASE_SIDEBAR_SCREEN}
            {...tabRootScreenWrapperProps}
        >
            {({insets}) => (
                <>
                    {!shouldRenderHeaderInList && header}
                    <View style={[styles.flex1]}>
                        {shouldShowSkeleton ? (
                            <OptionsListSkeletonView shouldAnimate />
                        ) : (
                            <SidebarLinksData
                                insets={insets}
                                swipeProgress={swipeProgress}
                                listHeaderComponent={shouldRenderHeaderInList ? header : undefined}
                            />
                        )}
                    </View>
                    <DebugTabViewPlaceholder selectedTab={NAVIGATION_TABS.INBOX} />
                </>
            )}
        </ScreenWrapper>
    );
}

export default BaseSidebarScreen;
