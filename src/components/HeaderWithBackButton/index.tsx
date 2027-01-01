import ActivityIndicator from '@components/ActivityIndicator';
import UserAvatar from '@components/Avatar/UserAvatar';
import WorkspaceAvatar from '@components/Avatar/WorkspaceAvatar';
import AvatarWithDisplayName from '@components/AvatarWithDisplayName';
import HeaderTitle from '@components/HeaderTitle';
import Icon from '@components/Icon';
import AccountAvatarButton from '@components/Navigation/AccountAvatarButton';
import PinButton from '@components/PinButton';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import SearchButton from '@components/Search/SearchRouter/SearchButton';
import SidePanelButton from '@components/SidePanel/SidePanelButton';
import ThreeDotsMenu from '@components/ThreeDotsMenu';
import Tooltip from '@components/Tooltip';

import useContentHeaderHeight from '@hooks/useContentHeaderHeight';
import useDialogLabelRegistration from '@hooks/useDialogLabelRegistration';
import useHeaderAvatarSize from '@hooks/useHeaderAvatarSize';
import useInitialFocusRef from '@hooks/useInitialFocusRef';
import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useThrottledButtonState from '@hooks/useThrottledButtonState';
import useTopInsetHeaderStyle from '@hooks/useTopInsetHeaderStyle';
import useVerticalBarBackButton from '@hooks/useVerticalBarBackButton';

import getButtonState from '@libs/getButtonState';
import isHTMLElement from '@libs/isHTMLElement';
import Navigation from '@libs/Navigation/Navigation';
import {getAccountIDFromAvatarID} from '@libs/UserAvatarUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';
import {Keyboard, StyleSheet, View} from 'react-native';

import type HeaderWithBackButtonProps from './types';

