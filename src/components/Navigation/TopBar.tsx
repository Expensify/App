import EnvironmentBadge from '@components/EnvironmentBadge';
import LoadingBar from '@components/LoadingBar';
import {PressableWithoutFeedback} from '@components/Pressable';
import SearchButton from '@components/Search/SearchRouter/SearchButton';
import SidePanelButton from '@components/SidePanel/SidePanelButton';
import Text from '@components/Text';
import {useWideRHPState} from '@components/WideRHPContextProvider';

import useContentHeaderHeight from '@hooks/useContentHeaderHeight';
import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';
import useTopInsetHeaderStyle from '@hooks/useTopInsetHeaderStyle';

import SignInButton from '@pages/inbox/sidebar/SignInButton';

import {isAnonymousUser as isAnonymousUserUtil} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Session} from '@src/types/onyx';

import type {StyleProp, ViewStyle} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';
import type {AnimatedStyle} from 'react-native-reanimated';

import React from 'react';
import {Keyboard, View} from 'react-native';
import Animated from 'react-native-reanimated';

import AccountAvatarButton from './AccountAvatarButton';
import useShouldUseFlatNavigationBar from './FlatNavigationBar/useShouldUseFlatNavigationBar';

type TopBarRootProps = {
    shouldShowLoadingBar?: boolean;
    children: React.ReactNode;
};

type TopBarBreadcrumbProps = {
    children: React.ReactNode;
    animatedStyle?: StyleProp<AnimatedStyle<ViewStyle>>;
};

type TopBarTitleProps = {
    children: string;
};

type TopBarActionsProps = {
    shouldDisplaySearch?: boolean;
    shouldDisplayHelpButton?: boolean;
    cancelSearch?: () => void;
    children?: React.ReactNode;
};

type TopBarProps = Omit<TopBarRootProps, 'children'> &
    Omit<TopBarActionsProps, 'children'> & {
        breadcrumbLabel: string;
        children?: React.ReactNode;
        breadcrumbAnimatedStyle?: StyleProp<AnimatedStyle<ViewStyle>>;
    };

const authTokenTypeSelector = (session: OnyxEntry<Session>) => session && {authTokenType: session.authTokenType};

/** The bar itself, without its content. Reach for it over the `TopBar` preset when the title is more than a label. */
function TopBarRoot({shouldShowLoadingBar, children}: TopBarRootProps) {
    const styles = useThemeStyles();
    const isInLandscapeMode = useIsInLandscapeMode();
    const {contentHeaderHeightStyle} = useContentHeaderHeight();
    const headerStyle = [styles.w100, styles.zIndex10];
    const topInsetHeaderStyle = useTopInsetHeaderStyle(headerStyle);
    const {wideRHPRouteKeys} = useWideRHPState();
    const isWideRHPVisible = !!wideRHPRouteKeys.length;

    return (
        <View style={[headerStyle, topInsetHeaderStyle]}>
            <View
                style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween, styles.ml5, styles.mr3, contentHeaderHeightStyle]}
                dataSet={{dragArea: true}}
                onTouchStart={isInLandscapeMode ? () => Keyboard.dismiss() : undefined}
            >
                {children}
            </View>
            <LoadingBar shouldShow={!isWideRHPVisible && !!shouldShowLoadingBar} />
        </View>
    );
}

function TopBarBreadcrumb({children, animatedStyle}: TopBarBreadcrumbProps) {
    const styles = useThemeStyles();
    const shouldUseFlatNavigationBar = useShouldUseFlatNavigationBar();

    return (
        <View style={[styles.flex1, styles.flexRow, styles.alignItemsCenter, styles.pr2]}>
            <Animated.View style={[styles.flex1, styles.flexRow, styles.alignItemsCenter, animatedStyle]}>
                {children}
                {!shouldUseFlatNavigationBar && <EnvironmentBadge />}
            </Animated.View>
        </View>
    );
}

function TopBarTitle({children}: TopBarTitleProps) {
    const styles = useThemeStyles();

    return (
        <Text
            numberOfLines={1}
            style={[styles.flexShrink1, styles.topBarLabel]}
            accessibilityRole={CONST.ROLE.HEADER}
        >
            {children}
        </Text>
    );
}

/** The buttons after the title. `children` come first. */
function TopBarActions({shouldDisplaySearch = true, shouldDisplayHelpButton = false, cancelSearch, children}: TopBarActionsProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const isAnonymousUser = isAnonymousUserUtil(session);
    const {isBetaEnabled} = usePermissions();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const shouldShowConciergeButton = shouldUseNarrowLayout && isBetaEnabled(CONST.BETAS.FLAT_NAV);

    const displaySignIn = isAnonymousUser;
    const displaySearch = !isAnonymousUser && shouldDisplaySearch;

    return (
        <>
            {children}
            {displaySignIn && <SignInButton />}
            {!!cancelSearch && (
                <PressableWithoutFeedback
                    accessibilityLabel={translate('common.cancel')}
                    style={styles.textBlue}
                    sentryLabel={CONST.SENTRY_LABEL.TOP_BAR.CANCEL_BUTTON}
                    onPress={() => {
                        cancelSearch();
                    }}
                >
                    <Text style={[styles.textBlue]}>{translate('common.cancel')}</Text>
                </PressableWithoutFeedback>
            )}
            {displaySearch && <SearchButton />}
            {(shouldDisplayHelpButton || shouldShowConciergeButton) && <SidePanelButton />}
            <AccountAvatarButton />
        </>
    );
}

function TopBarPreset({breadcrumbLabel, shouldDisplaySearch, shouldDisplayHelpButton, cancelSearch, shouldShowLoadingBar, children, breadcrumbAnimatedStyle}: TopBarProps) {
    return (
        <TopBarRoot shouldShowLoadingBar={shouldShowLoadingBar}>
            <TopBarBreadcrumb animatedStyle={breadcrumbAnimatedStyle}>
                <TopBarTitle>{breadcrumbLabel}</TopBarTitle>
            </TopBarBreadcrumb>
            <TopBarActions
                shouldDisplaySearch={shouldDisplaySearch}
                shouldDisplayHelpButton={shouldDisplayHelpButton}
                cancelSearch={cancelSearch}
            >
                {children}
            </TopBarActions>
        </TopBarRoot>
    );
}

const TopBar = Object.assign(TopBarPreset, {Root: TopBarRoot, Breadcrumb: TopBarBreadcrumb, Title: TopBarTitle, Actions: TopBarActions});

export type {TopBarProps};

export default TopBar;
