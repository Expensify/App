import type {NavBarButtonStyle} from '@libs/NavBarManager/types';

import type CONST from '@src/CONST';

import type {ViewStyle} from 'react-native';
import type {ValueOf} from 'type-fest';

import type {ColorScheme, StatusBarStyle} from '..';
import type {Color} from './colors';

type ThemePreference = ValueOf<typeof CONST.THEME>;
type ThemePreferenceWithoutSystem = Exclude<ThemePreference, typeof CONST.THEME.SYSTEM | typeof CONST.THEME.SYSTEM_CONTRAST>;

type ThemeColors = {
    // Figma keys
    appBG: Color;
    splashBG: Color;
    highlightBG: Color;
    messageHighlightBG: Color;
    border: Color;
    borderLighter: Color;
    borderFocus: Color;
    borderSelected: Color;
    icon: Color;
    iconMenu: Color;
    iconHovered: Color;
    iconMenuHovered: Color;
    iconSuccessFill: Color;
    iconDangerFill: Color;
    iconReversed: Color;
    iconColorfulBackground: Color;
    textSupporting: Color;
    text: Color;
    textColorfulBackground: Color;
    textReceiptDropZone: Color;
    textAttachmentDropZone: Color;
    syntax: Color;
    link: Color;
    linkHover: Color;
    linkReversed: Color;
    buttonDefaultBG: Color;
    buttonHoveredBG: Color;
    /** Hover background for buttons rendered on an inverse-colored surface (e.g. the growl notification). */
    buttonHoveredBGReversed: Color;
    buttonPressedBG: Color;
    buttonSuccessText: Color;
    buttonDangerText: Color;
    danger: Color;
    dangerHover: Color;
    dangerPressed: Color;
    warning: Color;
    success: Color;
    successHover: Color;
    successPressed: Color;
    transparent: Color;
    signInPage: Color;
    darkSupportingText: Color;
    receiptPlaceholderPlus: Color;

    // Additional keys
    overlay: Color;
    inverse: Color;
    shadow: Color;
    componentBG: Color;
    hoverComponentBG: Color;
    activeComponentBG: Color;
    signInSidebar: Color;
    sidebar: Color;
    sidebarHover: Color;
    floatingTabBarSelectedBG: Color;
    androidTabBarActiveIndicatorBG: Color;
    /** A CSS box-shadow, not a color. */
    androidTabBarShadow: NonNullable<ViewStyle['boxShadow']>;
    /** A CSS box-shadow, not a color: what a card in a stack casts on the card behind it. */
    stackedCardShadow: NonNullable<ViewStyle['boxShadow']>;
    heading: Color;
    textLight: Color;
    textDark: Color;
    textReversed: Color;
    textBackground: Color;
    textSelectionBackground: Color;
    textMutedReversed: Color;
    textError: Color;
    textSuccess: Color;
    offline: Color;
    modalBackground: Color;
    cardBG: Color;
    cardBorder: Color;
    spinner: Color;
    unreadIndicator: Color;
    placeholderText: Color;
    heroCard: Color;
    uploadPreviewActivityIndicator: Color;
    dropUIBG: Color;
    dropWrapperBG: Color;
    fileDropUIBG: Color;
    attachmentDropUIBG: Color;
    attachmentDropUIBGActive: Color;
    attachmentDropBorderColorActive: Color;
    receiptDropUIBG: Color;
    receiptDropUIBGActive: Color;
    receiptDropBorderColorActive: Color;
    checkBox: Color;
    imageCropBackgroundColor: Color;
    fallbackIconColor: Color;
    reactionActiveBackground: Color;
    /** Background of a selected option among mutually exclusive choices */
    selectedOptionBG: Color;
    reactionActiveText: Color;
    badgeDefaultBG: Color;
    badgeSuccessBG: Color;
    badgeDangerBG: Color;
    badgeSuccessText: Color;
    badgeDangerText: Color;
    badgeInfoBG: Color;
    badgeInfoText: Color;
    badgeAdHoc: Color;
    badgeAdHocHover: Color;
    badgeOfferBG: Color;
    badgeOfferText: Color;
    bordersBold: Color;
    checkboxBorder: Color;
    buttonIcon: Color;
    mentionText: Color;
    mentionBG: Color;
    ourMentionText: Color;
    ourMentionBG: Color;
    tooltipHighlightBG: Color;
    tooltipHighlightText: Color;
    tooltipSupportingText: Color;
    tooltipPrimaryText: Color;
    trialBannerBackgroundColor: Color;
    widgetIconBG: Color;
    widgetIconFill: Color;
    skeletonLHNIn: Color;
    skeletonLHNOut: Color;
    QRLogo: Color;
    starDefaultBG: Color;
    mapAttributionText: Color;
    white: Color;
    videoPlayerBG: Color;
    transparentWhite: Color;
    trialTimer: Color;

    reportStatusBadge: Record<
        'draft' | 'outstanding' | 'paid' | 'approved' | 'closed' | 'deleted' | 'unreported' | 'canceled',
        {
            backgroundColor: Color;
            textColor: Color;
        }
    >;

    PAGE_THEMES: Record<string, {backgroundColor: Color; statusBarStyle: StatusBarStyle}>;

    // Status bar and scroll bars need to adapt their theme based on the active user theme for good contrast
    // Therefore, we need to define specific themes for these elements
    // e.g. the StatusBar displays either "light-content" or "dark-content" based on the theme
    statusBarStyle: StatusBarStyle;
    navigationBarButtonsStyle: NavBarButtonStyle;
    translucentNavigationBarBackgroundColor: Color;
    colorScheme: ColorScheme;

    /** Whether this is a high-contrast theme (light-contrast / dark-contrast). Used to underline links for WCAG 1.4.1. */
    isHighContrast?: boolean;
};

export {type ThemePreferenceWithoutSystem, type ThemeColors, type Color};