function HeaderWithBackButton({
    icon,
    iconFill,
    iconWidth,
    iconHeight,
    iconStyles,
    onBackButtonPress = () => Navigation.goBack(),
    onCloseButtonPress = () => Navigation.dismissModal(),
    onDownloadButtonPress = () => {},
    onRotateButtonPress = () => {},
    onThreeDotsButtonPress = () => {},
    report,
    policyAvatar,
    policyAvatarSize = CONST.AVATAR_SIZE.DEFAULT,
    titleStyles,
    shouldShowReportAvatarWithDisplay = false,
    shouldDisplayStatus,
    shouldShowBackButton = true,
    shouldShowBorderBottom = false,
    shouldShowCloseButton = false,
    shouldShowDownloadButton = false,
    isDownloading = false,
    shouldShowRotateButton = false,
    isRotating = false,
    shouldShowPinButton = false,
    shouldSetModalVisibility = true,
    shouldShowThreeDotsButton = false,
    shouldDisableThreeDotsButton = false,
    shouldUseHeadlineHeader = false,
    stepCounter,
    subtitle = '',
    title = '',
    titleColor,
    numberOfTitleLines = 1,
    threeDotsAnchorAlignment = {
        horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
        vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
    },
    threeDotsMenuItems = [],
    threeDotsMenuIcon,
    threeDotsMenuIconFill,
    shouldEnableDetailPageNavigation = false,
    children = null,
    shouldOverlayDots = false,
    shouldOverlay = false,
    shouldNavigateToTopMostReport = false,
    shouldDisplayHelpButton = false,
    shouldDisplayAccountButton = false,
    shouldDisplaySearchRouter = false,
    style,
    subTitleLink = '',
    shouldMinimizeMenuButton = false,
    openParentReportInCurrentTab = false,
    shouldSkipFocusAfterTransition = false,
}: HeaderWithBackButtonProps) {
    // Avatar-header routes skip Header, so register the dialog label here.
    useDialogLabelRegistration(shouldShowReportAvatarWithDisplay ? (report?.reportName ?? '') : '');

    const icons = useMemoizedLazyExpensifyIcons(['Download', 'Rotate', 'BackArrow', 'Close']);
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const [isDownloadButtonActive, temporarilyDisableDownloadButton] = useThrottledButtonState();
    const {translate} = useLocalize();
    const isInLandscapeMode = useIsInLandscapeMode();
    const reportAvatarSize = useHeaderAvatarSize();
    const {contentHeaderHeightStyle} = useContentHeaderHeight();
    const setBackButtonRef = useInitialFocusRef({shouldSkip: shouldSkipFocusAfterTransition});

    const pressBackButton = () => {
        if (Keyboard.isVisible()) {
            Keyboard.dismiss();
        }
        const topmostReportId = Navigation.getTopmostReportId();
        if (shouldNavigateToTopMostReport && topmostReportId) {
            Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(topmostReportId));
        } else {
            onBackButtonPress();
        }
    };
    // The vertical bar of a foldable iPhone has the back button instead.
    const isBackButtonInVerticalBar = useVerticalBarBackButton(pressBackButton, shouldShowBackButton);
    const shouldShowHeaderBackButton = shouldShowBackButton && !isBackButtonInVerticalBar;
    const headerStyle = [
        styles.headerBar,
        contentHeaderHeightStyle,
        shouldShowBorderBottom && styles.borderBottom,
        shouldShowHeaderBackButton && styles.pl2,
        shouldOverlay && StyleSheet.absoluteFill,
        style,
    ];
    const topInsetHeaderStyle = useTopInsetHeaderStyle(headerStyle);

    let middleContent;
    const stepCounterTranslation = stepCounter ? translate('stepCounter', stepCounter.step, stepCounter.total, stepCounter.text) : undefined;
    if (shouldShowReportAvatarWithDisplay) {
        middleContent = (
            <AvatarWithDisplayName
                report={report}
                size={reportAvatarSize}
                shouldDisplayStatus={shouldDisplayStatus}
                shouldEnableDetailPageNavigation={shouldEnableDetailPageNavigation}
                openParentReportInCurrentTab={openParentReportInCurrentTab}
            />
        );
    } else {
        const resolvedSubtitle = stepCounterTranslation ?? subtitle;
        middleContent = (
            <HeaderTitle
                dialogLabel={title}
                shouldSkipFocusAfterTransition={shouldSkipFocusAfterTransition}
            >
                {!!title && (
                    <HeaderTitle.Text
                        numberOfLines={numberOfTitleLines}
                        style={[titleColor ? StyleUtils.getTextColorStyle(titleColor) : {}, shouldUseHeadlineHeader && styles.textHeadlineH2, titleStyles]}
                    >
                        {title}
                    </HeaderTitle.Text>
                )}
                {!!resolvedSubtitle && <HeaderTitle.Subtitle>{resolvedSubtitle}</HeaderTitle.Subtitle>}
                {!!subTitleLink && <HeaderTitle.SubtitleLink>{subTitleLink}</HeaderTitle.SubtitleLink>}
            </HeaderTitle>
        );
    }
    let ThreeDotMenuButton;
    if (shouldShowThreeDotsButton) {
        // A single item is shown as its own button. Only a pressable item can be, and PopoverMenuItem requires a label on those.
        const singleMenuItem = threeDotsMenuItems.length === 1 && shouldMinimizeMenuButton ? threeDotsMenuItems.at(0) : undefined;
        ThreeDotMenuButton = singleMenuItem?.sentryLabel ? (
            <Tooltip text={singleMenuItem.text}>
                <PressableWithoutFeedback
                    onPress={() => singleMenuItem.onSelected?.()}
                    style={[styles.touchableButtonImage]}
                    role={CONST.ROLE.BUTTON}
                    accessibilityLabel={singleMenuItem.text}
                    sentryLabel={singleMenuItem.sentryLabel}
                >
                    <Icon
                        // Keeps `src` within the types `Icon` accepts, so an image URL string or a list of icons passes no icon. Current callers pass Expensify SVG icons.
                        src={typeof singleMenuItem.icon === 'string' || Array.isArray(singleMenuItem.icon) ? undefined : singleMenuItem.icon}
                        fill={theme.icon}
                    />
                </PressableWithoutFeedback>
            </Tooltip>
        ) : (
            <ThreeDotsMenu
                shouldSelfPosition
                icon={threeDotsMenuIcon}
                iconFill={threeDotsMenuIconFill}
                disabled={shouldDisableThreeDotsButton}
                menuItems={threeDotsMenuItems}
                onIconPress={onThreeDotsButtonPress}
                shouldOverlay={shouldOverlayDots}
                anchorAlignment={threeDotsAnchorAlignment}
                shouldSetModalVisibility={shouldSetModalVisibility}
                sentryLabel={CONST.SENTRY_LABEL.HEADER.MORE_BUTTON}
            />
        );
    } else {
        ThreeDotMenuButton = null;
    }

    return (
        <View
            style={[headerStyle, topInsetHeaderStyle]}
            onTouchStart={isInLandscapeMode ? () => Keyboard.dismiss() : undefined}
        >
            <View style={[styles.dFlex, styles.flexRow, styles.alignItemsCenter, styles.flexGrow1, styles.justifyContentBetween, styles.overflowHidden, styles.mr3]}>
                {shouldShowHeaderBackButton && (
                    <Tooltip text={translate('common.back')}>
                        <PressableWithoutFeedback
                            ref={setBackButtonRef}
                            onPress={pressBackButton}
                            style={[styles.touchableButtonImage]}
                            role={CONST.ROLE.BUTTON}
                            accessibilityLabel={translate('common.back')}
                            id={CONST.BACK_BUTTON_NATIVE_ID}
                            sentryLabel={CONST.SENTRY_LABEL.HEADER.BACK_BUTTON}
                        >
                            <Icon
                                src={icons.BackArrow}
                                fill={iconFill ?? theme.icon}
                            />
                        </PressableWithoutFeedback>
                    </Tooltip>
                )}
                {!!icon && (
                    <Icon
                        src={icon}
                        width={iconWidth ?? variables.iconHeader}
                        height={iconHeight ?? variables.iconHeader}
                        additionalStyles={[styles.mr2, iconStyles]}
                        fill={iconFill}
                    />
                )}
                {!!policyAvatar &&
                    (policyAvatar.type === CONST.ICON_TYPE_WORKSPACE ? (
                        <WorkspaceAvatar
                            containerStyles={[StyleUtils.getWidthAndHeightStyle(StyleUtils.getAvatarSize(policyAvatarSize)), styles.mr3]}
                            size={policyAvatarSize}
                            source={policyAvatar.source}
                            name={policyAvatar.name ?? ''}
                            avatarID={policyAvatar.id ?? CONST.DEFAULT_NUMBER_ID}
                        />
                    ) : (
                        <UserAvatar
                            containerStyles={[StyleUtils.getWidthAndHeightStyle(StyleUtils.getAvatarSize(policyAvatarSize)), styles.mr3]}
                            size={policyAvatarSize}
                            source={policyAvatar.source}
                            accountID={getAccountIDFromAvatarID(policyAvatar.id)}
                        />
                    ))}
                {middleContent}
                <View style={[styles.reportOptions, styles.flexRow, styles.alignItemsCenter]}>
                    <View style={[styles.pr2, styles.flexRow, styles.alignItemsCenter]}>
                        {children}
                        {shouldShowDownloadButton &&
                            (!isDownloading ? (
                                <Tooltip text={translate('common.download')}>
                                    <PressableWithoutFeedback
                                        onPress={(event) => {
                                            // Blur the pressable in case this button triggers a Growl notification
                                            // We do not want to overlap Growl with the Tooltip (#15271)
                                            if (isHTMLElement(event?.currentTarget)) {
                                                event.currentTarget.blur();
                                            }

                                            if (!isDownloadButtonActive) {
                                                return;
                                            }

                                            onDownloadButtonPress();
                                            temporarilyDisableDownloadButton();
                                        }}
                                        style={[styles.touchableButtonImage]}
                                        role="button"
                                        accessibilityLabel={translate('common.download')}
                                        sentryLabel={CONST.SENTRY_LABEL.HEADER.DOWNLOAD_BUTTON}
                                    >
                                        <Icon
                                            src={icons.Download}
                                            fill={iconFill ?? StyleUtils.getIconFillColor({buttonState: getButtonState({isComplete: !isDownloadButtonActive})})}
                                        />
                                    </PressableWithoutFeedback>
                                </Tooltip>
                            ) : (
                                <ActivityIndicator style={[styles.touchableButtonImage]} />
                            ))}
                        {shouldShowRotateButton &&
                            (!isRotating ? (
                                <Tooltip text={translate('common.rotate')}>
                                    <PressableWithoutFeedback
                                        onPress={onRotateButtonPress}
                                        style={[styles.touchableButtonImage]}
                                        role="button"
                                        accessibilityLabel={translate('common.rotate')}
                                        sentryLabel={CONST.SENTRY_LABEL.HEADER.ROTATE_BUTTON}
                                    >
                                        <Icon
                                            src={icons.Rotate}
                                            fill={iconFill ?? theme.icon}
                                        />
                                    </PressableWithoutFeedback>
                                </Tooltip>
                            ) : (
                                <ActivityIndicator style={[styles.touchableButtonImage]} />
                            ))}
                        {shouldShowPinButton && !!report && <PinButton report={report} />}
                    </View>
                    {ThreeDotMenuButton}
                    {shouldShowCloseButton && (
                        <Tooltip text={translate('common.close')}>
                            <PressableWithoutFeedback
                                onPress={onCloseButtonPress}
                                style={[styles.touchableButtonImage]}
                                role={CONST.ROLE.BUTTON}
                                accessibilityLabel={translate('common.close')}
                                sentryLabel={CONST.SENTRY_LABEL.HEADER.CLOSE_BUTTON}
                            >
                                <Icon
                                    src={icons.Close}
                                    fill={iconFill ?? theme.icon}
                                />
                            </PressableWithoutFeedback>
                        </Tooltip>
                    )}
                </View>
                {shouldDisplaySearchRouter && <SearchButton />}
                {shouldDisplayHelpButton && <SidePanelButton />}
                {shouldDisplayAccountButton && <AccountAvatarButton />}
            </View>
        </View>
    );
}

export default HeaderWithBackButton;
