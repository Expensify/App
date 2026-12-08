import useShouldUseFlatNavigationBar from '@components/Navigation/FlatNavigationBar/useShouldUseFlatNavigationBar';
import NAVIGATION_TABS from '@components/Navigation/NavigationTabBar/NAVIGATION_TABS';
import QuickCreationActionsBar from '@components/Navigation/QuickCreationActionsBar';
import useTabRootScreenWrapperProps from '@components/Navigation/TabBarBottomContent/useTabRootScreenWrapperProps';
import useTabRootScrollProps from '@components/Navigation/TabBarBottomContent/useTabRootScrollProps';
import TopBar from '@components/Navigation/TopBar';
import ReceiptScanDropZone from '@components/ReceiptScanDropZone';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';

import useDocumentTitle from '@hooks/useDocumentTitle';
import {useAppLoadSkeletonVisibility} from '@hooks/useInFlightRequests';
import useIsMobileWebLandscape from '@hooks/useIsMobileWebLandscape';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useScrollEventEmitter from '@hooks/useScrollEventEmitter';
import useThemeStyles from '@hooks/useThemeStyles';

import openHomePage from '@libs/actions/HomePage';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ComponentRef} from 'react';

import {PortalHost} from '@gorhom/portal';
import {useFocusEffect} from '@react-navigation/native';
import {useRef, useState} from 'react';
import {View} from 'react-native';

import EarlyRenewalOfferSection from './EarlyRenewalOfferSection';
import ForYouSection from './ForYouSection';
import FreeTrialSection from './FreeTrialSection';
import GettingStartedSection from './GettingStartedSection';
import {HomePageSkeletonRowCards, HomePageSkeletonSpinnerCard} from './HomePageSkeleton';
import InsightsSection from './InsightsSection';
import RecentlyAddedSection from './RecentlyAddedSection';
import SuggestedSection from './SuggestedSection';
import UpcomingTravelSection from './UpcomingTravelSection';
import YourSpendSection from './YourSpendSection';

const LEFT_COLUMN_TEST_ID = 'homePageLeftColumn';
const RIGHT_COLUMN_TEST_ID = 'homePageRightColumn';

function HomePage() {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const shouldUseFlatNavigationBar = useShouldUseFlatNavigationBar();
    const shouldScrollMainHeader = useIsMobileWebLandscape();
    const styles = useThemeStyles();
    const {pageGutter} = useLayoutSpacing();
    const tabRootScreenWrapperProps = useTabRootScreenWrapperProps(NAVIGATION_TABS.HOME);
    const tabRootScrollProps = useTabRootScrollProps([styles.homePageContentContainer, !shouldScrollMainHeader && pageGutter], {
        hasBottomSafeAreaPadding: true,
        hasOfflineIndicatorPadding: true,
    });
    const {translate} = useLocalize();
    const triggerScrollEvent = useScrollEventEmitter();
    useDocumentTitle(translate('common.home'));
    const {isOffline} = useNetwork({onReconnect: openHomePage});
    const [isLoadingApp = true] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    const [isLoadingReportData = false] = useOnyx(ONYXKEYS.IS_LOADING_REPORT_DATA);
    // Offline the underlying commands never send, so the loading flags can stay true forever. Match useLoadingBarVisibility and hide the bar when offline.
    const isForYouLoading = !isOffline && !!(isLoadingApp || isLoadingReportData);
    const shouldShowHomeSkeleton = useAppLoadSkeletonVisibility();
    const receiptDropTargetRef = useRef<ComponentRef<typeof View>>(null);

    useFocusEffect(() => {
        openHomePage();
    });

    // Owned here (above the narrow/wide layout branch) so the Concierge "+" menu survives the ForYouSection remount that
    // happens on breakpoint change, converting between anchored popover and bottom-docked modal instead of vanishing.
    const [isConciergeMenuVisible, setIsConciergeMenuVisible] = useState(false);

    // Suggested takes the place of Getting started, so it waits until that section reports it is hidden
    const [isGettingStartedVisible, setIsGettingStartedVisible] = useState<boolean>();

    // Held at the same array index in both states, and keyed so the match never depends on that index holding:
    // a match that costs it a move relocates the host node, which blurs a focused Concierge input.
    const forYouSection = (
        <ForYouSection
            key="forYouSection"
            isInitialLoad={shouldShowHomeSkeleton}
            isConciergeMenuVisible={isConciergeMenuVisible}
            setIsConciergeMenuVisible={setIsConciergeMenuVisible}
        />
    );

    // Sections handle their own visibility and may render nothing. The skeleton fills these same slots rather
    // than replacing the whole layout, which would unmount the Concierge card and interrupt anyone typing in it.
    const homeLayout = shouldUseNarrowLayout ? (
        <>
            {/* These occupy slots whether or not they render, so the card below keeps its index across the swap. */}
            {shouldShowHomeSkeleton ? null : <EarlyRenewalOfferSection />}
            {shouldShowHomeSkeleton ? null : <FreeTrialSection />}
            {forYouSection}
            {shouldShowHomeSkeleton ? (
                <>
                    <HomePageSkeletonSpinnerCard />
                    <HomePageSkeletonRowCards />
                </>
            ) : (
                <>
                    <GettingStartedSection onVisibilityChange={setIsGettingStartedVisible} />
                    <SuggestedSection isGettingStartedVisible={isGettingStartedVisible} />
                    <UpcomingTravelSection />
                    <YourSpendSection />
                    <RecentlyAddedSection />
                    <InsightsSection />
                </>
            )}
        </>
    ) : (
        <>
            <View
                testID={LEFT_COLUMN_TEST_ID}
                style={styles.homePageLeftColumn}
            >
                {forYouSection}
                {shouldShowHomeSkeleton ? (
                    <HomePageSkeletonSpinnerCard />
                ) : (
                    <>
                        <GettingStartedSection onVisibilityChange={setIsGettingStartedVisible} />
                        <InsightsSection />
                    </>
                )}
            </View>
            <View
                testID={RIGHT_COLUMN_TEST_ID}
                style={styles.homePageRightColumn}
            >
                {shouldShowHomeSkeleton ? (
                    <HomePageSkeletonRowCards />
                ) : (
                    <>
                        <EarlyRenewalOfferSection />
                        <FreeTrialSection />
                        <SuggestedSection isGettingStartedVisible={isGettingStartedVisible} />
                        <YourSpendSection />
                        <RecentlyAddedSection />
                        <UpcomingTravelSection />
                    </>
                )}
            </View>
        </>
    );

    const topBar = (
        <TopBar
            breadcrumbLabel={translate('common.home')}
            shouldShowLoadingBar={isForYouLoading}
            shouldDisplayHelpButton
        />
    );

    return (
        <View
            ref={receiptDropTargetRef}
            style={styles.flex1}
        >
            <ReceiptScanDropZone
                dropZoneRef={receiptDropTargetRef}
                dropWrapperStyle={shouldUseNarrowLayout ? {marginBottom: variables.bottomTabHeight} : undefined}
            >
                <ScreenWrapper
                    shouldEnablePickerAvoiding={false}
                    shouldShowOfflineIndicatorInWideScreen
                    testID="HomePage"
                    enableEdgeToEdgeBottomSafeAreaPadding={false}
                    {...tabRootScreenWrapperProps}
                >
                    {!shouldScrollMainHeader && topBar}
                    <ScrollView
                        style={styles.homePageScrollView}
                        {...tabRootScrollProps}
                        onScroll={triggerScrollEvent}
                        scrollEventThrottle={CONST.TIMING.MIN_SMOOTH_SCROLL_EVENT_THROTTLE}
                        addBottomSafeAreaPadding
                        keyboardShouldPersistTaps="handled"
                    >
                        {shouldScrollMainHeader && topBar}
                        {!shouldUseNarrowLayout && !shouldUseFlatNavigationBar && (
                            <View style={styles.centeredContentWidthLimiter}>
                                <QuickCreationActionsBar />
                            </View>
                        )}
                        <View style={[styles.homePageMainLayout(shouldUseNarrowLayout), shouldScrollMainHeader && pageGutter]}>{homeLayout}</View>
                    </ScrollView>
                    <PortalHost name="suggestions" />
                </ScreenWrapper>
            </ReceiptScanDropZone>
        </View>
    );
}

export default HomePage;
export {LEFT_COLUMN_TEST_ID, RIGHT_COLUMN_TEST_ID};
