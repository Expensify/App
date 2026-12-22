import VictoryTheme, {CHART_CONTENT_MIN_HEIGHT} from '@components/Charts/VictoryTheme';
import type DotLottieAnimation from '@components/LottieAnimations/types';
import {ACTIVE_LABEL_SCALE} from '@components/TextInput/styleConst';
import {animatedReceiptPaneRHPWidth, animatedWideRHPWidth} from '@components/WideRHPContextProvider';

import {getBrowser, isMobile, isMobileSafari, isSafari} from '@libs/Browser';
import getPlatform from '@libs/getPlatform';
import RHP_FLOATING_CARD_INSET, {RHP_FLOATING_CARD_BORDERS_WIDTH} from '@libs/Navigation/helpers/rhpFloatingCardInset';
import {getSidePanelWidthStyleValue} from '@libs/Navigation/helpers/sidePanelWidth';
import {getSingleRHPWidthStyleValue} from '@libs/Navigation/helpers/singleRHPWidth';
import {toTextStyle, toViewStyle} from '@libs/WebOnlyStyleUtils';

import CONST from '@src/CONST';
import type {Dimensions} from '@src/types/utils/Layout';

import type {MixedStyleDeclaration, MixedStyleRecord} from '@native-html/render';
/* eslint-disable max-lines */
/* eslint-disable @typescript-eslint/naming-convention */
import type {LineLayerStyle as LineLayerStyleProps} from '@rnmapbox/maps';
import type {LineLayerSpecification} from 'react-map-gl/mapbox';
// eslint-disable-next-line no-restricted-imports
import type {Animated, DimensionValue, ImageStyle, TextStyle, ViewStyle} from 'react-native';
import type {PickerStyle} from 'react-native-picker-select';
import type {SharedValue} from 'react-native-reanimated';
import type {ValueOf} from 'type-fest';

import lodashClamp from 'lodash/clamp';
import {Platform, StyleSheet} from 'react-native';
import {interpolate} from 'react-native-reanimated';

import type {ThemeColors} from './theme/types';

import layoutSpacing, {menuItemHorizontalPadding, popoverMenuItemInset} from './layoutSpacing';
import colors from './theme/colors';
import {fontFamilyScale, fontScale, lineHeightScale, textVariants} from './typography';
import addOutlineWidth from './utils/addOutlineWidth';
import addToWalletButtonStyles from './utils/addToWalletButtonStyles';
import borders from './utils/borders';
import chatContentScrollViewPlatformStyles from './utils/chatContentScrollViewPlatformStyles';
import cursor from './utils/cursor';
import display from './utils/display';
import editedLabelStyles from './utils/editedLabelStyles';
import emojiDefaultStyles from './utils/emojiDefaultStyles';
import flex from './utils/flex';
import FontUtils from './utils/FontUtils';
import tooltipPlatformStyle from './utils/generators/TooltipStyleUtils/tooltipPlatformStyles';
import getSearchNarrowHeaderHeight from './utils/getSearchNarrowHeaderHeight';
import objectFit from './utils/objectFit';
import optionAlternateTextPlatformStyles from './utils/optionAlternateTextPlatformStyles';
import overflow from './utils/overflow';
import overflowMoneyRequestView from './utils/overflowMoneyRequestView';
import overflowXHidden from './utils/overflowXHidden';
import pointerEventsAuto from './utils/pointerEventsAuto';
import pointerEventsBoxNone from './utils/pointerEventsBoxNone';
import pointerEventsNone from './utils/pointerEventsNone';
import positioning from './utils/positioning';
import scrollbarGutterStable from './utils/scrollbarGutterStable';
import sizing from './utils/sizing';
import spacing from './utils/spacing';
import textDecorationLine from './utils/textDecorationLine';
import textUnderline from './utils/textUnderline';
import translateZ0 from './utils/translateZ0';
import userSelect from './utils/userSelect';
import visibility from './utils/visibility';
import whiteSpace from './utils/whiteSpace';
import wordBreak from './utils/wordBreak';
import writingDirection from './utils/writingDirection';
import variables from './variables';

type ColorScheme = ValueOf<typeof CONST.COLOR_SCHEME>;
type StatusBarStyle = ValueOf<typeof CONST.STATUS_BAR_STYLE>;

type AnchorDimensions = Dimensions;

type AnchorPosition = {
    horizontal: number;
    vertical: number;
};

type SelectionListPopover = {
    itemCount: number;
    itemHeight?: number;
    windowHeight: number;
    isInLandscapeMode: boolean;
    hasTitle?: boolean;
    hasHeader?: boolean;
    hasButton?: boolean;
    isSearchable?: boolean;
    isNegatable?: boolean;
    extraHeight?: number;
};

// Shared chrome of every RHP card in the stacked report flow, where the frame is invisible and each card draws its own inset bordered modal. Only the width differs.
const getRHPExtendedCardFrame = (theme: ThemeColors): ViewStyle => ({
    position: 'absolute',
    top: variables.rhpFloatingCardMargin,
    bottom: variables.rhpFloatingCardMargin,
    right: 0,
    height: 'auto',
    borderRadius: variables.componentBorderRadiusLarge,
    borderWidth: variables.rhpFloatingCardBorderWidth,
    borderColor: theme.border,
    overflow: 'hidden',
    boxShadow: theme.shadow,
});

const getReceiptDropZoneViewStyle = (theme: ThemeColors, margin: number, paddingVertical: number): ViewStyle => ({
    borderRadius: variables.componentBorderRadiusLarge,
    borderColor: theme.borderFocus,
    borderStyle: 'dotted',
    marginBottom: margin,
    marginLeft: margin,
    marginRight: margin,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical,
    gap: 4,
    flex: 1,
});

// Negative margins let a widget header button overflow the header instead of growing it, so all card headers keep the same height
const getWidgetHeaderButtonOverflowStyle = (buttonSize: number): ViewStyle => ({
    marginVertical: (variables.widgetHeaderTitleLineHeight - buttonSize) / 2,
});

type WebViewStyle = {
    tagStyles: MixedStyleRecord;
    baseFontStyle: MixedStyleDeclaration;
};

type CustomPickerStyle = PickerStyle & {icon?: ViewStyle};

// Accepts both an Animated.Value and the card's progress interpolation. Calling .interpolate()
// on a union of the two is a type error, because their signatures differ.
type OverlayStylesParams = Pick<Animated.Value, 'interpolate'>;

type OverlayPositionValue = number | Animated.Value | Animated.AnimatedAddition | Animated.AnimatedSubtraction;

/** A strip along the container's top or bottom edge, `height` px tall */
type OverlayEdgeBand = {edge: 'top' | 'bottom'; height: number};

type TwoFactorAuthCodesBoxParams = {isExtraSmallScreenWidth: boolean; isSmallScreenWidth: boolean};
type WorkspaceUpgradeIntroBoxParams = {isExtraSmallScreenWidth: boolean};

type OfflineFeedbackStyle = Record<'deleted' | 'pending' | 'default' | 'error' | 'container' | 'textContainer' | 'text' | 'errorDot', ViewStyle | TextStyle>;

type MapDirectionStyle = Pick<LineLayerStyleProps, 'lineColor' | 'lineWidth' | 'lineCap'>;

type MapDirectionLayerStyle = Pick<LineLayerSpecification, 'layout' | 'paint'>;

type StyleObject =
    | ViewStyle
    | Animated.WithAnimatedValue<ViewStyle>
    | TextStyle
    | ImageStyle
    | WebViewStyle
    | OfflineFeedbackStyle
    | MapDirectionStyle
    | MapDirectionLayerStyle
    | AnchorPosition
    | CustomPickerStyle;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type StyleFunction = (...args: any[]) => StyleObject;

type StaticStyles = Record<string, StyleObject>;
type DynamicStyles = Record<string, StyleFunction>;
type Styles = Record<string, StyleObject | StyleFunction>;

// touchCallout is an iOS safari only property that controls the display of the callout information when you touch and hold a target
const touchCalloutNone: Pick<ViewStyle, 'WebkitTouchCallout'> = isMobileSafari() ? {WebkitTouchCallout: 'none'} : {};
// to prevent vertical text offset in Safari for badges, new lineHeight values have been added
const lineHeightBadge: Pick<TextStyle, 'lineHeight'> = isSafari() ? {lineHeight: variables.lineHeightXSmall} : {lineHeight: variables.lineHeightNormal};

// The bulk action bar's height, which the space reserved for it at the end of a list has to match. Derived from the
// bar's own padding and its tallest item, a small button, rather than written down a second time: a written height
// silently stops matching when either of those changes, and it cannot follow `componentSizeSmall` across pixel ratios.
const bulkActionBarHeight = variables.componentSizeSmall + variables.bulkActionBarPaddingVertical * 2;

// A subnav row's label lines up with the label of the row above: the row's padding, the icon and the icon-label gap.
const flatNavigationBarSubnavIndent = variables.flatNavigationBarRowPadding + variables.iconSizeNormal + variables.flatNavigationBarItemGap;

// The subnav rule runs under the centre of the icons above it: the row's inset, padding and half the icon.
const flatNavigationBarSubnavRuleLeft = variables.flatNavigationBarRowInset + variables.flatNavigationBarRowPadding + variables.iconSizeNormal / 2;

// Space the landscape tab bar leaves on its right for the column of floating buttons beside it: the buttons' offset
// from the screen edge, their width and the same gap the bar keeps from the left edge.
const floatingTabBarLandscapeRightMargin = variables.floatingActionButtonRightOffset + variables.componentSizeLarge + variables.floatingTabBarHorizontalInset;

const picker = (theme: ThemeColors) =>
    ({
        backgroundColor: theme.transparent,
        color: theme.text,
        ...FontUtils.fontFamily.platform.EXP_NEUE,
        fontSize: variables.fontSizeNormal,
        lineHeight: variables.fontSizeNormalHeight,
        paddingBottom: 8,
        paddingTop: 23,
        paddingLeft: 0,
        paddingRight: 25,
        height: variables.inputHeight,
        borderWidth: 0,
        textAlign: 'left',
    }) satisfies TextStyle;

const link = (theme: ThemeColors) =>
    ({
        color: theme.link,
        // We set fontFamily directly in order to avoid overriding fontWeight and fontStyle.
        fontFamily: FontUtils.fontFamily.platform.EXP_NEUE.fontFamily,
        // In high-contrast themes, underline links so they are distinguishable by more than color (WCAG 1.4.1).
        // Otherwise we do not want an underline on links. We deliberately omit textDecorationColor so the
        // underline inherits the link's text color, keeping the two in sync in every context.
        textDecorationLine: theme.isHighContrast ? 'underline' : 'none',
    }) satisfies ViewStyle & MixedStyleDeclaration;

const emailLink = (theme: ThemeColors) =>
    ({
        color: theme.link,
        // We set fontFamily directly in order to avoid overriding fontWeight and fontStyle.
        fontFamily: FontUtils.fontFamily.platform.EXP_NEUE.fontFamily,
        fontWeight: FontUtils.fontWeight.bold,
        // In high-contrast themes, underline links so they are distinguishable by more than color (WCAG 1.4.1).
        // Otherwise we do not want an underline on links. We deliberately omit textDecorationColor so the
        // underline inherits the link's text color, keeping the two in sync in every context.
        textDecorationLine: theme.isHighContrast ? 'underline' : 'none',
    }) satisfies ViewStyle & MixedStyleDeclaration;

const baseCodeTagStyles = (theme: ThemeColors) =>
    ({
        borderWidth: 1,
        borderRadius: 5,
        borderColor: theme.border,
        backgroundColor: theme.textBackground,
    }) satisfies ViewStyle & MixedStyleDeclaration;

const headlineFont = {
    ...FontUtils.fontFamily.platform.EXP_NEW_KANSAS_MEDIUM,
} satisfies TextStyle;

const headlineItalicFont = {
    ...FontUtils.fontFamily.platform.EXP_NEW_KANSAS_MEDIUM_ITALIC,
} satisfies TextStyle;

const webViewStyles = (theme: ThemeColors) =>
    ({
        // Since react-native-render-html v6 (now @native-html/render), don't declare distinct styles for
        // custom renderers, the API for custom renderers has changed. Declare the
        // styles in the below "tagStyles" instead. If you need to reuse those
        // styles from the renderer, just pass the "style" prop to the underlying
        // component.
        tagStyles: {
            del: {
                textDecorationLine: 'line-through',
                textDecorationStyle: 'solid',
            },

            a: link(theme),

            ul: {
                maxWidth: '100%',
                whiteSpace: 'normal',
            },

            ol: {
                maxWidth: '100%',
                whiteSpace: 'normal',
            } satisfies ViewStyle & MixedStyleDeclaration,

            li: {
                flexShrink: 1,
                whiteSpace: 'pre',
            },

            pre: {
                ...baseCodeTagStyles(theme),
                paddingVertical: 8,
                paddingHorizontal: 12,
                fontSize: undefined,
                ...FontUtils.fontFamily.platform.MONOSPACE,
                marginTop: 0,
                marginBottom: 0,
            },

            code: {
                ...baseCodeTagStyles(theme),
                paddingLeft: 5,
                paddingRight: 5,
                fontFamily: FontUtils.fontFamily.platform.MONOSPACE.fontFamily,
            },

            img: {
                borderColor: theme.border,
                borderRadius: variables.componentBorderRadiusNormal,
                borderWidth: 1,
                ...touchCalloutNone,
            },

            video: {
                minWidth: CONST.VIDEO_PLAYER.MIN_WIDTH,
                minHeight: CONST.VIDEO_PLAYER.MIN_HEIGHT,
                borderRadius: variables.componentBorderRadiusNormal,
                backgroundColor: theme.highlightBG,
                ...touchCalloutNone,
            },

            p: {
                marginTop: 0,
                marginBottom: 0,
            },
            h1: {
                marginBottom: 8,
            },
        },

        baseFontStyle: {
            color: theme.text,
            fontSize: variables.fontSizeNormal,
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            flex: 1,
            lineHeight: variables.fontSizeNormalHeight,
            ...writingDirection.ltr,
            overflow: 'visible',
        },
    }) satisfies WebViewStyle;

const compactPopoverMenuItemBaseStyle = {
    // The row sits inset from the popover edge with its padding reduced by the same amount, so the content stays in place and only the hover background shrinks.
    // The width is auto so the margin narrows the row instead of pushing a full-width row past the popover edge.
    marginHorizontal: popoverMenuItemInset,
    paddingHorizontal: menuItemHorizontalPadding - popoverMenuItemInset,
    ...spacing.pv1,
    width: 'auto' as const,
    borderRadius: variables.componentBorderRadiusNormal,
    minHeight: variables.componentSizeLarge,
    alignItems: 'center' as const,
};

// Square size and horizontal margin of the composer's attachment ("+") button, shared by
// composerSizeButton and the concierge prompt box so its button column stays in sync.
const COMPOSER_SIZE_BUTTON_SIZE = 40;
const COMPOSER_SIZE_BUTTON_MARGIN = 3;

// Shared by receiptPageCountBadge and receiptPageNavigator so the two can't drift apart.
const RECEIPT_PAGE_BADGE_POSITION = {
    position: 'absolute' as const,
    bottom: 12,
    left: 12,
};

const staticStyles = (theme: ThemeColors) =>
    StyleSheet.create({
        ...spacing,
        ...borders,
        ...sizing,
        ...flex,
        ...display,
        ...overflow,
        ...positioning,
        ...wordBreak,
        ...translateZ0,
        ...whiteSpace,
        ...writingDirection,
        ...cursor,
        ...userSelect,
        ...textUnderline,
        ...objectFit,
        ...textDecorationLine,
        editedLabelStyles,
        emojiDefaultStyles,
        addToWalletButtonStyles,
        autoCompleteSuggestionsContainer: {
            backgroundColor: theme.appBG,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: theme.border,
            justifyContent: 'center',
            overflow: 'hidden',
            boxShadow: theme.shadow,
            paddingVertical: CONST.AUTO_COMPLETE_SUGGESTER.SUGGESTER_INNER_PADDING,
        },
        blockquote: {
            borderLeftColor: theme.border,
            borderLeftWidth: 4,
            paddingLeft: 12,
            marginTop: 4,
            marginBottom: 4,

            // Overwrite default HTML margin for blockquote
            marginLeft: 0,
        },

        h1: {
            fontSize: variables.fontSizeLarge,
            fontFamily: FontUtils.fontFamily.platform.EXP_NEUE_BOLD.fontFamily,
            fontWeight: FontUtils.fontFamily.platform.EXP_NEUE_BOLD.fontWeight,
            marginBottom: 8,
        },

        strong: {
            fontFamily: FontUtils.fontFamily.platform.EXP_NEUE_BOLD.fontFamily,
            fontWeight: FontUtils.fontFamily.platform.EXP_NEUE_BOLD.fontWeight,
        },

        em: {
            fontFamily: FontUtils.fontFamily.platform.EXP_NEUE_ITALIC.fontFamily,
            fontStyle: FontUtils.fontFamily.platform.EXP_NEUE_ITALIC.fontStyle,
        },

        numberedListItemMarker: {
            fontSize: variables.fontSizeNormal,
            lineHeight: variables.fontSizeNormalHeight,
            minWidth: 32,
            textAlign: 'right',
            paddingHorizontal: 8,
        },

        autoCompleteSuggestionContainer: {
            flexDirection: 'row',
            alignItems: 'center',
        },

        rtlTextRenderForSafari: {
            textAlign: 'left',
            ...writingDirection.ltr,
        },

        emojiSuggestionsEmoji: {
            fontSize: variables.fontSizeEmojisWithinText,
            width: 51,
            textAlign: 'center',
        },
        emojiSuggestionsText: {
            fontSize: variables.fontSizeNormal,
            flex: 1,
            ...wordBreak.breakWord,
            ...spacing.pr4,
        },
        emojiTooltipWrapper: {
            ...spacing.p2,
            borderRadius: 8,
        },
        customEmojiFont: FontUtils.fontFamily.single.CUSTOM_EMOJI_FONT,

        compactAvatarContainer: {
            width: 24,
            height: 24,
            alignItems: 'center',
            justifyContent: 'center',
        },

        mentionSuggestionsText: {
            fontSize: variables.fontSizeNormal,
            ...spacing.ml2,
        },

        mentionSuggestionsDisplayName: {
            ...FontUtils.fontFamily.platform.EXP_NEUE_BOLD,
        },

        textSupporting: {
            color: theme.textSupporting,
        },

        navigationTabBarLabel: {
            lineHeight: 14,
        },

        navigationTabBarLabelBoldPlaceholder: {
            ...visibility.hidden,
            height: 0,
            overflow: 'hidden',
        },

        link: link(theme),

        emailLink: emailLink(theme),

        highlightBG: {
            backgroundColor: theme.highlightBG,
        },

        appBG: {
            backgroundColor: theme.appBG,
        },

        fontSizeLabel: {
            fontSize: variables.fontSizeLabel,
        },

        fontSizeNormal: {
            fontSize: variables.fontSizeNormal,
        },

        h4: {
            ...FontUtils.fontFamily.platform.EXP_NEUE_BOLD,
            fontSize: variables.fontSizeLabel,
        },

        textAlignCenter: {
            textAlign: 'center',
        },

        textAlignRight: {
            textAlign: 'right',
        },

        textAlignLeft: {
            textAlign: 'left',
        },

        textWithMiddleEllipsisContainer: {
            width: '100%',
            overflow: 'hidden',
            whiteSpace: 'nowrap',
            display: 'flex',
            flexDirection: 'row',
        },

        textWithMiddleEllipsisText: {
            overflow: 'hidden',
            textOverflow: 'clip',
            whiteSpace: 'nowrap',
        },

        verticalAlignTopText: toTextStyle({
            verticalAlign: 'text-top',
        }),
        verticalAlignTop: {
            verticalAlign: 'top',
        },

        textAlignVerticalTop: {
            textAlignVertical: 'top',
        },

        textAlignVerticalCenter: {
            textAlignVertical: 'center',
        },

        lineHeightUndefined: {
            lineHeight: undefined,
        },

        heightUndefined: {
            height: undefined,
        },

        lineHeightNormal: {
            lineHeight: variables.lineHeightNormal,
        },

        lineHeightLarge: {
            lineHeight: variables.lineHeightLarge,
        },

        lineHeightXLarge: {
            lineHeight: variables.lineHeightXLarge,
        },

        label: {
            fontSize: fontScale.label,
            lineHeight: lineHeightScale.label,
        },

        textLabel: {
            color: theme.text,
            fontSize: fontScale.label,
            lineHeight: lineHeightScale.label,
        },

        themeTextColor: {
            color: theme.text,
        },

        mutedTextLabel: {
            color: theme.textSupporting,
            fontSize: fontScale.label,
            lineHeight: lineHeightScale.label,
        },

        mutedNormalTextLabel: {
            color: theme.textSupporting,
            fontSize: fontScale.label,
            lineHeight: lineHeightScale.label,
        },

        textSmall: {
            ...fontFamilyScale.regular,
            fontSize: fontScale.micro,
        },

        textExtraSmall: {
            ...fontFamilyScale.regular,
            fontSize: fontScale.finePrint,
        },

        textMicro: {
            ...textVariants.micro,
        },

        textMicroBold: {
            ...textVariants.microStrong,
            color: theme.text,
        },

        textMicroBoldSupporting: {
            ...textVariants.microStrong,
            color: theme.textSupporting,
        },

        textMicroSupporting: {
            ...textVariants.micro,
            color: theme.textSupporting,
        },

        textSupportingNormal: {
            color: theme.textSupporting,
            fontSize: fontScale.text,
            lineHeight: lineHeightScale.text,
        },

        // Not aliased to a token: `lineHeightXSmall` (11/17) is not `lineHeightScale.finePrint` (12), so swapping it shifts the layout. Needs a design call.
        textExtraSmallSupporting: {
            color: theme.textSupporting,
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            fontSize: variables.fontSizeExtraSmall,
            lineHeight: variables.lineHeightXSmall,
        },
        // Deliberate mismatch: `micro`'s size with `finePrint`'s 12 line height, which is what it always had.
        textDoubleDecker: {
            fontSize: fontScale.micro,
            opacity: 0.8,
            fontWeight: FontUtils.fontWeight.bold,
            lineHeight: lineHeightScale.finePrint,
        },
        noPaddingBottom: {
            paddingBottom: 0,
        },
        textNormal: {
            fontSize: fontScale.text,
        },

        textNormalThemeText: {
            color: theme.text,
            fontSize: fontScale.text,
        },

        textLarge: {
            fontSize: fontScale.pageHeader,
        },

        textXLarge: {
            fontSize: fontScale.h1,
        },

        textXLargeThemeText: {
            color: theme.text,
            fontSize: fontScale.h1,
        },

        // Not aliased to a token: `fontScale` has no entry for 28 or 32/37. Needs a design call on whether to grow the scale or restyle the call sites.
        textXXLarge: {
            fontSize: variables.fontSizeXXLarge,
        },

        textXXXLarge: {
            fontSize: variables.fontSizeXXXLarge,
            lineHeight: variables.lineHeightXXXLarge,
        },

        textHero: {
            ...textVariants.introHeadline,
        },

        textStrong: {
            ...fontFamilyScale.strong,
        },

        fontWeightNormal: {
            fontWeight: FontUtils.fontWeight.normal,
        },

        textHeadline: {
            ...textVariants.h1,
            color: theme.heading,
        },

        textHeadlineH2: {
            ...textVariants.h2,
            color: theme.heading,
        },

        textHeadlineH1: {
            ...textVariants.h1,
            color: theme.heading,
        },

        exportDownloadTitle: {
            ...textVariants.pageHeader,
            color: theme.heading,
        },

        textWhite: {
            color: theme.textLight,
        },

        textBlue: {
            color: theme.link,
        },

        textBold: {
            fontWeight: FontUtils.fontWeight.bold,
        },

        textMono: {
            ...FontUtils.fontFamily.platform.MONOSPACE,
        },

        textVersion: {
            color: theme.iconColorfulBackground,
            fontSize: variables.fontSizeNormal,
            lineHeight: variables.lineHeightNormal,
            ...FontUtils.fontFamily.platform.MONOSPACE,
            textAlign: 'center',
        },

        textWrap: {
            ...whiteSpace.preWrap,
        },

        textNoWrap: {
            ...whiteSpace.noWrap,
        },

        textLineHeightNormal: {
            lineHeight: variables.lineHeightNormal,
        },

        colorMuted: {
            color: theme.textSupporting,
        },

        bgTransparent: {
            backgroundColor: 'transparent',
        },

        opacity0: {
            opacity: 0,
        },

        opacitySemiTransparent: {
            opacity: 0.5,
        },

        opacity1: {
            opacity: 1,
        },

        borderRadiusNormal: {
            borderRadius: variables.buttonBorderRadius,
        },

        borderRadiusComponentLarge: {
            borderRadius: variables.componentBorderRadiusLarge,
        },

        borderRadiusComponentNormal: {
            borderRadius: variables.componentBorderRadiusNormal,
        },

        borderRadiusCircle: {
            borderRadius: 999,
        },

        tabNavigatorBarContainer: {
            marginRight: -variables.sideBarWithLHBWidth,
            overflow: 'visible',
        },

        // Only the mobile web bar uses this; iOS and Android draw native tab bars.
        navigationTabBarContainer: toViewStyle({
            // Grows every tab by the same amount until its label fits, then shares what is left between them, so a long
            // label gets the room it needs and, once the labels no longer all fit, the long ones truncate to the same
            // width while the short ones keep theirs.
            display: 'grid',
            gridTemplateColumns: `repeat(${variables.floatingTabBarTabCount}, minmax(0, auto))`,
            // react-native-web defaults alignContent to flex-start, which would leave the row at its content's height.
            alignContent: 'stretch',
            height: variables.floatingTabBarHeight,
            marginHorizontal: variables.floatingTabBarHorizontalInset,
            borderRadius: variables.componentBorderRadiusCircle,
            backgroundColor: theme.appBG,
            borderWidth: variables.hairlineBorderWidth,
            borderColor: theme.border,
            // Insets the row so the selected item's capsule keeps the same margin inside the bar's rounded edge on
            // every side, past the overhang it reaches beyond the first and last tabs.
            ...spacing.pv1,
            paddingHorizontal: spacing.p1.padding + variables.floatingTabBarSelectedOverhang,
            // Clips each item's hover and press background to the capsule's rounded ends.
            overflow: 'hidden',
        }),

        navigationTabBarContainerLandscape: {
            height: variables.floatingTabBarLandscapeHeight,
            alignSelf: 'flex-start',
            marginRight: floatingTabBarLandscapeRightMargin,
        },

        // A grid item is otherwise never narrower than its label, so the label could not truncate.
        navigationTabBarSlot: {
            minWidth: 0,
        },

        // Stretches every tab to its slot, so a long label truncates inside the slot instead of spilling into its neighbors.
        navigationTabBarItemNarrow: {
            alignSelf: 'stretch',
            paddingHorizontal: variables.floatingTabBarLabelInset,
        },

        navigationTabBarItemSelected: {
            backgroundColor: theme.floatingTabBarSelectedBG,
            borderRadius: variables.componentBorderRadiusCircle,
            // The extra padding matches the negative margin, so the label keeps the same width selected or not.
            paddingHorizontal: variables.floatingTabBarLabelInset + variables.floatingTabBarSelectedOverhang,
            marginHorizontal: -variables.floatingTabBarSelectedOverhang,
        },

        // The gap between the floating bar and the bottom edge of the screen.
        floatingTabBarBottomInset: {
            paddingBottom: variables.floatingTabBarBottomInset,
        },

        // Used both for a tab's pressable and for the wrapper around its icon and label.
        navigationTabBarItem: {
            height: '100%',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
        },

        // Sits the avatar's bottom edge where the glyphs next to it end, inside their box, and lets its extra height
        // reach above the box, so its label lines up with theirs and is the same distance from the avatar.
        navigationTabBarAvatar: {
            marginTop: variables.iconFloatingTabBar - variables.avatarFloatingTabBar - variables.floatingTabBarGlyphBottomInset,
            marginBottom: variables.floatingTabBarGlyphBottomInset,
        },

        navigationTabBarFABItem: {
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: 4,
        },

        /**
         * Background style applied to navigation tab bar items when they are hovered.
         * Do not apply for the active/selected state, those already have their own styling.
         */
        navigationTabBarItemHovered: {
            backgroundColor: theme.sidebarHover,
        },

        leftNavigationTabBarContainer: {
            height: '100%',
            width: variables.navigationTabBarSize,
            justifyContent: 'space-between',
            borderRightWidth: 1,
            borderRightColor: theme.border,
            backgroundColor: theme.appBG,
        },

        leftNavigationTabBarItem: {
            height: variables.navigationTabBarSize,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: 4,
        },

        leftNavigationTabBarItemCompact: {
            height: variables.navigationTabBarCompactItemHeight,
        },

        leftNavigationTabBarFAB: {
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: 4,
        },

        flatNavigationBarContainer: {
            height: '100%',
            borderRightWidth: 1,
            borderRightColor: theme.border,
            backgroundColor: theme.appBG,
        },

        // Drawn as its own layer so the shadow can fade on its own, and only while a collapsed bar peeks over the content.
        flatNavigationBarPeekShadow: {
            ...StyleSheet.absoluteFill,
            boxShadow: theme.shadow,
        },

        flatNavigationBarHeader: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'flex-end',
            height: variables.flatNavigationBarHeaderHeight,
            paddingLeft: variables.flatNavigationBarRowInset + variables.flatNavigationBarRowPadding,
            paddingRight: variables.flatNavigationBarHeaderPaddingRight,
            // The logo fades out in place while the toggle stays, so the header has to clip the logo as the bar narrows.
            overflow: 'hidden',
        },

        // Lets the wordmark fade out in place while the toggle is the only thing left in the header.
        flatNavigationBarLogoContainer: {
            position: 'absolute',
            left: variables.flatNavigationBarRowInset + variables.flatNavigationBarRowPadding,
            top: 0,
            bottom: 0,
            justifyContent: 'center',
        },

        // The "y" at the end of the wordmark already leaves empty space on its right, so the badge sits closer than the default badge margin
        flatNavigationBarEnvironmentBadge: {
            marginLeft: 6,
        },

        flatNavigationBarCreateButtonContainer: {
            marginHorizontal: variables.flatNavigationBarCreateButtonInset,
            marginBottom: variables.flatNavigationBarCreateButtonGap,
        },

        flatNavigationBarCreateButton: {
            height: variables.flatNavigationBarCreateButtonHeight,
            minHeight: variables.flatNavigationBarCreateButtonHeight,
        },

        // Collapsed, the button narrows with its container: rail width minus both insets equals its height, so the pill ends as a circle.
        flatNavigationBarCreateButtonCompact: {
            paddingHorizontal: 0,
        },

        flatNavigationBarItem: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: variables.flatNavigationBarItemGap,
            height: variables.flatNavigationBarItemHeight,
            paddingHorizontal: variables.flatNavigationBarRowPadding,
            marginHorizontal: variables.flatNavigationBarRowInset,
            borderRadius: variables.componentBorderRadiusNormal,
            // Labels stay mounted while they fade, so a collapsed row has to clip what no longer fits.
            overflow: 'hidden',
        },

        flatNavigationBarAccountItem: {
            height: variables.flatNavigationBarAccountItemHeight,
        },

        // The row has no padding of its own: the link carries it, so the link can be pressed across the whole row.
        flatNavigationBarSubnavItem: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: variables.spacing2,
            height: variables.flatNavigationBarSubnavItemHeight,
            marginHorizontal: variables.flatNavigationBarRowInset,
            borderRadius: variables.componentBorderRadiusNormal,
            overflow: 'hidden',
        },

        // The label lines up with the label of the destination row above the subnav.
        // The link fills the rounded row, so it is rounded too, or the row would clip the corners of its focus ring.
        flatNavigationBarSubnavItemLink: {
            paddingLeft: flatNavigationBarSubnavIndent,
            borderRadius: variables.componentBorderRadiusNormal,
        },

        // Whatever sits at the row's end, as a three-dot menu, keeps the row's padding after it.
        flatNavigationBarSubnavItemRowEnd: {
            paddingRight: variables.flatNavigationBarRowPadding,
        },

        // Absolute, so the label keeps its full width whether or not the accessory is shown, rather than reflowing when the row is hovered.
        flatNavigationBarSubnavItemAccessory: {
            position: 'absolute',
            // Clear of the 1px focus ring web/index.html draws inside the link, so the backdrop never paints over it.
            top: 1,
            bottom: 1,
            right: variables.flatNavigationBarRowPadding,
            // Wider than the icon, so the fade behind it has room to ramp up before the icon itself.
            width: variables.flatNavigationBarSubnavItemAccessoryWidth,
            alignItems: 'flex-end',
            justifyContent: 'center',
        },

        // The active row's marker slides along this rule.
        flatNavigationBarSubnavRule: {
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: flatNavigationBarSubnavRuleLeft,
            width: 1,
            backgroundColor: theme.border,
        },

        flatNavigationBarSubnavMarker: {
            position: 'absolute',
            top: 0,
            left: flatNavigationBarSubnavRuleLeft - Math.floor(variables.flatNavigationBarSubnavMarkerWidth / 2),
            width: variables.flatNavigationBarSubnavMarkerWidth,
            height: variables.flatNavigationBarSubnavMarkerHeight,
            borderRadius: variables.componentBorderRadiusRounded,
            backgroundColor: theme.success,
        },

        button: {
            backgroundColor: theme.buttonDefaultBG,
            borderRadius: variables.buttonBorderRadius,
            minHeight: variables.componentSizeNormal,
            justifyContent: 'center',
            alignItems: 'center',
            ...spacing.ph3,
            ...spacing.pv0,
        },

        buttonContainer: {
            borderRadius: variables.buttonBorderRadius,
        },

        buttonText: {
            color: theme.text,
            ...FontUtils.fontFamily.platform.EXP_NEUE_BOLD,
            fontSize: variables.fontSizeNormal,
            textAlign: 'center',
            flexShrink: 1,

            // It is needed to unset the line height. We don't need it for buttons as button always contains single line of text.
            // It allows to vertically center the text.
            lineHeight: undefined,

            // Add 1px to the Button text to give optical vertical alignment.
            paddingBottom: 1,
        },

        testRowContainer: {
            ...flex.flexRow,
            ...flex.justifyContentBetween,
            ...flex.alignItemsCenter,
            ...sizing.mnw120,
            ...spacing.gap4,
            minHeight: 64,
        },

        buttonSmall: {
            borderRadius: variables.buttonBorderRadius,
            minHeight: variables.componentSizeSmall,
            minWidth: variables.componentSizeSmall,
            paddingHorizontal: 12,
            backgroundColor: theme.buttonDefaultBG,
        },

        minHeightComponentSizeSmall: {
            minHeight: variables.componentSizeSmall,
        },

        buttonExtraSmall: {
            borderRadius: variables.buttonBorderRadius,
            minHeight: variables.componentSizeXSmall,
            minWidth: variables.componentSizeXSmall,
            paddingHorizontal: 8,
            backgroundColor: theme.buttonDefaultBG,
        },

        buttonMedium: {
            borderRadius: variables.buttonBorderRadius,
            minHeight: variables.componentSizeNormal,
            minWidth: variables.componentSizeNormal,
            paddingHorizontal: 16,
            backgroundColor: theme.buttonDefaultBG,
        },

        buttonLarge: {
            borderRadius: variables.buttonBorderRadius,
            minHeight: variables.componentSizeLarge,
            minWidth: variables.componentSizeLarge,
            paddingHorizontal: 20,
            backgroundColor: theme.buttonDefaultBG,
        },

        buttonSmallText: {
            fontSize: variables.fontSizeSmall,
            ...FontUtils.fontFamily.platform.EXP_NEUE_BOLD,
            textAlign: 'center',
        },

        buttonMediumText: {
            fontSize: variables.fontSizeLabel,
            ...FontUtils.fontFamily.platform.EXP_NEUE_BOLD,
            textAlign: 'center',
        },

        buttonLargeText: {
            fontSize: variables.fontSizeNormal,
            ...FontUtils.fontFamily.platform.EXP_NEUE_BOLD,
            textAlign: 'center',
        },

        buttonDefaultHovered: {
            backgroundColor: theme.buttonHoveredBG,
            borderWidth: 0,
        },

        buttonDefaultSelected: {
            backgroundColor: theme.buttonPressedBG,
            borderWidth: 0,
        },

        buttonSuccess: {
            backgroundColor: theme.success,
            borderWidth: 0,
        },

        buttonOpacityDisabled: {
            opacity: 0.5,
        },

        buttonSuccessHovered: {
            backgroundColor: theme.successHover,
            borderWidth: 0,
        },

        buttonDanger: {
            backgroundColor: theme.danger,
            borderWidth: 0,
        },

        buttonDangerHovered: {
            backgroundColor: theme.dangerHover,
            borderWidth: 0,
        },

        buttonDisabled: {
            backgroundColor: theme.buttonDefaultBG,
            borderWidth: 0,
        },

        buttonDivider: {
            borderRightWidth: 1,
            borderRightColor: theme.buttonHoveredBG,
            ...sizing.h100,
        },

        buttonSuccessDivider: {
            borderRightWidth: 1,
            borderRightColor: theme.successHover,
            ...sizing.h100,
        },

        noBorderRadius: {
            borderRadius: 0,
        },

        noRightBorderRadius: {
            borderTopRightRadius: 0,
            borderBottomRightRadius: 0,
        },

        noLeftBorderRadius: {
            borderTopLeftRadius: 0,
            borderBottomLeftRadius: 0,
        },

        buttonCTAIcon: {
            marginRight: 18,
            marginLeft: 8,
            // Align vertically with the Button text
            paddingBottom: 1,
            paddingTop: 1,
        },

        buttonConfirm: {
            margin: 20,
        },

        attachmentButtonBigScreen: {
            minWidth: 300,
            alignSelf: 'center',
        },

        buttonConfirmText: {
            // This is to match production build after the Button composition migration.
            ...spacing.ph6,
        },

        buttonSuccessText: {
            color: theme.buttonSuccessText,
        },

        buttonDangerText: {
            color: theme.buttonDangerText,
        },

        buttonBlendContainer: {
            backgroundColor: theme.appBG,
            opacity: 1,
            position: 'relative',
            overflow: 'hidden',
        },

        actionableItemButton: {
            paddingTop: 8,
            paddingBottom: 8,
            alignItems: 'flex-start',
            borderRadius: 20,
        },

        actionableItemButtonText: {
            textAlign: 'left',
            ...wordBreak.breakWord,
        },

        actionableItemButtonSkeleton: {
            alignItems: 'flex-start',
            borderRadius: 20,
            backgroundColor: theme.buttonDefaultBG,
        },

        hoveredComponentBG: {
            backgroundColor: theme.hoverComponentBG,
        },

        activeComponentBG: {
            backgroundColor: theme.activeComponentBG,
        },

        threeDotsMenuIconWidth: {
            width: variables.componentSizeXSmall,
        },

        touchableButtonImage: {
            alignItems: 'center',
            height: variables.componentSizeNormal,
            justifyContent: 'center',
            width: variables.componentSizeNormal,
        },

        visuallyHidden: {
            ...visibility.hidden,
            overflow: 'hidden',
            width: 0,
            height: 0,
        },

        visibilityHidden: {
            ...visibility.hidden,
        },

        // Visually invisible but kept in the accessibility tree — opacity:0 (not `visibility:hidden`) so screen-reader linear navigation can still reach it.
        screenReaderOnlyAnchor: {
            width: 1,
            height: 1,
            opacity: 0,
        },

        loadingVBAAnimation: {
            width: 140,
            height: 140,
        },

        loadingVBAAnimationWeb: {
            width: 140,
            height: 140,
        },
        defaultBadge: {
            backgroundColor: theme.badgeDefaultBG,
            borderWidth: 1,
            borderRadius: variables.componentBorderRadius,
            borderColor: theme.badgeDefaultBG,
            paddingHorizontal: 8,
            minHeight: 24,
            flexDirection: 'row',
            alignItems: 'center',
        },

        cardBadge: {
            position: 'absolute',
            top: 20,
            left: 16,
            marginLeft: 0,
            paddingHorizontal: 8,
            minHeight: 20,
            borderRadius: variables.componentBorderRadiusSmall,
            backgroundColor: theme.transparent,
            borderColor: colors.productDark500,
        },

        environmentBadge: {
            minHeight: 12,
            borderRadius: 14,
            paddingHorizontal: 7,
            minWidth: 22,
            borderWidth: 0,
        },

        badgeSuccess: {
            backgroundColor: theme.badgeSuccessBG,
            borderColor: theme.badgeSuccessBG,
        },

        badgeSuccessStrong: {
            backgroundColor: theme.success,
            borderColor: theme.success,
        },

        badgeSuccessStrongPressed: {
            backgroundColor: theme.successHover,
            borderColor: theme.successHover,
        },

        badgeEnvironmentSuccess: {
            backgroundColor: theme.success,
        },

        badgeAdHocSuccess: {
            backgroundColor: theme.badgeAdHoc,
            minWidth: 28,
        },

        badgeAdHocSuccessPressed: {
            backgroundColor: theme.badgeAdHocHover,
        },

        badgeDanger: {
            backgroundColor: theme.badgeDangerBG,
            borderColor: theme.badgeDangerBG,
        },

        badgeOffer: {
            backgroundColor: theme.badgeOfferBG,
            borderColor: theme.badgeOfferBG,
        },

        badgeOfferText: {
            color: theme.badgeOfferText,
        },

        badgeDangerStrong: {
            backgroundColor: theme.danger,
            borderColor: theme.danger,
        },

        badgeDangerStrongPressed: {
            backgroundColor: theme.dangerHover,
            borderColor: theme.dangerHover,
        },

        badgeEnvironmentDanger: {
            backgroundColor: theme.danger,
        },

        badgeDefaultActive: {
            backgroundColor: theme.buttonHoveredBG,
            borderColor: theme.buttonHoveredBG,
        },

        condensedBadge: {
            minHeight: 16,
            paddingHorizontal: 6,
            borderRadius: variables.componentBorderRadiusMedium,
        },

        condensedBadgeText: {
            fontSize: variables.fontSizeExtraSmall,
            // It is needed to unset the lineHeight inherited from badgeText. Otherwise the 9px glyph is
            // laid out inside a 16px line box, which native resolves asymmetrically and renders the text
            // too high. Unsetting it lets the text center on its own font metrics.
            lineHeight: undefined,
        },

        condensedBadgeTextDefaultSize: {
            fontSize: variables.fontSizeSmall,
        },

        badgeDefaultText: {
            color: theme.text,
        },

        badgeSuccessText: {
            color: theme.badgeSuccessText,
        },

        badgeDangerText: {
            color: theme.badgeDangerText,
        },

        badgeText: {
            color: theme.text,
            fontSize: variables.fontSizeSmall,
            ...lineHeightBadge,
            ...whiteSpace.noWrap,
        },

        agentPromotionalBannerBadge: {
            // The Badge (a View) is rendered inline inside a <Text> so it flows with the title
            // and wraps after the last word. View-in-Text vertical alignment is platform-specific:
            //  - web: we need to translate the badge up so its center lines up with text.
            //  - native: the inline-view attachment defaults to aligning the badge's top with the
            //    line top (badge sits high). Translate it down so its center lines up with text.
            ...Platform.select({
                web: {marginLeft: 4, transform: [{translateY: -2}]},
                default: {transform: [{translateY: 4}, {translateX: 4}]},
            }),
        },

        // Positions the marketing window and centers the card when its narrow max width clamps below the viewport.
        productMarketingWindowAnchor: {
            ...positioning.pAbsolute,
            alignItems: 'center',
            // Keep the persistent window above route-backed side panels. Covering modals suppress it through ProductMarketingWindowManager.
            zIndex: variables.modalBaseZIndex,
        },
        productMarketingWindowAnchorNarrow: {
            left: variables.productMarketingWindowHorizontalOffsetNarrow,
            right: variables.productMarketingWindowHorizontalOffsetNarrow,
        },
        productMarketingWindowAnchorWide: {
            bottom: variables.productMarketingWindowOffset,
            right: variables.productMarketingWindowOffset,
        },
        // The product marketing window intentionally contrasts with the app by using the opposite palette.
        productMarketingWindowContainer: {
            borderRadius: variables.componentBorderRadiusLarge,
            boxShadow: theme.shadow,
        },
        productMarketingWindowContainerDark: {
            backgroundColor: colors.green800,
        },
        productMarketingWindowContainerLight: {
            backgroundColor: colors.productLight100,
        },
        productMarketingWindowContainerWide: {
            width: variables.productMarketingWindowWidth,
        },
        // Full width on phones; capped and centered on mid-width narrow layouts (tablet portrait, resized windows).
        productMarketingWindowContainerNarrow: {
            width: '100%',
            maxWidth: variables.productMarketingWindowMaxWidthNarrow,
        },
        // Keep the full card visible on short landscape viewports without changing its bottom anchor or cropping the illustration.
        productMarketingWindowContainerNarrowCompact: {
            maxWidth: variables.productMarketingWindowWidth,
        },
        productMarketingWindowIllustrationContainer: {
            width: '100%',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: variables.componentBorderRadiusNormal,
            aspectRatio: variables.productMarketingWindowVisualAspectRatio,
            overflow: 'hidden',
        },
        productMarketingWindowImage: {
            width: '100%',
            height: '100%',
        },
        productMarketingWindowIllustrationContainerDark: {
            backgroundColor: colors.productDark300,
        },
        productMarketingWindowIllustrationContainerLight: {
            backgroundColor: colors.productLight300,
        },
        productMarketingWindowHeadingDark: {
            color: colors.productDark900,
        },
        productMarketingWindowHeadingLight: {
            color: colors.productLight900,
        },
        productMarketingWindowBodyDark: {
            color: colors.productDark800,
        },
        productMarketingWindowBodyLight: {
            color: colors.productLight800,
        },
        productMarketingWindowDismissButtonDark: {
            backgroundColor: colors.productDark400,
        },
        productMarketingWindowDismissButtonLight: {
            backgroundColor: colors.productLight400,
        },
        productMarketingWindowDismissButtonHovered: {
            backgroundColor: theme.buttonHoveredBGReversed,
        },
        productMarketingWindowDismissButtonTextDark: {
            color: colors.productDark900,
        },
        productMarketingWindowDismissButtonTextLight: {
            color: colors.productLight900,
        },

        cardBadgeText: {
            color: colors.white,
            fontSize: variables.fontSizeExtraSmall,
        },

        border: {
            borderWidth: 1,
            borderRadius: variables.componentBorderRadius,
            borderColor: theme.border,
        },
        searchRouterBorder: {
            borderWidth: 1,
            borderRadius: variables.componentBorderRadius,
            borderColor: theme.bordersBold,
        },

        /**
         * Matches the border and padding of editableCell so column headers stay
         * visually aligned with their editable cells.
         */
        editableCellHeader: {
            borderWidth: variables.editableCellBorderWidth,
            borderRadius: variables.componentBorderRadius,
            borderColor: 'transparent',
            paddingHorizontal: variables.editableCellPadding,
        },

        editableCell: {
            width: '100%',
            borderWidth: variables.editableCellBorderWidth,
            borderRadius: variables.componentBorderRadius,
            borderColor: 'transparent',
            padding: variables.editableCellPadding,
            height: 'auto',
            minHeight: variables.editableCellHeight,
            overflow: 'hidden',
            justifyContent: 'center',
        },

        editableCellColumn: {
            alignSelf: 'stretch',
            justifyContent: 'center',
        },

        editableCellEditButtonContainer: {
            position: 'absolute',
            top: 0,
            bottom: 0,
            justifyContent: 'center',
        },

        editableCellEditButtonContainerLeft: {
            left: variables.editableCellPadding,
        },

        editableCellEditButtonContainerRight: {
            right: variables.editableCellPadding,
        },

        editableCellEditButton: {
            width: variables.editableCellEditButtonSize,
            height: variables.editableCellEditButtonSize,
            borderRadius: variables.componentBorderRadiusCircle,
            backgroundColor: theme.buttonDefaultBG,
            justifyContent: 'center',
            alignItems: 'center',
        },

        editableCellEditButtonActive: {
            backgroundColor: theme.buttonHoveredBG,
        },

        editableCellFocus: {
            borderColor: theme.borderFocus,
            backgroundColor: theme.appBG,
        },

        /** Suppresses all visual styling on TextInput when rendered inside EditableCell */
        editableCellInputStyle: {
            padding: 0,
            borderWidth: 0,
            borderColor: 'transparent',
            borderRadius: 0,
            backgroundColor: 'transparent',
            height: '100%',
            minHeight: 0,
            fontSize: variables.fontSizeNormal,
        },

        editableCellMultilineInputStyle: {
            height: 'auto',
        },

        editableCellSymbolStyle: {
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            color: theme.textSupporting,
            fontSize: variables.fontSizeNormal,
            lineHeight: variables.fontSizeNormalHeight,
        },

        borderColorFocus: {
            borderColor: theme.borderFocus,
        },

        borderColorDanger: {
            borderColor: theme.danger,
        },

        textInputDisabledContainer: {
            // Adding disabled color theme to indicate user that the field is not editable.
            backgroundColor: theme.highlightBG,
            borderColor: theme.borderLighter,
        },

        textInputDisabled: {
            // Adding browser specific style to bring consistency between Safari and other platforms.
            // Applying the Webkit styles only to browsers as it is not available in native.
            ...(getBrowser()
                ? {
                      WebkitTextFillColor: theme.textSupporting,
                      WebkitOpacity: 1,
                  }
                : {}),
            color: theme.textSupporting,
        },

        uploadFileViewTextContainer: {
            paddingHorizontal: 40,
            ...sizing.w100,
        },

        cameraView: {
            flex: 1,
            overflow: 'hidden',
            borderRadius: variables.componentBorderRadiusXLarge,
            borderStyle: 'solid',
            borderWidth: variables.componentBorderWidth,
            backgroundColor: theme.highlightBG,
            borderColor: theme.appBG,
            display: 'flex',
            justifyContent: 'center',
            justifyItems: 'center',
        },

        cameraFocusIndicator: {
            position: 'absolute',
            left: -32,
            top: -32,
            width: 64,
            height: 64,
            borderRadius: 32,
            borderWidth: 2,
            borderColor: theme.white,
            pointerEvents: 'none',
        },

        permissionView: {
            paddingVertical: variables.permissionViewPaddingVertical,
            paddingHorizontal: variables.permissionViewPaddingHorizontal,
            alignItems: 'center',
            justifyContent: 'center',
        },

        invisiblePDF: {
            position: 'absolute',
            opacity: 0,
            width: 1,
            height: 1,
        },

        headerAnonymousFooter: {
            color: theme.heading,
            ...FontUtils.fontFamily.platform.EXP_NEW_KANSAS_MEDIUM,
            fontSize: variables.fontSizeXLarge,
            lineHeight: variables.lineHeightXXLarge,
        },

        headerText: {
            color: theme.heading,
            ...FontUtils.fontFamily.platform.EXP_NEUE_BOLD,
            fontSize: variables.fontSizeNormal,
        },

        reportOptions: {
            marginLeft: 8,
        },

        chatItemComposeSecondaryRow: {
            height: CONST.CHAT_FOOTER_SECONDARY_ROW_HEIGHT,
            marginBottom: CONST.CHAT_FOOTER_SECONDARY_ROW_PADDING,
            marginTop: CONST.CHAT_FOOTER_SECONDARY_ROW_PADDING,
        },

        /**
         * The secondary row reserves a fixed height so that the typing indicator appearing and disappearing never
         * shifts the compose box. On mobile web in landscape that costs scarce vertical space for a row that is empty
         * most of the time, so there it collapses to its content and accepts the shift instead.
         */
        chatItemComposeSecondaryRowCompact: {
            marginTop: 0,
            marginBottom: CONST.CHAT_FOOTER_SECONDARY_ROW_PADDING,
        },

        chatItemComposeSecondaryRowSubText: {
            color: theme.textSupporting,
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            fontSize: variables.fontSizeSmall,
            lineHeight: variables.lineHeightSmall,
        },

        chatItemComposeSecondaryRowOffset: {
            marginLeft: variables.chatInputSpacing,
        },

        offlineIndicatorContainer: {
            height: CONST.OFFLINE_INDICATOR_HEIGHT,
        },

        deletedAttachmentIndicator: {
            zIndex: 20,
            width: '100%',
            height: '100%',
            overflow: 'hidden',
        },

        deletedIndicatorOverlay: {
            opacity: 0.8,
        },

        // Actions
        actionAvatar: {
            borderRadius: 20,
        },

        componentHeightLarge: {
            height: variables.inputHeight,
        },

        componentSizeNormal: {
            height: variables.componentSizeNormal,
            width: variables.componentSizeNormal,
        },

        calendarHeader: {
            height: 50,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            ...userSelect.userSelectNone,
        },

        calendarDayRoot: {
            flex: 1,
            height: CONST.CALENDAR_PICKER_DAY_HEIGHT,
            justifyContent: 'center',
            alignItems: 'center',
            ...userSelect.userSelectNone,
        },

        calendarBodyContainer: {
            height: CONST.CALENDAR_PICKER_DAY_HEIGHT * CONST.MAX_CALENDAR_PICKER_ROWS,
        },
        calendarWeekContainer: {
            height: CONST.CALENDAR_PICKER_DAY_HEIGHT,
        },

        calendarDayContainer: {
            width: 30,
            height: 30,
            justifyContent: 'center',
            alignItems: 'center',
            borderRadius: 15,
            overflow: 'hidden',
        },

        buttonDefaultBG: {
            backgroundColor: theme.buttonDefaultBG,
        },

        buttonHoveredBG: {
            backgroundColor: theme.buttonHoveredBG,
        },

        textInputContainer: {
            flex: 1,
            justifyContent: 'center',
            height: '100%',
            backgroundColor: theme.appBG,
            overflow: 'hidden',
            borderWidth: 1,
            padding: 8,
            paddingBottom: 0,
            borderRadius: 8,
            borderColor: theme.bordersBold,
        },

        cannotBeEditedSplitInputContainer: {
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 4,
            marginVertical: 15,
            borderWidth: 1,
            borderColor: 'transparent',
        },

        removeSpacing: {
            marginVertical: 0,
            paddingHorizontal: 0,
        },

        outlinedButton: {
            backgroundColor: 'transparent',
            borderColor: theme.border,
            borderWidth: 1,
        },

        optionRowAmountInput: {
            textAlign: 'right',
        },

        optionRowPercentInputContainer: {
            width: variables.splitExpensePercentageWidth,
        },

        optionRowPercentInput: {
            marginRight: 2,
        },

        textInputLabelContainer: {
            position: 'absolute',
            left: 8,
            paddingRight: 16,
            top: 0,
            width: '100%',
            zIndex: 1,
            transformOrigin: 'left center',
        } satisfies ViewStyle & {transformOrigin?: string},

        textInputLabel: {
            fontSize: fontScale.text,
            color: theme.textSupporting,
            ...fontFamilyScale.regular,
        },

        textInputLabelBackground: {
            position: 'absolute',
            top: 0,
            width: '100%',
            height: 23,
            backgroundColor: theme.componentBG,
        },

        baseTextInput: {
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            fontSize: variables.fontSizeNormal,
            lineHeight: variables.lineHeightXLarge,
            color: theme.text,
            paddingTop: variables.inputPaddingTop,
            paddingBottom: variables.inputPaddingBottom,
            paddingLeft: 0,
            borderWidth: 0,
        },

        textInputMultiline: {
            scrollPadding: '23px 0 0 0',
        },

        textInputMultilineContainer: {
            height: '100%',
            paddingTop: variables.inputPaddingTop,
        },

        textInputLeftIconContainer: {
            justifyContent: 'center',
            paddingRight: 8,
        },

        secureInput: {
            borderTopRightRadius: 0,
            borderBottomRightRadius: 0,
        },

        textInput: {
            backgroundColor: 'transparent',
            borderRadius: variables.componentBorderRadiusNormal,
            height: variables.inputComponentSizeNormal,
            borderColor: theme.bordersBold,
            borderWidth: 1,
            color: theme.text,
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            fontSize: variables.fontSizeNormal,
            paddingLeft: 12,
            paddingRight: 12,
            paddingTop: 10,
            paddingBottom: 10,
            verticalAlign: 'middle',
        },

        textInputPrefixWrapper: {
            position: 'absolute',
            left: 0,
            top: 0,
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            paddingTop: variables.inputPaddingTop,
            paddingBottom: variables.inputPaddingBottom,
            height: '100%',
        },

        // In a multi-line input the prefix sits on the first line. A full-height box would centre it in the whole input, and on native
        // its paddings would leave no room for the text while the input is still one line tall.
        textInputPrefixWrapperMultiline: {
            alignItems: 'flex-start',
            height: 'auto',
        },

        textInputSuffixWrapper: {
            position: 'absolute',
            right: 0,
            top: 0,
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            paddingTop: variables.inputPaddingTop,
            paddingBottom: variables.inputPaddingBottom,
        },

        textInputPrefix: {
            color: theme.text,
            ...fontFamilyScale.regular,
            fontSize: fontScale.text,
            verticalAlign: 'middle',
        },

        textInputSuffix: {
            color: theme.text,
            ...fontFamilyScale.regular,
            fontSize: fontScale.text,
            verticalAlign: 'middle',
        },

        pickerContainer: {
            borderBottomWidth: 2,
            paddingLeft: 0,
            borderStyle: 'solid',
            borderColor: theme.bordersBold,
            justifyContent: 'center',
            backgroundColor: 'transparent',
            height: variables.inputHeight,
            overflow: 'hidden',
        },

        pickerContainerSmall: {
            height: variables.inputHeightSmall,
        },

        pickerLabel: {
            position: 'absolute',
            left: 0,
            top: 6,
            zIndex: 1,
        },
        inputDisabled: {
            backgroundColor: theme.highlightBG,
            color: theme.icon,
        },

        labelStrong: {
            ...textVariants.labelStrong,
        },

        textLabelSupporting: {
            ...fontFamilyScale.regular,
            fontSize: fontScale.label,
            color: theme.textSupporting,
        },

        textLabelSupportingEmptyValue: {
            ...fontFamilyScale.regular,
            fontSize: fontScale.text,
            color: theme.textSupporting,
        },

        textLabelSupportingNormal: {
            ...fontFamilyScale.regular,
            fontSize: fontScale.label,
            color: theme.textSupporting,
        },

        textLabelError: {
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            fontSize: variables.fontSizeLabel,
            color: theme.textError,
        },

        textFileUpload: {
            ...headlineFont,
            fontSize: variables.fontSizeXLarge,
            color: theme.text,
            textAlign: 'center',
        },

        textDropZone: {
            ...headlineFont,
            fontSize: variables.fontSizeXLarge,
            textAlign: 'center',
        },

        subTextFileUpload: {
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            lineHeight: variables.lineHeightLarge,
            textAlign: 'center',
            color: theme.text,
        },

        furtherDetailsText: {
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            fontSize: variables.fontSizeSmall,
            color: theme.textSupporting,
        },

        lh14: {
            lineHeight: variables.lineHeightSmall,
        },

        lh16: {
            lineHeight: 16,
        },

        lh20: {
            lineHeight: 20,
        },

        lh140Percent: toTextStyle({
            lineHeight: '140%',
        }),

        formHelp: {
            color: theme.textSupporting,
            fontSize: variables.fontSizeLabel,
            lineHeight: variables.lineHeightNormal,
            marginBottom: 4,
        },

        formError: {
            color: theme.textError,
            fontSize: variables.fontSizeLabel,
            lineHeight: variables.lineHeightNormal,
            marginBottom: 4,
        },

        formSuccess: {
            color: theme.success,
            fontSize: variables.fontSizeLabel,
            lineHeight: 18,
            marginBottom: 4,
        },

        signInPage: {
            backgroundColor: theme.highlightBG,
            minHeight: '100%',
            flex: 1,
        },

        signInPageHeroCenter: {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            justifyContent: 'center',
            alignItems: 'center',
        },

        signInPageGradient: {
            height: '100%',
            width: 540,
            position: 'absolute',
            top: 0,
            left: 0,
        },

        signInPageGradientMobile: {
            height: 300,
            width: '100%',
            position: 'absolute',
            top: 0,
            left: 0,
        },

        signInBackground: {
            position: 'absolute',
            bottom: 0,
            left: 0,
            minHeight: 700,
        },

        signInPageInner: {
            marginLeft: 'auto',
            marginRight: 'auto',
            height: '100%',
            width: '100%',
        },

        signInPageContentTopSpacer: {
            maxHeight: 132,
            minHeight: 24,
        },

        signInPageContentTopSpacerSmallScreens: {
            maxHeight: 132,
            minHeight: 45,
        },

        signInPageLeftContainer: {
            paddingLeft: 40,
            paddingRight: 40,
        },

        signInPageLeftContainerWide: {
            maxWidth: variables.sideBarWidth,
        },

        signInPageWelcomeFormContainer: {
            maxWidth: CONST.SIGN_IN_FORM_WIDTH,
        },

        signInPageWelcomeTextContainer: {
            width: CONST.SIGN_IN_FORM_WIDTH,
        },

        changeExpensifyLoginLinkContainer: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            ...wordBreak.breakWord,
        },

        searchSplitContainer: {
            flex: 1,
            flexDirection: 'row',
        },

        searchSidebar: {
            height: '100%',
            backgroundColor: theme.sidebar,
            justifyContent: 'space-between',
            borderRightWidth: 1,
            borderColor: theme.border,
            overflow: 'hidden',
        },

        // Sidebar Styles
        sidebar: {
            backgroundColor: theme.sidebar,
            height: '100%',
        },

        canvasContainer: {
            // Adding border to prevent a bug with the appearance of lines during gesture events for MultiGestureCanvas
            borderWidth: 1,
            borderColor: theme.appBG,
        },

        floatingActionButton: {
            backgroundColor: theme.success,
            height: variables.componentSizeLarge,
            width: variables.componentSizeLarge,
            borderRadius: variables.componentBorderRadiusCircle,
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: theme.shadow,
        },

        // The view of a button in the vertical bar. UIKit pads it above and below, so it is shorter than the button by that
        // padding: the button spills into it and two buttons keep the same gap they have when they float.
        verticalBarItem: {
            width: variables.iosVerticalBarItemSize,
            height: variables.iosVerticalBarItemSize - 2 * variables.iosVerticalBarItemViewPadding,
        },

        // A modal's bar: full height along the vertical bar's edge, over the content.
        modalVerticalBar: {
            position: 'absolute',
            top: 0,
            bottom: 0,
            zIndex: variables.modalVerticalBarZIndex,
        },

        // A floating button is larger than the items UIKit draws in the vertical bar, so there it takes their size. Its icon keeps its own.
        verticalBarItemButton: {
            width: variables.iosVerticalBarItemSize,
            height: variables.iosVerticalBarItemSize,
        },

        floatingActionButtonSmall: {
            width: variables.componentSizeNormal,
            height: variables.componentSizeNormal,
            boxShadow: 'none',
        },

        // The liquid glass behind the icon draws the button's surface and its own depth.
        floatingActionButtonGlass: {
            backgroundColor: 'transparent',
            boxShadow: 'none',
        },

        // The liquid glass behind the rows draws the card's surface and its own depth, with the rounder corners of the glass bar.
        moreMenuCardGlass: {
            backgroundColor: 'transparent',
            boxShadow: 'none',
            borderRadius: variables.componentBorderRadiusXLarge,
        },

        floatingButtonGlass: {
            borderRadius: variables.componentBorderRadiusCircle,
        },

        floatingCameraButton: {
            position: 'absolute',
            // floatingActionButton top property value (componentSizeLarge + 16) +
            // + floatingCameraButton height (componentSizeLarge) + gap (12) = 2 * componentSizeLarge + 28
            top: 2 * -variables.componentSizeLarge - 28,
            right: variables.floatingActionButtonRightOffset,
            zIndex: 10,
        },

        floatingActionButtonPosition: {
            position: 'absolute',
            top: -variables.componentSizeLarge - 16,
            right: variables.floatingActionButtonRightOffset,
            zIndex: 10,
        },

        // Lines the button's bottom up with the bottom of the landscape tab bar it sits beside.
        floatingActionButtonPositionLandscape: {
            top: variables.floatingTabBarLandscapeHeight - variables.componentSizeLarge,
        },

        // Keeps the same 12px gap above the floating action button as in portrait.
        floatingCameraButtonLandscape: {
            top: variables.floatingTabBarLandscapeHeight - 2 * variables.componentSizeLarge - 12,
        },

        // Takes the debug row out of the flow, so the floating buttons beside the landscape bar stay anchored to the
        // bar's top, and keeps it from reaching under them.
        debugTabViewMobileWebLandscape: {
            position: 'absolute',
            bottom: '100%',
            marginRight: floatingTabBarLandscapeRightMargin,
        },

        // Keeps the footer's content clear of the floating (+) button, which sits over its right end on narrow layouts.
        searchPageFooterFABClearance: {
            // The button's offset from the edge, its width and a 12px gap before the footer content.
            paddingRight: variables.floatingActionButtonRightOffset + variables.componentSizeLarge + 12,
        },

        floatingGpsButton: {
            position: 'absolute',
            top: -variables.componentSizeSmall - 16,
            alignSelf: 'center',
            zIndex: 10,
        },

        topBarLabel: {
            color: theme.text,
            fontSize: fontScale.h2,
            lineHeight: lineHeightScale.h2,
            ...fontFamilyScale.heading,
        },

        onboardingNavigatorOuterView: {
            flex: 1,
            justifyContent: 'center',
            alignItems: 'center',
        },

        onlyEmojisText: {
            fontSize: variables.fontSizeOnlyEmojis,
            lineHeight: variables.fontSizeOnlyEmojisHeight,
        },

        onlyEmojisTextLineHeight: {
            lineHeight: variables.fontSizeOnlyEmojisHeight,
        },

        emojisWithTextFontSizeAligned: {
            fontSize: variables.fontSizeEmojisWithinText,
            marginVertical: -7,
        },

        customEmojiFontAlignment: {
            marginTop: -variables.fontSizeNormal,
        },

        emojisFontFamily: {
            fontFamily: FontUtils.fontFamily.platform.SYSTEM.fontFamily,
        },

        emojisWithTextFontSize: {
            fontSize: variables.fontSizeEmojisWithinText,
        },

        emojisWithTextFontFamily: {
            fontFamily: FontUtils.fontFamily.platform.SYSTEM.fontFamily,
        },

        onboardingHeaderContainer: {
            height: 52,
            paddingHorizontal: 20,
            paddingVertical: 16,
            marginTop: 8,
            justifyContent: 'center',
            alignItems: 'flex-start',
        },

        onboardingStickyHeaderContainer: {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 1,
            backgroundColor: theme.componentBG,
        },

        createMenuContainer: {
            width: variables.sideBarWidth - 40,
            paddingVertical: variables.componentBorderRadiusLarge,
        },

        compactPopoverMenuItemBase: compactPopoverMenuItemBaseStyle,

        compactPopoverMenuItem: {
            ...compactPopoverMenuItemBaseStyle,
            height: variables.componentSizeLarge,
        },

        createMenuHeaderText: {
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            fontSize: variables.fontSizeLabel,
            color: theme.textSupporting,
        },

        popoverMenuItem: {
            flexDirection: 'row',
            borderRadius: 0,
            paddingHorizontal: menuItemHorizontalPadding,
            paddingVertical: 12,
            justifyContent: 'space-between',
            width: '100%',
        },

        popoverMenuIcon: {
            width: variables.componentSizeNormal,
            justifyContent: 'center',
            alignItems: 'center',
        },

        rightLabelMenuItem: {
            fontSize: variables.fontSizeLabel,
            color: theme.textSupporting,
        },

        popoverMenuText: {
            fontSize: variables.fontSizeNormal,
            color: theme.heading,
        },

        popoverInnerContainer: {
            paddingTop: 0, // adjusting this because the mobile modal adds additional padding that we don't need for our layout
            backgroundColor: theme.modalBackground,
        },

        chatLinkRowPressable: {
            minWidth: 0,
            textDecorationLine: 'none',
            flex: 1,
        },

        sidebarLink: {
            textDecorationLine: 'none',
        },

        sidebarLinkInner: {
            alignItems: 'center',
            flexDirection: 'row',
            paddingLeft: 20,
            paddingRight: 20,
        },

        sidebarLinkInnerLHN: {
            alignItems: 'center',
            flexDirection: 'row',
            paddingLeft: 8,
            paddingRight: 8,
            marginHorizontal: 12,
            borderRadius: variables.componentBorderRadiusNormal,
        },

        sidebarLinkText: {
            color: theme.textSupporting,
            fontSize: variables.fontSizeNormal,
            textDecorationLine: 'none',
            overflow: 'hidden',
        },

        sidebarLinkHover: {
            backgroundColor: theme.sidebarHover,
        },

        sidebarLinkActive: {
            backgroundColor: theme.activeComponentBG,
            textDecorationLine: 'none',
        },

        sidebarLinkTextBold: {
            ...FontUtils.fontFamily.platform.EXP_NEUE_BOLD,
            color: theme.heading,
        },

        optionItemAvatarNameWrapper: {
            minWidth: 0,
            flex: 1,
        },

        optionDisplayName: {
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            minHeight: variables.alternateTextHeight,
            lineHeight: variables.lineHeightXLarge,
            ...whiteSpace.noWrap,
        },

        optionDisplayNameCompact: {
            minWidth: 'auto',
            flexBasis: 'auto',
            flexGrow: 0,
            flexShrink: 1,
        },

        displayNameTooltipEllipsis: {
            position: 'absolute',
            opacity: 0,
            right: 0,
            bottom: 0,
        },

        optionAlternateText: {
            minHeight: variables.alternateTextHeight,
            lineHeight: variables.lineHeightXLarge,
        },

        optionAlternateTextCompact: {
            flexShrink: 1,
            flexGrow: 1,
            flexBasis: 'auto',
            ...optionAlternateTextPlatformStyles,
        },

        optionRow: {
            minHeight: variables.optionRowHeight,
            paddingTop: 12,
            paddingBottom: 12,
        },

        optionRowDisabled: {
            color: theme.textSupporting,
        },

        optionRowCompact: {
            minHeight: variables.optionRowHeightCompact,
            paddingTop: 12,
            paddingBottom: 12,
        },

        optionRowCompactMinHeight: {
            minHeight: variables.optionRowHeightCompact,
        },

        // Sits flush against the right edge of a report field whose input has `noRightBorderRadius`, so the input's
        // right border reads as a divider and the two look like one segmented field.
        reportFieldDeleteButton: {
            width: variables.componentSizeLarge,
            // Matches the input beside it, whose height follows the device font scale
            height: variables.inputHeight,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.appBG,
            borderWidth: 1,
            borderLeftWidth: 0,
            borderTopRightRadius: variables.componentBorderRadiusNormal,
            borderBottomRightRadius: variables.componentBorderRadiusNormal,
            borderColor: theme.bordersBold,
        },

        optionsListSectionHeader: {
            marginTop: 8,
            marginBottom: 4,
        },

        emptyWorkspaceIllustrationStyle: {
            marginTop: 12,
            marginBottom: -20,
        },

        emptyWorkspaceListStaticIllustrationStyle: {
            width: 203,
            height: 166,
        },

        emptyDomainListStaticIllustrationStyle: {
            width: 274,
            height: 178,
        },

        domainAlreadyExistsIllustrationStyle: {
            width: 180,
            height: 164,
        },

        appContent: {
            backgroundColor: theme.appBG,
            overflow: 'hidden',
        },

        appContentHeader: {
            justifyContent: 'center',
            display: 'flex',
            paddingRight: 20,
        },

        appContentHeaderTitle: {
            alignItems: 'center',
            flexDirection: 'row',
        },

        LHNToggle: {
            alignItems: 'center',
            justifyContent: 'center',
            paddingRight: 10,
        },

        chatContentScrollView: {
            flexGrow: 1,
            justifyContent: 'flex-start',
            paddingBottom: 16,
            ...chatContentScrollViewPlatformStyles,
        },

        // Chat Item
        chatItem: {
            display: 'flex',
            flexDirection: 'row',
            paddingTop: 8,
            paddingBottom: 8,
            paddingLeft: 20,
            paddingRight: 20,
        },

        chatItemRightGrouped: {
            flexGrow: 1,
            flexShrink: 1,
            flexBasis: 0,
            position: 'relative',
            marginLeft: variables.chatInputSpacing,
        },

        chatItemRight: {
            flexGrow: 1,
            flexShrink: 1,
            flexBasis: 'auto',
            position: 'relative',
        },

        // The action behind an Inbox row, uncovered as the row is swiped from one of its edges.
        lhnEdgeSwipePanel: {
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            flexDirection: 'row',
            alignItems: 'center',
        },

        // As wide as the swipe that runs the action, so the icon and its label are in full view by the time the action is armed.
        lhnEdgeSwipeAction: {
            width: CONST.LHN_EDGE_SWIPE.TRIGGER_DISTANCE,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 4,
        },

        lhnEdgeSwipeRow: {
            backgroundColor: theme.sidebar,
        },

        lhnEdgeSwipePinPanel: {
            justifyContent: 'flex-start',
            backgroundColor: theme.success,
        },

        lhnEdgeSwipeReadPanel: {
            justifyContent: 'flex-end',
            backgroundColor: theme.link,
        },

        // The quick actions of an Inbox row sit small in the row's top right corner while the mouse is on the row.
        lhnRowHoverActions: {
            position: 'absolute',
            top: 2,
            right: 12,
            zIndex: 8,
            transform: [{scale: variables.lhnRowHoverActionsScale}],
            transformOrigin: 'top right',
            ...cursor.cursorDefault,
        },

        // Keeps the messages of a chat preview in line when a grouped one has no avatar.
        chatPeekAvatarColumn: {
            width: variables.avatarSizeSmall,
        },

        chatItemMessageHeader: {
            alignItems: 'center',
            display: 'flex',
            flexDirection: 'row',
            flexWrap: 'nowrap',
        },

        chatItemMessageHeaderSender: {
            color: theme.heading,
            ...FontUtils.fontFamily.platform.EXP_NEUE_BOLD,
            fontSize: variables.fontSizeNormal,
            lineHeight: variables.lineHeightXLarge,
            ...wordBreak.breakWord,
        },

        chatItemMessageHeaderTimestamp: {
            flexShrink: 0,
            color: theme.textSupporting,
            fontSize: variables.fontSizeSmall,
            paddingTop: 2,
        },

        chatItemMessageHeaderPolicy: {
            color: theme.textSupporting,
            fontSize: variables.fontSizeSmall,
        },

        chatItemMessage: {
            color: theme.text,
            fontSize: variables.fontSizeNormal,
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            lineHeight: variables.lineHeightXLarge,
            maxWidth: '100%',
            ...whiteSpace.preWrap,
            ...wordBreak.breakWord,
        },

        chatDelegateMessage: {
            color: theme.textSupporting,
            fontSize: 11,
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            lineHeight: variables.lineHeightXLarge,
            maxWidth: '100%',
            ...whiteSpace.preWrap,
            ...wordBreak.breakWord,
        },

        renderHTMLTitle: {
            color: theme.text,
            fontSize: variables.fontSizeNormal,
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            lineHeight: variables.lineHeightXLarge,
            maxWidth: '100%',
            ...whiteSpace.preWrap,
            ...wordBreak.breakWord,
        },

        renderHTML: {
            maxWidth: '100%',
            ...whiteSpace.preWrap,
            ...wordBreak.breakWord,
        },

        chatItemFullComposeRow: {
            ...sizing.h100,
        },

        chatItemComposeBoxColor: {
            borderColor: theme.bordersBold,
        },

        chatItemComposeBoxFocusedColor: {
            borderColor: theme.borderFocus,
        },

        chatItemComposeBox: {
            backgroundColor: theme.componentBG,
            borderWidth: 1,
            borderRadius: variables.componentBorderRadiusRounded,
            minHeight: variables.componentSizeMedium,
        },

        chatItemFullComposeBox: {
            ...flex.flex1,
            ...sizing.h100,
        },

        chatFooter: {
            paddingLeft: 20,
            paddingRight: 20,
            display: 'flex',
            backgroundColor: theme.appBG,
        },

        chatFooterFullCompose: {
            height: '100%',
            paddingTop: 20,
        },

        conciergeAskColumn: {
            width: '100%',
            maxWidth: variables.conciergeAskColumnMaxWidth,
            alignSelf: 'center',
        },

        chatItemDraft: {
            display: 'flex',
            flexDirection: 'row',
            paddingTop: 8,
            paddingBottom: 8,
            paddingLeft: 20,
            paddingRight: 20,
        },

        chatItemReactionsDraftRight: {
            marginLeft: 52,
        },

        // Be extremely careful when editing the compose styles, as it is easy to introduce regressions.
        // Make sure you run the following tests against any changes: #12669
        textInputCompose: addOutlineWidth(
            theme,
            {
                backgroundColor: theme.componentBG,
                borderColor: theme.bordersBold,
                color: theme.text,
                ...FontUtils.fontFamily.platform.EXP_NEUE,
                fontSize: variables.fontSizeNormal,
                borderWidth: 0,
                height: 'auto',
                lineHeight: variables.lineHeightXLarge,
                ...overflowXHidden,

                // On Android, multiline TextInput with height: 'auto' will show extra padding unless they are configured with
                // paddingVertical: 0, alignSelf: 'center', and verticalAlign: 'middle'

                paddingRight: variables.avatarChatSpacing,
                paddingLeft: variables.composerTextInputPaddingLeft,
                paddingTop: 0,
                paddingBottom: 0,
                alignSelf: 'center',
                verticalAlign: 'middle',
                ...(Platform.OS === 'android' && {
                    height: undefined,
                    lineHeight: undefined,
                    flexGrow: 1,
                    flexShrink: 1,
                }),

                // On iOS, negative margin adjusts frame position for correct VoiceOver focus order. See #77499.
                ...(Platform.OS === 'ios' && {
                    marginTop: -5,
                    paddingTop: 5,
                }),
            },
            0,
        ),

        textInputFullCompose: {
            alignSelf: 'stretch',
            flex: 1,
            maxHeight: '100%',
            verticalAlign: 'top',
        },

        textInputCollapseCompose: {
            maxHeight: '100%',
            flex: 4,
        },

        // composer padding should not be modified unless thoroughly tested against the cases in this PR: #12669
        textInputComposeSpacing: {
            paddingVertical: 5,
            ...flex.flexRow,
            flex: 1,
        },

        chatItemSubmitButton: {
            alignSelf: 'flex-end',
            borderRadius: variables.componentBorderRadiusRounded,
            backgroundColor: theme.transparent,
            height: 40,
            padding: 10,
            margin: 3,
            justifyContent: 'center',
        },

        emojiPickerContainer: {
            backgroundColor: theme.componentBG,
        },

        emojiHeaderContainer: {
            backgroundColor: theme.componentBG,
            display: 'flex',
            height: CONST.EMOJI_PICKER_HEADER_HEIGHT,
            justifyContent: 'center',
        },

        emojiSkinToneTitle: {
            ...spacing.pv1,
            ...FontUtils.fontFamily.platform.EXP_NEUE_BOLD,
            color: theme.heading,
            fontSize: variables.fontSizeSmall,
        },

        // Emoji Picker Styles
        emojiText: {
            textAlign: 'center',
            fontSize: variables.emojiSize,
            ...spacing.pv0,
            ...spacing.ph0,
            lineHeight: variables.emojiLineHeight,
        },

        emojiItem: {
            width: '100%',
            textAlign: 'center',
            borderRadius: 8,
            paddingTop: 2,
            paddingBottom: 2,
            height: CONST.EMOJI_PICKER_ITEM_HEIGHT,
            flexShrink: 1,
            ...userSelect.userSelectNone,
        },

        emojiItemHighlighted: {
            transition: '0.2s ease',
            backgroundColor: theme.buttonDefaultBG,
        },

        emojiItemKeyboardHighlighted: {
            transition: '0.2s ease',
            borderWidth: 1,
            borderColor: theme.link,
            borderRadius: variables.buttonBorderRadius,
        },

        categoryShortcutButton: {
            flex: 1,
            borderRadius: 8,
            height: CONST.EMOJI_PICKER_ITEM_HEIGHT,
            alignItems: 'center',
            justifyContent: 'center',
        },

        chatItemEmojiButton: {
            alignSelf: 'flex-end',
            borderRadius: variables.buttonBorderRadius,
            height: 40,
            marginVertical: 3,
            paddingHorizontal: 10,
            justifyContent: 'center',
        },

        editChatItemEmojiWrapper: {
            marginRight: 3,
            alignSelf: 'flex-end',
        },

        composerSizeButton: {
            alignSelf: 'center',
            alignItems: 'center',
            height: COMPOSER_SIZE_BUTTON_SIZE,
            width: COMPOSER_SIZE_BUTTON_SIZE,
            padding: 6,
            marginHorizontal: COMPOSER_SIZE_BUTTON_MARGIN,
            borderRadius: variables.componentBorderRadiusRounded,
            backgroundColor: theme.transparent,
            justifyContent: 'center',
        },

        messageEditCancelButtonWrapper: {
            justifyContent: 'flex-end',
            paddingBottom: 3,
        },

        // Fixed-width column reserving the composer size button's footprint (button + its horizontal margins) so the
        // input width stays stable whether the button is centered or bottom-aligned.
        composerButtonColumn: {
            flexBasis: COMPOSER_SIZE_BUTTON_SIZE + COMPOSER_SIZE_BUTTON_MARGIN * 2,
            flexGrow: 0,
            flexShrink: 0,
        },

        // Absolute stack that fills the column height and reverses direction. The trailing element wraps away when
        // there isn't room, and the button stays anchored to the bottom (flex-start in a reversed column).
        composerButtonStack: {
            display: 'flex',
            flexDirection: 'column-reverse',
            flexWrap: 'wrap',
            justifyContent: 'flex-start',
            position: 'absolute',
            height: '100%',
            width: '100%',
            overflow: 'hidden',
            paddingVertical: COMPOSER_SIZE_BUTTON_MARGIN,
        },

        chatItemPDFAttachmentLoading: {
            backgroundColor: 'transparent',
            borderColor: theme.border,
            borderWidth: 1,
            borderRadius: variables.componentBorderRadiusNormal,
            ...flex.alignItemsCenter,
            ...flex.justifyContentCenter,
        },

        exampleCheckImage: {
            width: '100%',
            height: 80,
            borderColor: theme.border,
            borderWidth: 1,
            borderRadius: variables.componentBorderRadiusNormal,
        },

        singleAvatarXSmall: {
            height: variables.avatarSizeXSmall,
            width: variables.avatarSizeXSmall,
            backgroundColor: theme.icon,
            borderRadius: variables.avatarSizeXSmall / 2,
        },

        singleAvatarXxxSmall: {
            height: variables.avatarSizeXxxSmall,
            width: variables.avatarSizeXxxSmall,
            backgroundColor: theme.icon,
            borderRadius: variables.avatarSizeXxxSmall / 2,
        },

        singleAvatarXLarge: {
            height: variables.avatarSizeXLarge,
            width: variables.avatarSizeXLarge,
            backgroundColor: theme.icon,
            borderRadius: variables.avatarSizeXLarge,
        },

        singleAvatarXxLarge: {
            height: variables.avatarSizeXxLarge,
            width: variables.avatarSizeXxLarge,
            backgroundColor: theme.icon,
            borderRadius: variables.avatarSizeXxLarge,
        },

        secondAvatarXSmall: {
            position: 'absolute',
            right: -18,
            bottom: -18,
            borderWidth: variables.avatarBorderWidthSmall,
            borderRadius: (variables.avatarSizeXSmall + 2 * variables.avatarBorderWidthSmall) / 2,
            borderColor: 'transparent',
        },

        secondAvatarXxxSmall: {
            position: 'absolute',
            right: -14,
            bottom: -14,
            borderWidth: variables.avatarBorderWidthSmall,
            borderRadius: (variables.avatarSizeXxxSmall + 2 * variables.avatarBorderWidthSmall) / 2,
            borderColor: 'transparent',
        },

        secondAvatarXLarge: {
            position: 'absolute',
            right: -36,
            bottom: -36,
            borderWidth: variables.avatarBorderWidthDefault,
            borderRadius: variables.avatarSizeXLarge,
            borderColor: 'transparent',
        },

        secondAvatarXxLarge: {
            position: 'absolute',
            right: -42,
            bottom: -42,
            borderWidth: variables.avatarBorderWidthDefault,
            borderRadius: variables.avatarSizeXxLarge,
            borderColor: 'transparent',
        },

        secondAvatarSubscript: {
            position: 'absolute',
            right: -6,
            bottom: -6,
        },

        secondAvatarSubscriptXxxxLarge: {
            position: 'absolute',
            right: -10,
            bottom: -10,
        },

        secondAvatarSubscriptSmall: {
            position: 'absolute',
            bottom: -4,
            right: -4,
        },

        avatarInnerText: {
            color: theme.text,
            fontSize: variables.fontSizeSmall,
            lineHeight: undefined,
            marginLeft: -3,
            textAlign: 'center',
        },

        avatarInnerTextSmall: {
            color: theme.text,
            fontSize: variables.fontSizeExtraSmall,
            lineHeight: undefined,
            marginLeft: -2,
            textAlign: 'center',
            zIndex: 10,
        },

        emptyAvatar: {
            height: variables.avatarSizeMedium,
            width: variables.avatarSizeMedium,
        },

        emptyAvatarSmall: {
            height: variables.avatarSizeSmall,
            width: variables.avatarSizeSmall,
        },

        emptyAvatarXSmall: {
            height: variables.avatarSizeXSmall,
            width: variables.avatarSizeXSmall,
        },

        emptyAvatarXLarge: {
            height: variables.avatarSizeXLarge,
            width: variables.avatarSizeXLarge,
        },

        emptyAvatarXxxLarge: {
            height: variables.avatarSizeXxxLarge,
            width: variables.avatarSizeXxxLarge,
        },

        emptyAvatarXxxxLarge: {
            height: variables.avatarSizeXxxxLarge,
            width: variables.avatarSizeXxxxLarge,
        },

        emptyAvatarMargin: {
            marginRight: variables.avatarChatSpacing,
        },

        emptyAvatarMarginChat: {
            marginRight: variables.avatarChatSpacing - 12,
        },

        emptyAvatarMarginXSmall: {
            marginRight: variables.avatarChatSpacing - 4,
        },

        borderTop: {
            borderTopWidth: variables.borderTopWidth,
            borderColor: theme.border,
        },

        borderTopRounded: {
            borderTopWidth: 1,
            borderColor: theme.border,
            borderTopLeftRadius: variables.componentBorderRadiusNormal,
            borderTopRightRadius: variables.componentBorderRadiusNormal,
        },

        borderBottomRounded: {
            borderBottomWidth: 1,
            borderColor: theme.border,
            borderBottomLeftRadius: variables.componentBorderRadiusNormal,
            borderBottomRightRadius: variables.componentBorderRadiusNormal,
        },

        tableTopRadius: {
            borderTopLeftRadius: variables.componentBorderRadius,
            borderTopRightRadius: variables.componentBorderRadius,
        },

        tableTopLeftRadius: {
            borderTopLeftRadius: variables.componentBorderRadius,
        },

        tableBottomRadius: {
            borderBottomLeftRadius: variables.componentBorderRadius,
            borderBottomRightRadius: variables.componentBorderRadius,
        },

        tableBorder: {
            borderWidth: 1,
            borderColor: 'transparent',
        },

        resizeIndicator: {
            backgroundColor: theme.iconMenu,
        },

        tableRowHeightCompact: {
            minHeight: variables.tableRowHeightCompact,
        },

        tableRowHeight: {
            minHeight: variables.tableRowHeight,
        },

        tableRowVerticalPadding: {
            paddingVertical: variables.tableRowPaddingVertical,
        },

        tableRowVerticalPaddingCompact: {
            paddingVertical: variables.tableRowPaddingVerticalCompact,
        },

        // Let a stretched selection cell reach through the row's vertical padding, so its checkbox spans the row's full height
        tableRowSelectionCellPaddingBleed: {
            marginVertical: -variables.tableRowPaddingVertical,
        },
        tableRowSelectionCellPaddingBleedCompact: {
            marginVertical: -variables.tableRowPaddingVerticalCompact,
        },

        tableRowContentHeight: {
            minHeight: variables.tableRowHeight - variables.tableRowPaddingVertical * 2 - variables.borderTopWidth,
        },

        // A row with a message below its content gives the row's bottom padding to the message.
        tableRowContentHeightAboveMessage: {
            minHeight: variables.tableRowHeight - variables.tableRowPaddingVertical,
        },
        tableRowMessagePadding: {
            paddingBottom: variables.tableRowPaddingVertical,
        },

        tableRowContentHeightCompact: {
            minHeight: variables.tableRowHeightCompact - variables.tableRowPaddingVerticalCompact * 2 - variables.borderTopWidth,
        },

        tableHeaderContentHeight: {
            minHeight: variables.tableHeaderContentHeight,
        },

        htmlTable: {
            marginVertical: 8,
            borderRadius: variables.componentBorderRadius,
            backgroundColor: theme.highlightBG,
            overflow: 'hidden',
        },

        htmlTableHeaderRow: {
            flexDirection: 'row',
            alignItems: 'center',
            minHeight: variables.htmlTableHeaderRowMinHeight,
            paddingHorizontal: variables.tableRowPaddingHorizontal,
            borderBottomWidth: 1,
            borderColor: theme.border,
        },

        htmlTableRow: {
            flexDirection: 'row',
            alignItems: 'center',
            minHeight: variables.htmlTableRowMinHeight,
            paddingHorizontal: variables.tableRowPaddingHorizontal,
            borderBottomWidth: 1,
            borderColor: theme.border,
        },

        htmlTableLastRow: {
            borderBottomWidth: 0,
        },

        // A step past the hover background the surrounding comment uses, so a hovered row stays distinguishable
        // while the whole comment is also highlighted.
        htmlTableRowHovered: {
            backgroundColor: theme.activeComponentBG,
        },

        htmlTableChevronCell: {
            width: variables.htmlTableChevronColumnWidth,
            alignItems: 'flex-end',
        },

        htmlTableCell: {
            // A definite flexBasis with flexShrink: 0 gives every column a fixed width so a wide table keeps its size
            // and can be scrolled horizontally, and columns stay aligned across rows; flexGrow: 1 still lets columns
            // expand to fill the message width when the table is narrower than it.
            flexGrow: 1,
            flexShrink: 0,
            flexBasis: variables.htmlTableColumnMaxWidth,
            minWidth: variables.htmlTableColumnMinWidth,
            paddingEnd: 8,
        },

        htmlTableCellMaxWidth: {
            maxWidth: variables.htmlTableColumnMaxWidth,
        },

        htmlTableCellText: {
            color: theme.text,
            fontSize: variables.fontSizeNormal,
        },

        htmlTableHeaderCellText: {
            color: theme.textSupporting,
            fontSize: variables.fontSizeSmall,
        },

        borderBottom: {
            borderBottomWidth: 1,
            borderColor: theme.border,
        },

        borderNone: {
            borderWidth: 0,
            borderBottomWidth: 0,
        },
        borderTransparent: {
            borderColor: 'transparent',
        },

        borderRight: {
            borderRightWidth: 1,
            borderColor: theme.border,
        },

        borderLeft: {
            borderLeftWidth: 1,
            borderColor: theme.border,
        },

        pointerEventsNone,

        pointerEventsAuto,

        pointerEventsBoxNone,

        headerBar: {
            overflow: 'hidden',
            justifyContent: 'center',
            display: 'flex',
            paddingLeft: 20,
            width: '100%',
        },

        reportSearchHeaderBar: {
            justifyContent: 'center',
            display: 'flex',
            width: '100%',
            height: 40,
        },

        headerBarHeight: {
            height: variables.contentHeaderHeight,
        },

        headerBarNarrowHeight: {
            height: variables.contentHeaderNarrowHeight,
        },

        headerBarCompactHeight: {
            height: variables.contentHeaderCompactHeight,
        },

        imageViewContainer: {
            width: '100%',
            height: '100%',
            alignItems: 'center',
            justifyContent: 'center',
        },

        imageModalPDF: {
            flex: 1,
            backgroundColor: theme.modalBackground,
        },

        imageModalImageCenterContainer: {
            alignItems: 'center',
            flex: 1,
            justifyContent: 'center',
            width: '100%',
        },

        defaultAttachmentView: {
            backgroundColor: theme.sidebar,
            borderRadius: variables.componentBorderRadiusNormal,
            borderWidth: 1,
            borderColor: theme.border,
            flexDirection: 'row',
            padding: 20,
            alignItems: 'center',
        },

        notFoundTextHeader: {
            ...headlineFont,
            color: theme.heading,
            fontSize: variables.fontSizeXLarge,
            lineHeight: variables.lineHeightXXLarge,
            marginVertical: 20,
            textAlign: 'center',
        },

        blockingViewContainer: {
            paddingBottom: variables.contentHeaderHeight,
            maxWidth: 400,
            alignSelf: 'center',
        },

        searchBlockingErrorViewContainer: {
            paddingBottom: variables.contentHeaderHeight,
            maxWidth: 475,
            alignSelf: 'center',
        },

        companyCardsBlockingErrorViewContainer: {
            maxWidth: 475,
            alignSelf: 'center',
            flex: undefined,
        },

        selectBankStepIconSize: {
            width: variables.iconSizeExtraLarge,
            height: variables.iconSizeExtraLarge,
        },

        forcedBlockingViewContainer: {
            ...positioning.pFixed,
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: theme.appBG,
        },

        defaultModalContainer: {
            backgroundColor: theme.componentBG,
            borderColor: theme.transparent,
        },

        modalAnimatedContainer: {width: '100%'},

        modalContainerBox: {
            zIndex: 2,
            opacity: 1,
            backgroundColor: 'transparent',
        },

        modalBackdrop: {
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: 'black',
        },

        trialReminderIllustrationContainer: {
            // Fixed brand navy used as the illustration backdrop; intentionally not theme-dependent.
            backgroundColor: colors.blue800,
            height: CONST.CONFIRM_CONTENT_SVG_SIZE.HEIGHT,
        },

        reportActionContextMenuMiniButton: {
            height: 28,
            width: 28,
            ...flex.alignItemsCenter,
            ...flex.justifyContentCenter,
            borderRadius: variables.buttonBorderRadius,
        },

        reportActionSystemMessageContainer: {
            marginLeft: 42,
        },

        reportDetailsTitleContainer: {
            ...display.dFlex,
            ...flex.flexColumn,
            ...flex.alignItemsCenter,
        },

        reportSettingsVisibilityText: {
            textTransform: 'capitalize',
        },

        settingsPageBackground: {
            flexDirection: 'column',
            width: '100%',
            flexGrow: 1,
        },

        settingsPageBody: {
            width: '100%',
            justifyContent: 'space-around',
        },

        twoFactorAuthSection: {
            backgroundColor: theme.appBG,
            padding: 0,
            paddingTop: 8,
        },

        twoFactorLoadingContainer: {
            alignItems: 'center',
            justifyContent: 'center',
            height: 210,
        },

        twoFactorAuthCodesContainer: {
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 12,
        },

        twoFactorAuthCode: {
            ...FontUtils.fontFamily.platform.MONOSPACE,
            width: 112,
            textAlign: 'center',
        },

        twoFactorAuthCodesButton: {
            alignSelf: 'stretch',
        },

        twoFactorAuthCodesButtonWrapper: {
            marginTop: 20,
        },

        twoFactorAuthCopyCodeButton: {
            minWidth: 110,
        },

        anonymousRoomFooterLogo: {
            width: 88,
            marginLeft: 0,
            height: 20,
        },
        anonymousRoomFooterLogoTaglineText: {
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            fontSize: variables.fontSizeMedium,
            color: theme.text,
        },
        signInButtonAvatar: {
            width: 80,
        },

        anonymousRoomFooterSignInButton: {
            width: 110,
        },

        roomHeaderAvatarSize: {
            height: variables.componentSizeLarge,
            width: variables.componentSizeLarge,
        },

        roomHeaderAvatar: {
            backgroundColor: theme.appBG,
            borderRadius: variables.avatarSizeXxxLarge + 2 * variables.avatarBorderWidthLarge,
            borderColor: theme.componentBG,
            borderWidth: variables.avatarBorderWidthLarge,
        },

        roomHeaderAvatarOverlay: {
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: theme.overlay,
            opacity: variables.overlayOpacity,
            borderRadius: variables.avatarSizeXxxLarge + 2 * variables.avatarBorderWidthLarge,
        },

        avatarInnerTextChat: {
            color: theme.text,
            fontSize: variables.fontSizeXLarge,
            ...FontUtils.fontFamily.platform.EXP_NEW_KANSAS_MEDIUM,
            textAlign: 'center',
            position: 'absolute',
            width: variables.avatarSizeXxxLarge + 2 * variables.avatarBorderWidthLarge,
            left: -16,
        },

        pageWrapper: {
            width: '100%',
            alignItems: 'center',
            padding: 20,
        },
        numberPadWrapper: {
            width: '100%',
            alignItems: 'center',
            paddingHorizontal: 20,
        },

        numberWithSymbolFormInputContainerLandscape: {
            width: 400,
        },

        avatarSectionWrapper: {
            width: '100%',
            alignItems: 'center',
            paddingHorizontal: 20,
            paddingBottom: 20,
        },

        avatarSectionWrapperSkeleton: {
            width: '100%',
        },

        conciergeAnimatedAvatar: {
            width: variables.avatarSizeMedium,
            height: variables.avatarSizeMedium,
        },

        accountSettingsSectionContainer: {
            ...spacing.mt0,
            ...spacing.mb0,
            ...spacing.pt0,
        },

        centralPaneAnimation: {
            height: CONST.CENTRAL_PANE_ANIMATION_HEIGHT,
        },

        sectionTitle: {
            ...spacing.pv2,
            ...spacing.ph2,
            fontSize: 13,
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            lineHeight: 16,
            color: theme.textSupporting,
        },

        accountSettingsSectionTitle: {
            ...FontUtils.fontFamily.platform.EXP_NEUE_BOLD,
        },

        borderedContentCard: {
            borderWidth: 1,
            borderColor: theme.border,
            borderRadius: variables.componentBorderRadiusNormal,
        },

        borderedContentCardLarge: {
            borderWidth: 1,
            borderColor: theme.border,
            borderRadius: variables.componentBorderRadiusLarge,
        },

        sectionMenuItemTopDescription: {
            ...spacing.ph8,
            ...spacing.mhn8,
            width: 'auto',
        },

        subscriptionCardIcon: {
            padding: 10,
            backgroundColor: theme.border,
            borderRadius: variables.componentBorderRadius,
            height: variables.iconSizeExtraLarge,
            width: variables.iconSizeExtraLarge,
        },

        subscriptionAddedCardIcon: {
            padding: 10,
            backgroundColor: theme.buttonDefaultBG,
            borderRadius: variables.componentBorderRadius,
            height: variables.iconSizeExtraLarge,
            width: variables.iconSizeExtraLarge,
        },

        trialBannerBackgroundColor: {
            backgroundColor: theme.trialBannerBackgroundColor,
        },

        unreadIndicatorContainer: {
            position: 'absolute',
            top: -10,
            left: 0,
            width: '100%',
            height: 20,
            paddingHorizontal: 20,
            flexDirection: 'row',
            alignItems: 'center',
            zIndex: 1,
            ...cursor.cursorDefault,
        },

        topUnreadIndicatorContainer: {
            position: 'relative',
            width: '100%',
            /** 17 = height of the indicator 1px + 8px top and bottom */
            height: 17,
            paddingHorizontal: 20,
            flexDirection: 'row',
            alignItems: 'center',
            zIndex: 1,
            ...cursor.cursorDefault,
        },

        unreadIndicatorLine: {
            height: 1,
            backgroundColor: theme.unreadIndicator,
            flexGrow: 1,
            marginRight: 8,
            opacity: 0.5,
        },

        threadDividerLine: {
            height: 1,
            backgroundColor: theme.border,
            flexGrow: 1,
            marginLeft: 8,
            marginRight: 20,
        },

        dividerLine: {
            height: 1,
            maxHeight: 1,
            backgroundColor: theme.border,
            flexGrow: 1,
            ...spacing.mh5,
            ...spacing.mv3,
        },

        sectionDividerLine: {
            height: 1,
            backgroundColor: theme.border,
        },

        unreadIndicatorText: {
            color: theme.unreadIndicator,
            ...FontUtils.fontFamily.platform.EXP_NEUE_BOLD,
            fontSize: variables.fontSizeSmall,
            textTransform: 'capitalize',
        },

        threadDividerText: {
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            fontSize: variables.fontSizeSmall,
            textTransform: 'capitalize',
        },

        flipUpsideDown: {
            transform: [{rotate: '180deg'}],
        },

        // Use this instead of `flipUpsideDown` when the element being flipped has asymmetric horizontal padding.
        // `rotate(180deg)` turns the whole box about its centre, so it mirrors that padding too and the content
        // visibly slides sideways. Mirroring on the vertical axis leaves the box where it is, and looks identical
        // for content that is already symmetric left-to-right (a caret, a chevron, a tooltip pointer).
        flipUpsideDownInPlace: {
            transform: [{scaleY: -1}],
        },

        navigationScreenCardStyle: {
            height: '100%',
        },

        // Invisible frame for the stacked report flow. Clipping here would cut off the cards' shadows.
        RHPCenteredFrame: {
            right: variables.rhpFloatingCardMargin,
            height: '100%',
        },

        // Anchors the floating RHP card on web wide layout in place of `r0` and `h100`. Width comes from the call site.
        RHPFloatingCard: {
            top: variables.rhpFloatingCardMargin,
            right: variables.rhpFloatingCardMargin,
            bottom: variables.rhpFloatingCardMargin,
            borderRadius: variables.componentBorderRadiusLarge,
            borderWidth: variables.rhpFloatingCardBorderWidth,
            borderColor: theme.border,
            boxShadow: theme.shadow,
        },

        invisible: {
            position: 'absolute',
            opacity: 0,
        },

        invisiblePopover: {
            position: 'absolute',
            opacity: 0,
            left: -9999,
            top: -9999,
        },

        containerWithSpaceBetween: {
            justifyContent: 'space-between',
            width: '100%',
            flex: 1,
        },

        transactionsCarouselGap: {
            width: variables.spacing2,
        },

        attachmentCarouselContainer: {
            height: '100%',
            width: '100%',
            display: 'flex',
            justifyContent: 'center',
            ...cursor.cursorUnset,
        },

        attachmentArrow: {
            zIndex: 23,
            position: 'absolute',
        },

        attachmentRevealButtonContainer: {
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            ...spacing.ph4,
        },

        arrowIcon: {
            height: 40,
            width: 40,
            alignItems: 'center',
            paddingHorizontal: 0,
            paddingTop: 0,
            paddingBottom: 0,
        },

        switchTrack: {
            width: 50,
            height: 28,
            justifyContent: 'center',
            borderRadius: 20,
        },

        switchThumb: {
            width: 22,
            height: 22,
            borderRadius: 11,
            position: 'absolute',
            left: 4,
            justifyContent: 'center',
            alignItems: 'center',
            backgroundColor: theme.appBG,
        },

        toggleSwitchLockIcon: {
            width: variables.iconSizeExtraSmall,
            height: variables.iconSizeExtraSmall,
        },

        checkedContainer: {
            backgroundColor: theme.checkBox,
        },

        checkboxBorder: {
            borderWidth: 1,
            borderColor: theme.checkboxBorder,
        },

        // Centered on the indicator and taking no space, so it widens what the pointer can hit without moving anything
        selectionButtonMinimumHitArea: {
            position: 'absolute',
            top: '50%',
            left: '50%',
            width: variables.selectionButtonMinimumHitArea,
            height: variables.selectionButtonMinimumHitArea,
            marginTop: -variables.selectionButtonMinimumHitArea / 2,
            marginLeft: -variables.selectionButtonMinimumHitArea / 2,
        },

        // The negative margins keep the box where it was, so the padding takes over the row padding and column gap
        // around it instead of pushing the columns over. The box is centered in the full height of the row.
        checkboxTableHitArea: {
            flex: 1,
            justifyContent: 'center',
            paddingHorizontal: variables.checkboxTableHitAreaInset,
            marginHorizontal: -variables.checkboxTableHitAreaInset,
        },

        validateCodeInputContainer: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            height: variables.inputHeight,
        },

        validateCodeInput: {
            fontSize: variables.fontSizeXLarge,
            color: theme.heading,
            lineHeight: variables.lineHeightXXXLarge,
        },

        validateCodeInputValueContainer: {
            flex: 1,
            justifyContent: 'center',
            alignItems: 'center',
            position: 'relative',
        },

        validateCodeInputCursorContainer: {
            position: 'absolute',
            textAlign: 'center',
            flexDirection: 'row',
            justifyContent: 'center',
            overflow: 'visible',
            width: '100%',
        },

        validateCodeInputCursor: {
            fontSize: 24,
            color: theme.heading,
            fontFamily: FontUtils.fontFamily.platform.EXP_NEUE.fontFamily,
            fontWeight: FontUtils.fontWeight.normal,
        },

        // Manually style transparent, in iOS Safari, an input in a container with its opacity set to
        // 0 (completely transparent) cannot handle user interaction, hence the Paste option is never shown
        inputTransparent: {
            color: 'transparent',
            // These properties are available in browser only
            ...(getBrowser()
                ? {
                      caretColor: 'transparent',
                      WebkitTextFillColor: 'transparent',
                      // After setting the input text color to transparent, it acquires the background-color.
                      // However, it is not possible to override the background-color directly as explained in this resource: https://developer.mozilla.org/en-US/docs/Web/CSS/:autofill
                      // Therefore, the transition effect needs to be delayed.
                      transitionDelay: '99999s',
                      transitionProperty: 'background-color',
                  }
                : {}),
        },

        iouAmountText: {
            ...headlineFont,
            fontSize: variables.iouAmountTextSize,
            color: theme.heading,
            lineHeight: variables.inputHeight,
        },

        iouAmountTextInput: addOutlineWidth(
            theme,
            {
                ...headlineFont,
                fontSize: variables.iouAmountTextSize,
                color: theme.heading,
                lineHeight: undefined,
                paddingHorizontal: 0,
                paddingVertical: 0,
                borderTopLeftRadius: 0,
                borderBottomLeftRadius: 0,
                borderTopRightRadius: 0,
                borderBottomRightRadius: 0,
            },
            0,
        ),

        iouAmountTextInputContainer: {
            borderWidth: 0,
            borderBottomWidth: 0,
            borderTopLeftRadius: 0,
            borderBottomLeftRadius: 0,
            borderTopRightRadius: 0,
            borderBottomRightRadius: 0,
        },

        moneyRequestConfirmationAmount: {
            ...fontFamilyScale.heading,
            fontSize: fontScale.h2,
        },

        moneyRequestMenuItem: {
            flexDirection: 'row',
            borderRadius: 0,
            justifyContent: 'space-between',
            width: '100%',
            paddingHorizontal: 20,
            paddingVertical: 12,
        },

        moneyRequestAmountContainer: {
            minHeight: variables.inputHeight + 2 * (variables.formErrorLineHeight + 8),
        },

        // Bordered container of a confirmation row that picks a value (category, tag, tax, ...), so it reads as
        // one of the form's fields rather than as a link out of the flow. Mirrors `textInputContainer`, down to
        // taking its height from the same place the text fields beside it do, so all of them scale together with
        // the device font size.
        moneyRequestFieldRow: {
            minHeight: variables.inputHeight,
            paddingHorizontal: 8,
            paddingVertical: 6,
            borderWidth: 1,
            borderRadius: variables.componentBorderRadiusNormal,
            borderColor: theme.bordersBold,
            overflow: 'hidden',
        },

        // `moneyRequestFieldRow` for a field the user cannot change. Takes its fill and border straight from
        // `textInputDisabledContainer`, so a locked row reads as the disabled input it is rather than as a field
        // still waiting to be filled in.
        moneyRequestFieldRowDisabled: {
            backgroundColor: theme.highlightBG,
            borderColor: theme.borderLighter,
        },

        // Fill behind `moneyRequestFieldRow`. The row's own background would cover anything drawn under it, so the
        // fill is a layer of its own for a highlight animation to take over.
        moneyRequestFieldRowFill: {
            borderRadius: variables.componentBorderRadiusNormal,
            backgroundColor: theme.appBG,
        },

        // Circular icon-only button sitting beside the amount field, standing in for the full-width add-receipt button.
        moneyRequestAddReceiptButton: {
            width: variables.inputHeight,
            height: variables.inputHeight,
            borderRadius: variables.inputHeight / 2,
            backgroundColor: theme.buttonDefaultBG,
            alignItems: 'center',
            justifyContent: 'center',
        },

        moneyRequestPreviewBox: {
            backgroundColor: theme.cardBG,
            borderRadius: variables.componentBorderRadiusLarge,
            maxWidth: variables.reportPreviewMaxWidth,
            width: '100%',
        },

        moneyRequestPreviewBoxAvatar: {
            // This should "hide" the outer border of the first and last avatar, which matches the card background
            marginLeft: -variables.avatarBorderWidthSmall,
            marginRight: -variables.avatarBorderWidthSmall,
            marginBottom: 0,
        },

        moneyRequestPreviewParticipantsText: {
            ...textVariants.microStrong,
            color: theme.text,
        },

        moneyRequestLoadingHeight: {
            height: 27,
        },

        defaultCheckmarkWrapper: {
            marginLeft: 8,
            alignSelf: 'center',
        },

        fullScreenLoading: {
            backgroundColor: theme.componentBG,
            opacity: 0.8,
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 10,
        },

        reimbursementAccountFullScreenLoading: {
            backgroundColor: theme.componentBG,
            opacity: 0.8,
            justifyContent: 'flex-start',
            alignItems: 'center',
            zIndex: 10,
        },

        hiddenElementOutsideOfWindow: {
            position: 'absolute',
            top: -10000,
            left: 0,
            opacity: 0,
        },

        growlNotificationWrapper: {
            zIndex: variables.growlNotificationZIndex,
        },

        growlNotificationContainer: {
            flex: 1,
            justifyContent: 'flex-start',
            position: 'absolute',
            width: '100%',
            top: variables.growlNotificationInset,
            ...spacing.pl5,
            ...spacing.pr5,
        },

        growlNotificationNativeContent: {
            width: '100%',
            maxWidth: variables.growlNotificationMaxWidth,
            alignSelf: 'center',
        },

        growlNotificationDesktopContainer: {
            maxWidth: variables.sideBarWidth,
            right: 0,
            ...positioning.pFixed,
        },

        growlNotificationContainerBottomRight: {
            maxWidth: variables.sideBarWidth,
            width: '100%',
            right: 0,
            // Same inset as the top-anchored growlNotificationContainer, flipped to the bottom edge.
            bottom: variables.growlNotificationInset,
            ...spacing.pl5,
            ...spacing.pr5,
            ...positioning.pFixed,
        },

        growlNotificationBox: {
            backgroundColor: theme.inverse,
            borderRadius: variables.componentBorderRadiusNormal,
            alignItems: 'center',
            flexDirection: 'row',
            justifyContent: 'space-between',
            boxShadow: `${theme.shadow}`,
            ...spacing.gap3,
        },

        // Compact padding sized around the 40px-tall action button: padding-left 16px,
        // top/right/bottom 8px (8 + 40 + 8 = 56px growl height from the design).
        growlNotificationBoxWithAction: {
            ...spacing.pl4,
            ...spacing.pt2,
            ...spacing.pr2,
            ...spacing.pb2,
        },

        // Roomier padding preserved for action-less growls (e.g. Onfido errors), matching the original p5.
        growlNotificationBoxWithoutAction: {
            ...spacing.p5,
        },

        // Square growl for finishing a whole list of work, parked with CONST.GROWL.CELEBRATION_OFFSCREEN_OFFSET.
        growlNotificationCelebrationBox: {
            width: variables.growlNotificationCelebrationSize,
            minHeight: variables.growlNotificationCelebrationSize,
            flexDirection: 'column',
            justifyContent: 'center',
            ...spacing.p5,
            ...spacing.gap1,
        },

        growlNotificationCelebrationAnimation: {
            width: variables.growlNotificationCelebrationAnimationSize,
            height: variables.growlNotificationCelebrationAnimationSize,
            marginBottom: 0,
        },

        growlNotificationSupportingText: {
            color: theme.tooltipSupportingText,
        },

        growlNotificationText: {
            fontSize: variables.fontSizeNormal,
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            lineHeight: variables.fontSizeNormalHeight,
            color: theme.textReversed,
            flex: 1,
            minWidth: 0,
        },

        // "View" action rendered as a Medium Link Button on the growl's inverse-colored surface.
        growlNotificationActionText: {
            color: theme.linkReversed,
            textDecorationLine: theme.isHighContrast ? 'underline' : 'none',
        },

        growlNotificationActionHovered: {
            backgroundColor: theme.buttonHoveredBGReversed,
        },

        noSelect: {
            boxShadow: 'none',
            // After https://github.com/facebook/react-native/pull/46284 RN accepts only 3 options and undefined
            outlineStyle: undefined,
        },

        boxShadowNone: {
            boxShadow: 'none',
        },

        smallEditIcon: {
            alignItems: 'center',
            backgroundColor: theme.buttonDefaultBG,
            borderRadius: 20,
            borderWidth: 3,
            color: theme.textReversed,
            height: 40,
            width: 40,
            justifyContent: 'center',
        },

        smallEditIconWorkspace: {
            borderColor: theme.cardBG,
        },

        smallEditIconAccount: {
            borderColor: theme.appBG,
        },

        smallAvatarEditIcon: {
            position: 'absolute',
            right: -8,
            bottom: -8,
        },

        primaryMediumIcon: {
            alignItems: 'center',
            backgroundColor: theme.buttonDefaultBG,
            borderRadius: 20,
            color: theme.textReversed,
            height: 40,
            width: 40,
            justifyContent: 'center',
        },

        peopleRow: {
            width: '100%',
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            ...spacing.ph5,
        },

        listItemRow: {
            flex: 1,
            width: '100%',
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            ...spacing.ph5,
            ...userSelect.userSelectNone,
        },

        dotIndicatorMessage: {
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
        },

        emptyLHNWrapper: {
            marginBottom: variables.bottomTabHeight,
        },

        mfaBlockingViewAnimation: {
            width: 180,
            height: 180,
        },

        locationErrorLinkText: {
            textAlignVertical: 'center',
            fontSize: variables.fontSizeLabel,
        },

        shortTermsBorder: {
            borderWidth: 1,
            borderColor: theme.border,
            borderRadius: variables.componentBorderRadius,
        },

        shortTermsHorizontalRule: {
            borderBottomWidth: 1,
            borderColor: theme.border,
            ...spacing.mh3,
        },

        shortTermsLargeHorizontalRule: {
            borderWidth: 1,
            borderColor: theme.border,
            ...spacing.mh3,
        },

        shortTermsRow: {
            flexDirection: 'row',
            padding: 12,
        },

        termsCenterRight: {
            marginTop: 'auto',
            marginBottom: 'auto',
        },

        shortTermsBoldHeadingSection: {
            paddingRight: 12,
            paddingLeft: 12,
            marginTop: 12,
        },

        shortTermsHeadline: {
            ...headlineFont,
            ...whiteSpace.preWrap,
            color: theme.heading,
            fontSize: variables.fontSizeXLarge,
            lineHeight: variables.lineHeightXXLarge,
        },

        cardLabelTooltipContainer: {
            maxWidth: variables.modalContentMaxWidth,
        },

        longTermsRow: {
            flexDirection: 'row',
            marginTop: 20,
        },

        collapsibleSectionBorder: {
            borderBottomWidth: 2,
            borderBottomColor: theme.border,
        },

        floatingMessageCounterWrapper: {
            position: 'absolute',
            left: '50%',
            top: 0,
            zIndex: 100,
            ...visibility.hidden,
        },

        floatingMessageCounter: {
            left: '-50%',
            ...visibility.visible,
        },

        confirmationAnimation: {
            height: 180,
            width: 180,
            marginBottom: 20,
        },

        digitalWalletConfirmIllustration: {
            width: variables.w102,
            height: variables.w102,
            marginBottom: 12,
        },

        digitalWalletConfirmError: {
            position: 'absolute',
            bottom: '100%',
            left: 0,
            right: 0,
        },

        digitalWalletResultIllustration: {
            width: variables.iconSection,
            height: variables.iconSection,
            marginBottom: 12,
        },

        googleSearchSeparator: {
            height: 1,
            backgroundColor: theme.border,
        },

        googleSearchText: {
            color: theme.text,
            fontSize: variables.fontSizeNormal,
            lineHeight: variables.fontSizeNormalHeight,
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            flex: 1,
        },

        searchRouterTextInputContainer: {
            borderRadius: variables.componentBorderRadiusSmall,
            borderWidth: 1,
            borderBottomWidth: 1,
            paddingHorizontal: 8,
        },

        searchAutocompleteInputResults: {
            borderWidth: 1,
            borderColor: theme.bordersBold,
        },

        searchInputSkeleton: {
            height: 46,
            justifyContent: 'center',
        },

        searchTableHeaderActive: {
            fontWeight: FontUtils.fontWeight.bold,
        },

        // Lays a centered heading's label over the hidden copy that sizes its slot
        searchColumnMenuLabelOverlay: {
            ...StyleSheet.absoluteFill,
            justifyContent: 'center',
        },

        zIndex10: {
            zIndex: 10,
        },

        zIndex1: {
            zIndex: 1,
        },

        zIndex0: {
            zIndex: 0,
        },

        searchListHeaderContainerStyle: {
            flexDirection: 'row',
            alignItems: 'center',
            ...userSelect.userSelectNone,
            paddingBottom: 12,
            justifyContent: 'flex-start',
        },

        searchListHeaderTableStyle: {
            backgroundColor: theme.highlightBG,
            borderTopLeftRadius: variables.componentBorderRadius,
            borderTopRightRadius: variables.componentBorderRadius,
            borderBottomWidth: 1,
            borderColor: theme.border,
            minHeight: 36,
            paddingBottom: 8,
        },

        searchListHeaderTableStickyOverlap: {
            position: 'relative',
            zIndex: 10,
        },

        groupSearchListTableContainerStyle: {
            minHeight: variables.h28,
            paddingBottom: 0,
            paddingRight: 44,
        },

        // Lines a group's column headings up with its rows, which start after the checkbox column and the column gap
        groupSearchListTableHeaderInset: {
            paddingLeft: variables.tableCheckboxColumnWidth + variables.searchTableColumnGap,
        },

        narrowSearchRouterInactiveStyle: {
            left: 0,
            right: 0,
            position: 'absolute',
            zIndex: variables.searchTopBarZIndex,
            backgroundColor: theme.appBG,
        },

        transferBalancePayment: {
            borderWidth: 1,
            borderRadius: variables.componentBorderRadiusNormal,
            borderColor: theme.border,
        },

        transferBalanceSelectedPayment: {
            borderColor: theme.iconSuccessFill,
        },

        transferBalanceBalance: {
            fontSize: 48,
        },

        imageCropContainer: {
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.imageCropBackgroundColor,
            ...cursor.cursorMove,
        },

        sliderKnobTooltipView: {
            height: variables.sliderKnobSize,
            width: variables.sliderKnobSize,
            borderRadius: variables.sliderKnobSize / 2,
        },

        sliderKnob: {
            backgroundColor: theme.success,
            position: 'absolute',
            height: variables.sliderKnobSize,
            width: variables.sliderKnobSize,
            borderRadius: variables.sliderKnobSize / 2,
            left: -(variables.sliderKnobSize / 2),
            ...cursor.cursorPointer,
        },

        editedStopSliderKnob: {
            position: 'absolute',
            height: CONST.MAP_MARKER_SIZES.STOP_WAYPOINT.height,
            width: CONST.MAP_MARKER_SIZES.STOP_WAYPOINT.width,
            left: -(CONST.MAP_MARKER_SIZES.STOP_WAYPOINT.width / 2),
            top: -CONST.MAP_MARKER_SIZES.STOP_WAYPOINT.xAxisLineHeight,
            ...cursor.cursorPointer,
        },

        editStopSliderFilled: {
            backgroundColor: colors.green400,
            height: '100%',
            borderRadius: variables.sliderBarHeight / 2,
        },

        editStopSliderBarContainer: {
            height: 64,
            paddingHorizontal: 20,
            justifyContent: 'center',
        },

        sliderBar: {
            backgroundColor: theme.border,
            height: variables.sliderBarHeight,
            borderRadius: variables.sliderBarHeight / 2,
            alignSelf: 'stretch',
            justifyContent: 'center',
        },

        screenCenteredContainer: {
            flex: 1,
            justifyContent: 'center',
            marginBottom: 40,
            padding: 16,
        },

        inlineSystemMessage: {
            color: theme.textSupporting,
            fontSize: variables.fontSizeLabel,
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            marginLeft: 6,
        },

        fullScreen: {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
        },

        overlayBackground: {
            backgroundColor: theme.overlay,
        },

        bottomDockedModalDismissButton: {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: variables.iconSizeXSmall,
            backgroundColor: theme.transparent,
            zIndex: 1,
        },

        invisibleOverlay: {
            backgroundColor: theme.transparent,
            zIndex: 1000,
        },

        invisibleImage: {
            opacity: 0,
            width: 200,
            height: 200,
        },

        dropWrapper: {
            zIndex: 2,
        },

        fileDropOverlay: {
            backgroundColor: theme.fileDropUIBG,
        },

        attachmentDropText: {
            color: theme.textAttachmentDropZone,
        },

        receiptDropText: {
            color: theme.textReceiptDropZone,
        },

        flashButtonContainer: {
            position: 'absolute',
            top: 20,
            right: 20,
        },

        receiptActionButtonsContainer: {
            position: 'absolute',
            top: 16,
            right: 16,
            flexDirection: 'row',
            gap: 8,
        },

        receiptEnhancementToastContainer: {
            ...positioning.pAbsolute,
            ...positioning.l0,
            ...positioning.r0,
            bottom: 32,
            alignItems: 'center',
        },

        capturedReceiptCard: {
            overflow: 'hidden',
            borderRadius: variables.componentBorderRadiusNormal,
            backgroundColor: theme.cardBG,
            boxShadow: theme.shadow,
        },

        // Float above the receipt to avoid zooming with it.
        receiptPageCountBadge: {
            ...RECEIPT_PAGE_BADGE_POSITION,
            marginLeft: 0,
        },

        // Sits in the opposite corner from the page badge, at the same inset.
        receiptAddPageButton: {
            position: 'absolute',
            bottom: RECEIPT_PAGE_BADGE_POSITION.bottom,
            right: RECEIPT_PAGE_BADGE_POSITION.left,
        },

        // The pill grows with its label, so longer translations are never clipped and the buttons' focus outlines stay visible.
        receiptPageNavigator: {
            ...RECEIPT_PAGE_BADGE_POSITION,
            flexDirection: 'row',
            alignItems: 'center',
            minHeight: variables.componentSizeSmall,
            paddingHorizontal: 4,
            borderRadius: variables.componentBorderRadiusRounded,
            backgroundColor: theme.badgeDefaultBG,
        },

        receiptPageNavigatorLabelContainer: {
            alignItems: 'center',
            justifyContent: 'center',
        },

        // Overlays the hidden widest label that sizes the pill
        receiptPageNavigatorCurrentLabel: {
            ...StyleSheet.absoluteFill,
            alignItems: 'center',
            justifyContent: 'center',
        },

        // A real tap target around the small arrow glyph; react-native-web's Pressable doesn't support hitSlop
        receiptPageNavigatorButton: {
            height: 24,
            width: 24,
            alignItems: 'center',
            justifyContent: 'center',
        },

        reuseRouteCard: {
            ...spacing.mh5,
            ...spacing.mb3,
            borderRadius: variables.componentBorderRadiusLarge,
            backgroundColor: theme.cardBG,
        },

        reuseRouteThumbnailWrapper: {
            ...spacing.p1,
        },

        reuseRouteThumbnail: {
            width: '100%',
            aspectRatio: 1.84,
            borderRadius: 12,
            overflow: 'hidden',
            backgroundColor: theme.border,
        },

        // Floats above the map thumbnail so the date stays readable over the map image.
        reuseRouteLastUsedBadge: {
            position: 'absolute',
            top: 12,
            left: 12,
            marginLeft: 0,
            backgroundColor: colors.productDark400,
            borderColor: colors.productDark400,
        },

        reuseRouteLastUsedBadgeText: {
            color: colors.productDark900,
        },

        receiptActionButton: {
            width: 40,
            height: 40,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.buttonDefaultBG,
            borderRadius: 20,
        },

        receiptScanningLine: {
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            borderTopWidth: CONST.RECEIPT.TRANSLATION_SCAN_LINE_HEIGHT,
            borderTopColor: theme.success,
        },

        translatedReceiptCard: {
            width: '100%',
            maxWidth: 400,
        },

        bgGreenSuccess: {
            backgroundColor: colors.green400,
        },

        odometerPhotoInformationContainer: {
            ...positioning.pAbsolute,
            ...flex.flexRow,
            ...flex.alignItemsCenter,
            ...spacing.gap4,
            bottom: variables.bottomPositionOdometerPhotoInformationContainer,
            left: variables.leftPositionOdometerPhotoInformationContainer,
            right: variables.rightPositionOdometerPhotoInformationContainer,
            padding: variables.paddingOdometerPhotoInformationContainer,
            backgroundColor: theme.componentBG,
            borderRadius: variables.componentBorderRadiusLarge,
        },

        webButtonShadow: {
            boxShadow: `0px 0px 24px 16px ${theme.appBG}`,
        },

        buttonShadow: {
            boxShadow: [
                {
                    offsetX: 0,
                    offsetY: 0,
                    blurRadius: '24px',
                    spreadDistance: '16px',
                    color: theme.appBG,
                },
            ],
        },

        buttonShadowContainer: {
            height: 52,
            width: 52,
            borderTopLeftRadius: 26,
            borderBottomLeftRadius: 26,
        },

        receiptsSubmitButton: {
            position: 'absolute',
            right: 16,
            top: 8,
            backgroundColor: theme.appBG,
        },

        receiptPlaceholder: {
            height: 52,
            marginRight: 8,
            width: variables.w44,
            borderRadius: variables.componentBorderRadiusSmall,
            backgroundColor: theme.hoverComponentBG,
        },

        receiptsSubmitButtonLandscape: {
            position: 'absolute',
            left: 20,
            bottom: 8,
            backgroundColor: theme.appBG,
        },

        receiptPlaceholderLandscape: {
            height: 52,
            marginBottom: 8,
            width: variables.w44,
            borderRadius: variables.componentBorderRadiusSmall,
            backgroundColor: theme.hoverComponentBG,
        },

        isDraggingOver: {
            backgroundColor: theme.fileDropUIBG,
        },

        cardSectionContainer: {
            backgroundColor: theme.cardBG,
            borderRadius: variables.componentBorderRadiusLarge,
            width: 'auto',
            textAlign: 'left',
            overflow: 'hidden',
            marginBottom: 20,
            marginHorizontal: layoutSpacing.pageGutter.wide,
        },

        widgetContainer: {
            backgroundColor: theme.cardBG,
            borderRadius: variables.componentBorderRadiusLarge,
            overflow: 'hidden',
        },

        widgetItemButton: {
            minWidth: variables.widgetItemButtonMinWidth,
        },

        earlyRenewalOfferBackground: {
            position: 'absolute',
            top: variables.contentHeaderHeight + variables.earlyRenewalOfferBackgroundOffsetTop,
            left: 0,
            right: 0,
            alignItems: 'center',
            overflow: 'hidden',
        },

        earlyRenewalOfferOption: {
            flex: 1,
            alignItems: 'center',
            gap: 8,
            paddingTop: 32,
            paddingBottom: 28,
            paddingHorizontal: 12,
            borderRadius: variables.componentBorderRadiusLarge,
            backgroundColor: theme.highlightBG,
        },

        earlyRenewalOfferOptionSelected: {
            backgroundColor: theme.trialBannerBackgroundColor,
        },

        earlyRenewalOfferOptionRadio: {
            position: 'absolute',
            top: 16,
            left: 16,
        },

        earlyRenewalOfferOptionBadge: {
            position: 'absolute',
            top: 12,
            right: 12,
        },

        gettingStartedRowIconContainer: {
            width: variables.componentSizeNormal,
            height: variables.componentSizeNormal,
            alignItems: 'center',
            justifyContent: 'center',
        },

        gettingStartedRowTextContainer: {
            flex: 1,
            justifyContent: 'center',
            gap: 2,
        },

        gettingStartedFooterLink: {
            paddingVertical: 12,
        },

        widgetHeaderMenuButtonHovered: {
            backgroundColor: theme.hoverComponentBG,
        },

        widgetItemSubtitle: {
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            fontSize: variables.fontSizeLabel,
            lineHeight: 16,
            color: theme.textSupporting,
        },

        widgetItemTitle: {
            ...textVariants.textStrong,
            color: theme.text,
        },

        forYouEmptyStateContainer: {
            alignItems: 'center',
            justifyContent: 'center',
            gap: 20,
            marginTop: 20,
            marginBottom: 52,
        },

        forYouEmptyStateTextContainer: {
            alignItems: 'center',
            gap: 8,
            width: '100%',
            paddingHorizontal: 20,
        },

        forYouEmptyStateTitle: {
            ...FontUtils.fontFamily.platform.EXP_NEW_KANSAS_MEDIUM,
            fontSize: variables.fontSizeXLarge,
            lineHeight: variables.lineHeightXXLarge,
            textAlign: 'center',
            color: theme.text,
        },

        forYouEmptyStateDescription: {
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            fontSize: variables.fontSizeNormal,
            lineHeight: variables.fontSizeNormalHeight,
            textAlign: 'center',
            color: theme.textSupporting,
        },

        quickCreationActionsBarButton: {
            borderRadius: variables.buttonBorderRadius,
        },

        quickCreationActionsBarButtonText: {
            fontSize: variables.fontSizeSmall,
            lineHeight: 14,
        },

        // Reserved so the centered home layout does not slide sideways when the scrollbar appears.
        homePageScrollView: {
            ...scrollbarGutterStable,
        },

        homePageContentContainer: {
            flexGrow: 1,
            paddingTop: 0,
            paddingBottom: 20,
        },

        cardSectionIllustration: {
            width: 'auto',
            height: variables.sectionIllustrationHeight,
        },

        cardSectionIllustrationContainer: {
            height: variables.sectionIllustrationHeight,
        },

        cardSectionIllustrationInset: {
            width: 'auto',
            alignSelf: 'stretch',
            marginTop: 12,
            marginHorizontal: 12,
            borderRadius: variables.componentBorderRadiusNormal,
            overflow: 'hidden',
        },

        twoFAIllustration: {
            width: 'auto',
            height: 140,
        },

        cardSectionTitle: {
            ...textVariants.textStrong,
        },

        emptyCardSectionTitle: {
            fontSize: variables.fontSizeXLarge,
            lineHeight: variables.lineHeightXXLarge,
            textAlign: 'center',
        },

        emptyCardSectionSubtitle: {
            fontSize: variables.fontSizeNormal,
            lineHeight: variables.lineHeightXLarge,
            color: theme.textSupporting,
            textAlign: 'center',
        },

        paymentMethod: {
            paddingHorizontal: 20,
            minHeight: variables.optionRowHeight,
        },

        chatFooterBanner: {
            borderRadius: variables.componentBorderRadius,
            ...wordBreak.breakWord,
        },

        deeplinkWrapperContainer: {
            padding: 20,
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.appBG,
        },

        deeplinkWrapperMessage: {
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
        },

        deeplinkWrapperFooter: {
            paddingTop: 80,
            paddingBottom: 45,
        },

        emojiReactionBubble: {
            borderRadius: 28,
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
            alignSelf: 'flex-start',
        },

        conciergeFeedbackThumb: {
            width: variables.componentSizeSmall,
            height: variables.componentSizeSmall,
            borderRadius: variables.buttonBorderRadius,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.transparent,
        },

        // Matches the add reaction bubble because hoverComponentBG is barely visible on the chat background
        conciergeFeedbackThumbHovered: {
            backgroundColor: theme.buttonDefaultBG,
        },

        // A line height would push the emoji glyph above the center of the thumb
        conciergeFeedbackThumbEmoji: {
            fontSize: variables.fontSizeNormal,
            textAlign: 'center',
        },

        emojiReactionListHeader: {
            marginTop: 8,
            paddingBottom: 20,
            borderBottomColor: theme.border,
            borderBottomWidth: 1,
            marginHorizontal: 20,
        },
        emojiReactionListHeaderBubble: {
            paddingVertical: 2,
            paddingHorizontal: 8,
            borderRadius: 28,
            backgroundColor: theme.border,
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
            alignSelf: 'flex-start',
            marginRight: 4,
        },

        reactionListHeaderText: {
            color: theme.textSupporting,
            marginLeft: 8,
            alignSelf: 'center',
        },

        miniQuickEmojiReactionText: {
            fontSize: 18,
            lineHeight: 22,
            verticalAlign: 'middle',
        },

        emojiReactionBubbleText: {
            verticalAlign: 'middle',
        },

        stickyHeaderEmoji: {
            position: 'absolute',
            ...spacing.mh4,
        },

        reactionCounterText: {
            fontSize: 13,
            marginLeft: 4,
            fontWeight: FontUtils.fontWeight.bold,
        },

        fontColorReactionLabel: {
            color: theme.tooltipSupportingText,
        },

        reactionEmojiTitle: {
            fontSize: variables.iconSizeLarge,
            lineHeight: variables.iconSizeXLarge,
        },

        textReactionSenders: {
            color: theme.tooltipPrimaryText,
            ...wordBreak.breakWord,
        },

        distanceLabelWrapper: {
            backgroundColor: colors.green500,
            paddingHorizontal: 8,
            paddingVertical: 4,
            borderRadius: 4,
            textAlign: 'center',
        },
        distanceLabelText: {
            fontSize: 13,
            fontWeight: FontUtils.fontWeight.bold,
            color: colors.productLight100,
        },

        alternativeDistanceLabelWrapper: {
            backgroundColor: colors.green100,
            paddingHorizontal: 8,
            paddingVertical: 4,
            borderRadius: 4,
            textAlign: 'center',
        },
        alternativeDistanceLabelText: {
            fontSize: 13,
            fontWeight: FontUtils.fontWeight.bold,
            color: colors.green800,
        },

        productTrainingTooltipWrapper: {
            backgroundColor: theme.tooltipHighlightBG,
            borderRadius: variables.componentBorderRadiusNormal,
        },

        productTrainingTooltipText: {
            fontSize: variables.fontSizeLabel,
            color: theme.textReversed,
            lineHeight: variables.lineHeightLarge,
            flexShrink: 1,
        },

        interactiveTooltipPortal: {
            zIndex: variables.tooltipZIndex,
        },

        merchantRuleCalloutContainer: {
            backgroundColor: theme.tooltipHighlightBG,
            borderRadius: variables.componentBorderRadiusNormal,
        },

        // Pins the callout to the top of the scroll area, like floatingMessageCounterWrapper, so scrolling cannot hide it.
        // Both occupy that strip, so the callout sits one layer above: it is dismissible, and the "New messages" pill
        // underneath it stays reachable once the callout is gone.
        merchantRuleCalloutOverlay: {
            ...positioning.pAbsolute,
            ...positioning.t0,
            ...positioning.l0,
            ...positioning.r0,
            zIndex: 101,
        },

        // Floats above the composer without taking height, so the conversation does not jump when it appears.
        merchantRuleCalloutComposerOverlay: {
            ...positioning.pAbsolute,
            ...positioning.bFull,
            ...positioning.l0,
            ...positioning.r0,
            zIndex: 100,
        },

        merchantRuleCalloutText: {
            ...textVariants.label,
            color: theme.textReversed,
            // Banner sets breakAll on its container, which would split this sentence mid-word
            ...wordBreak.breakWord,
        },

        // The callout sits on a reversed surface, dark in the light theme and light in the dark one, so text and link
        // use the reversed colors.
        merchantRuleCalloutAction: {
            ...textVariants.labelStrong,
            color: theme.linkReversed,
        },

        quickReactionsContainer: {
            gap: 12,
            flexDirection: 'row',
            paddingHorizontal: 25,
            paddingVertical: 12,
            justifyContent: 'space-between',
        },

        compactQuickReactionsContainer: {
            ...spacing.ph4,
            paddingTop: variables.spacing2,
            gap: variables.spacing2,
        },

        reactionListContainer: {
            maxHeight: variables.listItemHeightNormal * 5.75,
            ...spacing.pv2,
        },

        reactionListContainerFixedWidth: {
            maxWidth: variables.popoverWidth,
        },

        validateCodeDigits: {
            color: theme.text,
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            fontSize: variables.fontSizeXXLarge,
            letterSpacing: 4,
        },

        footerWrapper: {
            fontSize: variables.fontSizeNormal,
            paddingTop: 64,
            maxWidth: 1100, // Match footer across all Expensify platforms
        },

        footerColumnsContainer: {
            flex: 1,
            flexWrap: 'wrap',
            marginBottom: 40,
            marginHorizontal: -16,
        },

        footerTitle: {
            fontSize: variables.fontSizeLarge,
            color: theme.success,
            marginBottom: 16,
        },

        textSuccess: {
            color: theme.textSuccess,
        },

        footerRow: {
            paddingVertical: 4,
            marginBottom: 8,
            color: theme.text,
            fontSize: variables.fontSizeMedium,
        },

        footerBottomLogo: {
            marginTop: 40,
            width: '100%',
        },

        datePickerPopover: {
            backgroundColor: theme.appBG,
            width: '100%',
            alignSelf: 'center',
            zIndex: 100,
            marginTop: 8,
        },

        loginHeroHeader: {
            ...FontUtils.fontFamily.platform.EXP_NEW_KANSAS_MEDIUM,
            color: theme.success,
            textAlign: 'center',
        },

        newKansasLarge: {
            ...headlineFont,
            fontSize: variables.fontSizeXLarge,
            lineHeight: variables.lineHeightXXLarge,
        },

        eReceiptAmount: {
            ...headlineFont,
            fontSize: variables.fontSizeXXXLarge,
            color: colors.green400,
        },

        eReceiptAmountLarge: {
            ...headlineFont,
            fontSize: variables.fontSizeEReceiptLarge,
            textAlign: 'center',
        },

        eReceiptCurrency: {
            ...headlineFont,
            fontSize: variables.fontSizeXXLarge,
        },

        eReceiptMerchant: {
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            fontSize: variables.fontSizeXLarge,
            lineHeight: variables.lineHeightXXLarge,
            color: theme.textColorfulBackground,
        },

        eReceiptWaypointTitle: {
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            fontSize: variables.fontSizeSmall,
            lineHeight: variables.lineHeightSmall,
            color: colors.green400,
        },

        eReceiptWaypointAddress: {
            ...FontUtils.fontFamily.platform.MONOSPACE,
            fontSize: variables.fontSizeSmall,
            lineHeight: variables.lineHeightSmall,
            color: theme.textColorfulBackground,
        },

        eReceiptGuaranteed: {
            ...FontUtils.fontFamily.platform.MONOSPACE,
            fontSize: variables.fontSizeSmall,
            lineHeight: variables.lineHeightSmall,
            color: theme.textColorfulBackground,
        },

        eReceiptBackground: {
            ...sizing.w100,
            borderRadius: 20,
            position: 'absolute',
            top: 0,
            left: 0,
            height: 540,
        },

        eReceiptPanel: {
            ...spacing.p5,
            ...spacing.pb8,
            ...spacing.m5,
            backgroundColor: colors.green800,
            borderRadius: 20,
            width: 335,
            overflow: 'hidden',
        },

        eReceiptHoverFill: {
            backgroundColor: colors.green800,
        },

        eReceiptBackgroundThumbnail: {
            ...sizing.w100,
            position: 'absolute',
            aspectRatio: 335 / 540,
            top: 0,
        },

        eReceiptContainer: {
            width: variables.eReceiptBGHWidth,
            minHeight: variables.eReceiptBGHeight,
            overflow: 'hidden',
        },

        eReceiptContentContainer: {
            ...sizing.w100,
            ...spacing.p5,
            minWidth: variables.eReceiptBodyWidth,
            minHeight: variables.eReceiptBodyHeight,
        },

        eReceiptContentWrapper: {
            ...sizing.w100,
            ...spacing.ph5,
            ...spacing.pt10,
            ...spacing.pb4,
            ...sizing.h100,
            position: 'absolute',
            left: 0,
        },

        loginHeroBody: {
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            fontSize: variables.fontSizeSignInHeroBody,
            color: theme.text,
            textAlign: 'center',
        },

        // The row is inset from both popover edges, so it is narrower than the popover by twice the inset.
        contextMenuItemPopoverMaxWidth: {
            minWidth: variables.compactPopoverMenuWidth - 2 * popoverMenuItemInset,
            maxWidth: variables.compactPopoverMenuWidth - 2 * popoverMenuItemInset,
        },

        formSpaceVertical: {
            height: 20,
            width: 1,
        },

        taskTitleMenuItem: {
            ...writingDirection.ltr,
            ...headlineFont,
            fontSize: variables.fontSizeXLarge,
            lineHeight: variables.lineHeighTaskTitle,
            maxWidth: '100%',
            ...wordBreak.breakWord,
            textUnderlineOffset: -1,
        },

        taskTitleMenuItemItalic: {
            ...writingDirection.ltr,
            ...headlineItalicFont,
            fontSize: variables.fontSizeXLarge,
            lineHeight: variables.lineHeighTaskTitle,
            maxWidth: '100%',
            ...wordBreak.breakWord,
            textUnderlineOffset: -1,
        },

        taskDescriptionMenuItem: {
            maxWidth: '100%',
            ...wordBreak.breakWord,
        },

        taskTitleDescription: {
            ...FontUtils.fontFamily.platform.EXP_NEUE,
            fontSize: variables.fontSizeLabel,
            color: theme.textSupporting,
            lineHeight: variables.lineHeightNormal,
            ...spacing.mb1,
        },

        taskMenuItemCheckbox: {
            height: 27,
            ...spacing.mr3,
        },

        reportHorizontalRule: {
            borderColor: theme.border,
            ...spacing.mh5,
        },

        taskRightIconContainer: {
            width: variables.iconSizeNormal,
            marginLeft: 'auto',
            ...pointerEventsAuto,
            ...display.dFlex,
            ...flex.justifyContentCenter,
            ...flex.alignItemsEnd,
        },

        shareCodeContainer: {
            width: '100%',
            alignItems: 'center',
            paddingHorizontal: variables.qrShareHorizontalPadding,
            paddingVertical: 20,
            borderRadius: 20,
            overflow: 'hidden',
            borderColor: theme.borderFocus,
            borderWidth: 2,
        },

        shareCodeContainerWideLayout: {
            maxWidth: variables.rhpWidth - spacing.ph5.paddingHorizontal * 2,
            alignSelf: 'center',
        },

        shareCodeContainerDownloadPadding: {
            paddingHorizontal: 12,
            paddingVertical: 12,
        },

        qrCodeAppDownloadLinksStyles: {
            width: 200,
            height: 200,
            margin: 'auto',
        },

        headerEnvBadge: {
            height: 12,
            paddingLeft: 4,
            paddingRight: 4,
            alignItems: 'center',
        },

        headerEnvBadgeText: {
            fontSize: 7,
            fontWeight: FontUtils.fontWeight.bold,
            lineHeight: undefined,
            color: theme.textLight,
        },

        expensifyQrLogo: {
            alignSelf: 'stretch',
            height: 27,
            marginBottom: 20,
        },

        qrShareTitle: {
            marginTop: 15,
            textAlign: 'center',
        },

        loginButtonRow: {
            width: '100%',
            gap: 12,
            ...flex.flexRow,
            ...flex.justifyContentCenter,
        },

        loginButtonRowSmallScreen: {
            width: '100%',
            gap: 12,
            ...flex.flexRow,
            ...flex.justifyContentCenter,
            marginBottom: 10,
        },

        signInIconButton: {
            paddingVertical: 2,
        },

        googleButtonContainer: {
            colorScheme: 'light',
            width: 40,
            height: 40,
            alignItems: 'center',
            overflow: 'hidden',
        },

        googlePillButtonContainer: {
            colorScheme: 'light',
            height: 40,
            width: 300,
            overflow: 'hidden',
        },

        tabSelectorButton: {
            height: variables.tabSelectorButtonHeight,
            paddingHorizontal: variables.tabSelectorButtonPadding,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: variables.buttonBorderRadius,
            scrollMarginInline: variables.tabSelectorScrollMarginInline,
        },

        tabSelectorSwipePill: {
            position: 'absolute',
            top: 0,
            left: 0,
            height: variables.tabSelectorButtonHeight,
            borderRadius: variables.buttonBorderRadius,
            backgroundColor: theme.border,
        },

        // Rows are spaced by each card's top margin so the zero-height fillers add no space. The negative margin cancels the first row's.
        connectionsGrid: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            columnGap: 12,
            marginTop: -12,
        },

        // Cards wrap by their minimum width. Three 26% bases fit a row with the gaps, while a fourth does not.
        connectionCard: {
            flexBasis: '26%',
            minWidth: variables.connectionCardMinWidth,
        },

        connectionsTabButton: {
            height: 'auto',
            paddingVertical: 10,
            paddingHorizontal: 16,
        },

        tabSelector: {
            flexDirection: 'row',
            paddingHorizontal: 20,
            paddingBottom: 12,
        },

        tabSelectorContentContainer: {
            flexGrow: 1,
            paddingBottom: 12,
            paddingHorizontal: 20,
        },

        tabSelectorBadge: {
            minWidth: 18,
            minHeight: 16,
            marginLeft: 8,
            justifyContent: 'center',
        },

        scrollableTabSelector: {
            flexGrow: 0,
        },

        dualColorOverscrollSpacer: {
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            zIndex: -1,
        },

        purposeMenuItem: {
            backgroundColor: theme.cardBG,
            borderRadius: 8,
            paddingHorizontal: 8,
            alignItems: 'center',
            marginBottom: 8,
        },

        rulesNewMenuItem: {
            backgroundColor: theme.cardBG,
            borderRadius: 8,
            paddingHorizontal: 12,
            paddingVertical: 16,
            alignItems: 'center',
            marginBottom: 8,
            minHeight: variables.rulesNewMenuItemMinHeight,
        },

        willChangeTransform: {
            willChange: 'transform',
        },

        dropDownButtonCartIconContainerPadding: {
            paddingRight: 0,
            paddingLeft: 0,
        },

        dropDownButtonCartIcon: {
            minWidth: 22,
        },

        filterDropDownCloseIcon: {
            minWidth: 24,
        },

        dropDownSmallButtonArrowContain: {
            marginLeft: 3,
            marginRight: 6,
        },

        dropDownMediumButtonArrowContain: {
            marginLeft: 12,
            marginRight: 16,
        },

        dropDownLargeButtonArrowContain: {
            marginLeft: 16,
            marginRight: 20,
        },

        dropDownButtonCartIconView: {
            borderTopRightRadius: variables.buttonBorderRadius,
            borderBottomRightRadius: variables.buttonBorderRadius,
            ...flex.flexRow,
            ...flex.alignItemsCenter,
        },

        emojiPickerButtonDropdown: {
            justifyContent: 'center',
            backgroundColor: theme.activeComponentBG,
            width: 86,
            height: 52,
            borderRadius: 26,
            alignItems: 'center',
            paddingLeft: 10,
            paddingRight: 4,
            alignSelf: 'flex-start',
            ...userSelect.userSelectNone,
        },

        emojiPickerButtonDropdownIcon: {
            fontSize: 30,
            overflow: 'visible',
        },

        moneyRequestImage: {
            borderRadius: 16,
            marginHorizontal: 20,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: theme.border,
        },

        reportPreviewActionRow: {
            height: variables.h40,
        },

        reportPreviewBox: {
            backgroundColor: theme.cardBG,
            borderRadius: variables.componentBorderRadiusLarge,
            maxWidth: variables.reportPreviewMaxWidth,
            width: '100%',
        },

        reportPreviewBoxHoverBorder: {
            borderColor: theme.cardBG,
            backgroundColor: theme.cardBG,
        },

        reportPreviewBoxHoverBorderColor: {
            borderColor: theme.cardBG,
        },

        reportContainerBorderRadius: {
            borderRadius: variables.componentBorderRadiusLarge,
        },

        expenseAndReportPreviewBoxBody: {
            padding: 16,
        },

        expenseAndReportPreviewTextContainer: {
            gap: 8,
        },

        expenseAndReportPreviewTextButtonContainer: {
            gap: 16,
        },

        reportActionItemImagesContainer: {
            margin: 4,
        },

        receiptPreviewAspectRatio: {
            aspectRatio: 16 / 9,
        },

        reportActionItemImages: {
            flexDirection: 'row',
            borderRadius: 12,
            overflow: 'hidden',
        },

        reportActionItemImage: {
            flex: 1,
            width: '100%',
            height: '100%',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
        },

        reportActionItemImageBorder: {
            borderRightWidth: 4,
            borderColor: theme.cardBG,
        },

        reportActionItemImagesMoreContainer: {
            position: 'absolute',
            bottom: 0,
            right: 0,
            display: 'flex',
        },

        reportActionItemImagesMore: {
            borderTopLeftRadius: 12,
            backgroundColor: theme.border,
            width: 40,
            height: 40,
        },

        reportActionItemImagesMoreHovered: {
            backgroundColor: theme.cardBG,
        },

        reportActionItemImagesMoreText: {
            position: 'absolute',
            marginLeft: 20,
            marginTop: 16,
            color: theme.textSupporting,
        },

        reportActionItemImagesMoreCornerTriangle: {
            position: 'absolute',
        },

        bankIconContainer: {
            height: variables.cardIconWidth,
            width: variables.cardIconWidth,
            borderRadius: 8,
            overflow: 'hidden',
            alignSelf: 'center',
        },

        staticHeaderImage: {
            minHeight: 240,
        },

        emojiPickerButtonDropdownContainer: {
            flexDirection: 'row',
            alignItems: 'center',
        },

        rotate90: {
            transform: [{rotate: '90deg'}],
        },

        emojiStatusLHN: {
            fontSize: 9,
            ...(getBrowser() && !isMobile() && {transform: [{scale: 0.5}], fontSize: 22, overflow: 'visible'}),
            ...(getBrowser() &&
                isSafari() &&
                !isMobile() && {
                    transform: [{scale: 0.7}],
                    fontSize: 13,
                    lineHeight: 15,
                    overflow: 'visible',
                }),
        },

        onboardingVideoPlayer: {
            borderRadius: 12,
            backgroundColor: theme.highlightBG,
        },

        sidebarStatusAvatarContainer: {
            backgroundColor: theme.componentBG,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: variables.avatarSizeMedium / 2,
        },

        sidebarStatusAvatar: {
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.border,
            height: variables.avatarSizeXxSmall,
            width: variables.avatarSizeXxSmall,
            borderRadius: variables.avatarSizeXxSmall / 2,
            position: 'absolute',
            right: -6,
            bottom: -6,
            borderColor: theme.appBG,
            borderWidth: variables.avatarBorderWidthSmall,
            overflow: 'hidden',
        },

        sidebarStatusAvatarHovered: {
            borderColor: theme.hoverComponentBG,
        },

        profilePageAvatar: {
            borderColor: theme.highlightBG,
        },

        settlementButtonListContainer: {
            maxHeight: 500,
            paddingBottom: 0,
            paddingTop: 0,
        },

        moneyRequestViewImage: {
            ...spacing.mh5,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: theme.border,
            borderRadius: variables.componentBorderRadiusLarge,
            height: 180,
            maxWidth: '100%',
        },

        expenseViewImage: {
            maxWidth: 360,
            aspectRatio: 16 / 9,
            height: 'auto',
        },
        expenseViewImageSmall: {
            // aspectRatio is calculated first and then maxWidth/maxHeight clamps the dimensions, thus both have to be specified
            maxWidth: variables.receiptPreviewMaxWidth,
            maxHeight: (variables.receiptPreviewMaxWidth * 9) / 16,
            aspectRatio: 16 / 9,
            height: 'auto',
        },

        mergeTransactionReceiptImage: {
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: theme.border,
            borderRadius: variables.componentBorderRadiusNormal,
            aspectRatio: 16 / 9,
            height: 180,
            maxWidth: '100%',
        },

        pdfErrorPlaceholder: {
            overflow: 'hidden',
            borderWidth: 2,
            borderColor: theme.cardBG,
            borderRadius: variables.componentBorderRadiusLarge,
            maxWidth: 400,
            height: '100%',
            backgroundColor: theme.highlightBG,
        },

        pdfErrorPlaceholderFullWidth: {
            width: '100%',
            maxWidth: '100%',
        },

        moneyRequestAttachReceipt: {
            backgroundColor: theme.highlightBG,
            borderColor: theme.border,
            borderWidth: 1,
        },

        moneyRequestAttachReceiptThumbnail: {
            backgroundColor: theme.hoverComponentBG,
            borderWidth: 0,
            width: '100%',
        },

        receiptEmptyStateFullHeight: {height: '100%', borderRadius: 12},

        receiptEmptyStateCompact: {
            ...spacing.mh4,
            overflow: 'hidden',
            borderRadius: variables.componentBorderRadiusNormal,
            height: 52,
            maxWidth: '100%',
        },

        moneyRequestAttachReceiptThumbnailIcon: {
            position: 'absolute',
            bottom: -4,
            right: -4,
            borderColor: theme.highlightBG,
            borderWidth: 2,
            borderRadius: '50%',
        },

        mergeTransactionReceiptThumbnail: {
            backgroundColor: theme.highlightBG,
            borderRadius: variables.componentBorderRadiusLarge,
            padding: 20,
        },

        mapViewContainer: {
            ...flex.flex1,
            minHeight: 300,
        },

        mapView: {
            ...flex.flex1,
            overflow: 'hidden',
            backgroundColor: theme.highlightBG,
        },

        mapEditView: {
            borderRadius: variables.componentBorderRadiusXLarge,
            borderWidth: variables.componentBorderWidth,
            borderColor: theme.appBG,
        },

        mapViewOverlay: {
            flex: 1,
            position: 'absolute',
            left: 0,
            top: 0,
            borderRadius: variables.componentBorderRadiusLarge,
            overflow: 'hidden',
            backgroundColor: theme.highlightBG,
            ...sizing.w100,
            ...sizing.h100,
        },

        confirmationListMapItem: {
            ...spacing.mv2,
            ...spacing.mh5,
            height: 200,
        },

        mapPendingView: {
            backgroundColor: theme.hoverComponentBG,
            ...flex.flex1,
            borderRadius: variables.componentBorderRadiusLarge,
        },
        userReportStatusEmoji: {
            flexShrink: 0,
            fontSize: variables.fontSizeNormal,
            marginRight: 4,
        },
        timePickerInput: {
            fontSize: 69,
            minWidth: 56,
            alignSelf: 'center',
        },
        timePickerWidth72: {
            width: 72,
        },
        timePickerHeight100: {
            height: 100,
        },
        timePickerSemiDot: {
            fontSize: 69,
            height: 84,
            alignSelf: 'center',
        },
        timePickerSwitcherContainer: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            justifyContent: 'center',
            marginBottom: 8,
        },

        selectionListPressableItemWrapper: {
            alignItems: 'center',
            flexDirection: 'row',
            paddingHorizontal: 16,
            paddingVertical: 16,
            marginHorizontal: 20,
            backgroundColor: theme.highlightBG,
            borderRadius: 8,
            minHeight: variables.optionRowHeight,
        },

        transactionListItemStyle: {
            borderRadius: 8,
            minHeight: variables.optionRowHeight,
            backgroundColor: theme.transparent,
            flex: 1,
            userSelect: 'none',
        },

        transactionGroupListItemStyle: {
            minHeight: variables.optionRowHeight,
            backgroundColor: theme.transparent,
            flex: 1,
            userSelect: 'none',
            alignItems: 'center',
            justifyContent: 'space-between',
            overflow: 'hidden',
            flexDirection: 'row',
        },

        searchQueryListItemStyle: {
            alignItems: 'center',
            flexDirection: 'row',
            paddingHorizontal: 12,
            paddingVertical: 12,
            borderRadius: 8,
        },

        listTableHeader: {
            paddingVertical: 12,
            paddingHorizontal: 36,
        },

        listTableHeaderCompact: {
            paddingVertical: 8,
            paddingHorizontal: 12,
        },

        cardItemSecondaryIconStyle: {
            position: 'absolute',
            bottom: -4,
            right: -4,
            borderWidth: 2,
            borderRadius: 2,
            backgroundColor: theme.componentBG,
        },

        selectionListStickyHeader: {
            backgroundColor: theme.appBG,
        },

        draggableTopBar: {
            height: 30,
            width: '100%',
        },

        menuItemError: {
            marginTop: 4,
            marginBottom: 0,
        },

        menuItemTrailingIcon: {
            ...pointerEventsAuto,
            ...flex.justifyContentCenter,
            ...flex.alignItemsEnd,
            width: variables.iconSizeNormal,
        },

        menuItemRow: {
            ...flex.flexRow,
            ...spacing.gap3,
        },

        menuItemLeading: {
            ...flex.justifyContentCenter,
            ...flex.alignItemsCenter,
        },

        menuItemTrailing: {
            ...flex.flexRow,
            ...flex.alignItemsCenter,
            ...spacing.mlAuto,
            ...spacing.gap2,
        },

        menuItemContent: {
            ...flex.justifyContentCenter,
            ...flex.flex1,
            ...spacing.gap1,
        },

        formHelperMessage: {
            height: 32,
            marginTop: 0,
            marginBottom: 0,
        },

        timePickerInputsContainer: {
            maxHeight: 100,
        },

        videoContainer: {
            ...flex.flex1,
            ...flex.alignItemsCenter,
            ...flex.justifyContentCenter,
            ...objectFit.oFCover,
        },

        headerStatusBarContainer: {
            minHeight: variables.componentSizeSmall,
        },

        reportHistoryIconContainer: {
            width: variables.iconSizeXLarge,
            height: variables.iconSizeXLarge,
            alignItems: 'center',
            justifyContent: 'center',
        },

        reportHistoryLabel: {
            marginLeft: variables.reportHistoryLabelGap,
        },

        reportHistoryConnector: {
            width: variables.borderTopWidth,
            height: variables.reportHistoryConnectorHeight,
            marginVertical: variables.reportHistoryConnectorMarginVertical,
            marginLeft: variables.iconSizeXLarge / 2,
            backgroundColor: theme.border,
        },

        // The layer BulkActionBar floats in. It covers its container so the bar can center itself over the table, and
        // passes touches through everywhere except the bar itself.
        bulkActionBarLayer: {
            position: 'absolute',
            bottom: CONST.BULK_ACTION_BAR.BOTTOM_OFFSET,
            left: 0,
            right: 0,
            alignItems: 'center',
        },

        // Resolved under the inverted theme BulkActionBar renders its contents in, so `appBG` here is the opposite of
        // the page's background. Everything inside the bar is colored by that same theme rather than styled specially.
        bulkActionBar: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingVertical: variables.bulkActionBarPaddingVertical,
            paddingLeft: 20,
            paddingRight: 16,
            borderRadius: variables.componentBorderRadiusLarge,
            backgroundColor: theme.appBG,
            boxShadow: theme.shadow,
        },

        // Reserves the space the bar floats over at the end of the list it covers, so the last rows can still be
        // scrolled clear of it. Applied to the list's content rather than its container: content grows below the
        // viewport, so the rows on screen stay where they are when a selection shows or hides the bar.
        bulkActionBarListSpacing: {
            paddingBottom: bulkActionBarHeight + CONST.BULK_ACTION_BAR.BOTTOM_OFFSET + CONST.BULK_ACTION_BAR.LIST_GAP,
        },

        // Keeps a row the browser scrolls into view, such as one reached with Tab, from settling underneath the bar
        // (WCAG 2.4.11). The content spacing above only lifts the end of the list clear of it. Applied to the scrolling
        // container, which is what the browser measures that scroll against.
        bulkActionBarScrollPadding: {
            scrollPaddingBottom: bulkActionBarHeight + CONST.BULK_ACTION_BAR.BOTTOM_OFFSET + CONST.BULK_ACTION_BAR.LIST_GAP,
        },

        // Wide enough for a three-digit count, so the bar does not resize as the selection grows past 9 or 99. A
        // selection can cover far more rows than are on screen. Also keeps the width steady while the count loads.
        bulkActionBarCount: {
            minWidth: 88,
            marginRight: 4,
            justifyContent: 'center',
        },

        // Matches the height of the bar's buttons: as the tallest item in the row it would otherwise set the bar's height.
        bulkActionBarCloseButton: {
            height: variables.componentSizeSmall,
            width: variables.componentSizeSmall,
            alignItems: 'center',
            justifyContent: 'center',
        },

        filtersBar: {
            flexDirection: 'row',
            gap: 8,
            marginTop: 3,
        },

        typeFiltersPopupContainer: {
            borderRightWidth: 1,
            borderRightColor: theme.border,
            paddingVertical: 8,
        },

        typeFilterMenu: {
            flexDirection: 'row',
            alignItems: 'center',
            height: 52,
            paddingHorizontal: 20,
            paddingVertical: 4,
            gap: 12,
        },

        filterContentContainer: {
            flex: 1,
            minWidth: CONST.ADVANCED_FILTERS_CONTENT_WIDTH,
        },

        negatableFilterButtons: {
            flexDirection: 'row',
            minWidth: 180,
            borderRadius: variables.buttonBorderRadius,
        },

        searchActionsBarContainer: {
            marginTop: 12,
            marginBottom: 16,
            paddingHorizontal: 20,
            gap: 8,
            flexDirection: 'row',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            zIndex: 10,
        },

        searchActionsBarCreateButton: {
            alignSelf: 'flex-start',
        },

        searchFiltersBarButton: {
            flexDirection: 'row',
            gap: 4,
            alignItems: 'center',
            borderRadius: variables.buttonBorderRadius,
            paddingHorizontal: 12,
            minHeight: 28,
        },

        // Extra 2 to account for the borders
        searchPageInputWideTouchableWrapper: {height: 34, width: 202},

        // Compact search inputs that appear above lists/popovers. Matches the smaller
        // "above the table" search input heights (34 on web/desktop, 46 on mobile).
        listSearchInputWideWrapper: {height: 34},
        listSearchInputNarrowWrapper: {height: 46},

        walletStaticIllustration: {
            width: 262,
            height: 152,
        },
        walletLottieIllustration: {
            height: 180,
        },

        cardScarfOverlay: {
            top: 0,
            left: (variables.cardPreviewWidth - variables.cardScarfOverlayWidth) / 2,
            zIndex: variables.cardScarfOverlayZIndex,
            width: variables.cardScarfOverlayWidth,
            height: variables.cardScarfOverlayHeight,
        },

        walletCard: {
            borderRadius: variables.componentBorderRadiusLarge,
            position: 'relative',
            alignSelf: 'center',
            overflow: 'hidden',
        },

        plaidIcon: {
            height: variables.iconSizeMegaLarge,
            width: variables.iconSizeMegaLarge,
            position: 'absolute',
            right: 24,
            top: 20,
            zIndex: 1,
        },

        plaidIconSmall: {
            height: variables.iconSizeMedium,
            width: variables.iconSizeMedium,
            position: 'absolute',
            right: 4,
            zIndex: 1,
            top: 4,
        },

        plaidIconExtraSmall: {
            height: variables.iconSizeXSmall,
            width: variables.iconSizeXSmall,
            position: 'absolute',
            right: 1,
            zIndex: 1,
            top: 1,
        },

        walletCardNumber: {
            color: theme.text,
            fontSize: variables.fontSizeNormal,
        },

        walletCardHolder: {
            position: 'absolute',
            left: 16,
            bottom: 16,
            width: variables.cardNameWidth,
            fontSize: variables.fontSizeSmall,
            lineHeight: variables.lineHeightLarge,
        },

        walletRedDotSectionTitle: {
            color: theme.text,
            fontWeight: FontUtils.fontWeight.bold,
            fontSize: variables.fontSizeNormal,
            lineHeight: variables.lineHeightXLarge,
        },

        walletRedDotSectionText: {
            color: theme.textSupporting,
            fontSize: variables.fontSizeLabel,
            lineHeight: variables.lineHeightNormal,
        },

        walletLockedMessage: {
            color: theme.text,
            fontSize: variables.fontSizeNormal,
            lineHeight: variables.lineHeightXLarge,
        },

        workspaceSection: {
            maxWidth: variables.workspaceSectionMaxWidth + layoutSpacing.pageGutter.wide * 2,
        },

        workspaceSectionMobile: {
            width: '100%',
            alignSelf: 'center',
        },

        workspaceSectionMoreFeaturesItem: {
            backgroundColor: theme.cardBG,
            borderRadius: variables.componentBorderRadiusNormal,
            paddingHorizontal: 16,
            paddingVertical: 20,
            minWidth: 350,
            flexGrow: 1,
            flexShrink: 1,
            // Choosing a lowest value just above the threshold for the items to adjust width against the various screens. Only 2 items are shown 35 * 2 = 70 thus third item of 35% width can't fit forcing a two column layout.
            flexBasis: '35%',
            marginTop: 12,
        },

        onboardingTile: {
            backgroundColor: theme.cardBG,
            borderRadius: variables.componentBorderRadiusNormal,
            // Keeps "Intuit Enterprise Suite" on one line in narrow tiles.
            paddingHorizontal: 8,
            paddingVertical: 20,
            alignItems: 'center',
            flexGrow: 1,
            flexShrink: 1,
        },

        onboardingAccountingCustomIcon: {
            width: variables.avatarSizeSmall,
            height: variables.avatarSizeSmall,
            borderRadius: variables.avatarSizeSmall / 2,
            backgroundColor: theme.icon,
        },

        onboardingAccountingItem: {
            backgroundColor: theme.cardBG,
            borderRadius: variables.onboardingAccountingItemBorderRadius,
            padding: 12,
            minHeight: 56,
            flexDirection: 'row',
            alignItems: 'center',
            width: '100%',
        },

        // Leave room for the column gap and keep the final odd item at half width.
        onboardingAccountingItemWide: {
            width: '48%',
            maxWidth: '49%',
            flexGrow: 1,
        },

        onboardingTileNarrow: {
            width: '45%',
            maxWidth: '48.5%',
        },

        onboardingTileSelected: {
            backgroundColor: theme.selectedOptionBG,
        },

        // Positioned via the wrapper, since `SelectionButton` applies `style` to the inner pressable.
        onboardingTileSelectionButton: {
            position: 'absolute',
            top: 12,
            left: 12,
        },

        // Four 23.4% tiles plus gaps fill the 576px row exactly, so wrap at 22% to survive the scrollbar.
        onboardingInterestedFeaturesItemWide: {
            width: '22%',
            maxWidth: '23.4%',
        },

        checkboxWithLabelCheckboxStyle: {
            marginLeft: -2,
        },

        interactiveStepHeaderContainer: {
            flex: 1,
            alignSelf: 'center',
            flexDirection: 'row',
        },

        interactiveStepHeaderStepContainer: {
            flexDirection: 'row',
            alignItems: 'center',
        },

        interactiveStepHeaderStepButton: {
            width: 40,
            height: 40,
            borderWidth: 2,
            borderRadius: 20,
            borderColor: theme.borderFocus,
            justifyContent: 'center',
            alignItems: 'center',
            color: theme.white,
        },

        interactiveStepHeaderLockedStepButton: {
            borderColor: theme.borderLighter,
        },

        interactiveStepHeaderStepText: {
            fontSize: variables.fontSizeLabel,
            ...FontUtils.fontFamily.platform.EXP_NEUE_BOLD,
        },

        interactiveStepHeaderCompletedStepButton: {
            backgroundColor: theme.iconSuccessFill,
        },

        interactiveStepHeaderStepLine: {
            height: 1,
            flexGrow: 1,
            backgroundColor: theme.iconSuccessFill,
        },

        interactiveStepHeaderLockedStepLine: {
            backgroundColor: theme.activeComponentBG,
        },

        textHeadlineLineHeightXXL: {
            ...headlineFont,
            ...whiteSpace.preWrap,
            color: theme.heading,
            fontSize: variables.fontSizeXLarge,
            lineHeight: variables.lineHeightXXLarge,
        },

        videoPlayerPreview: {
            width: '100%',
            height: '100%',
            borderRadius: variables.componentBorderRadiusNormal,
        },

        videoPlayerControlsContainer: {
            position: 'absolute',
            bottom: CONST.VIDEO_PLAYER.CONTROLS_POSITION.NORMAL,
            left: CONST.VIDEO_PLAYER.CONTROLS_POSITION.NORMAL,
            right: CONST.VIDEO_PLAYER.CONTROLS_POSITION.NORMAL,
            backgroundColor: theme.videoPlayerBG,
            borderRadius: 8,
            flexDirection: 'column',
            overflow: 'visible',
            zIndex: 9000,
        },

        videoPlayerControlsButtonContainer: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
        },

        progressBarOutline: {
            width: '100%',
            height: 4,
            borderRadius: 8,
            backgroundColor: theme.transparentWhite,
        },

        progressBarFill: {
            height: '100%',
            backgroundColor: colors.white,
            borderRadius: 8,
        },

        videoPlayerControlsRow: {
            flexDirection: 'row',
            alignItems: 'center',
        },

        videoPlayerText: {
            textAlign: 'center',
            fontSize: variables.fontSizeLabel,
            fontWeight: FontUtils.fontWeight.bold,
            lineHeight: 16,
            color: theme.white,
            userSelect: 'none',
            WebkitUserSelect: 'none',
        },

        volumeSliderContainer: {
            position: 'absolute',
            left: 0,
            bottom: 0,
            width: '100%',
            height: 100,
            alignItems: 'center',
            borderRadius: 4,
            backgroundColor: colors.green700,
        },

        splitItemBottomContent: {
            flexDirection: 'row',
            alignItems: 'center',
            marginTop: 12,
            justifyContent: 'space-between',
            minHeight: 16,
        },

        volumeSliderOverlay: {
            width: 4,
            height: 60,
            backgroundColor: theme.transparentWhite,
            borderRadius: 8,
            marginTop: 8,
            alignItems: 'center',
            justifyContent: 'flex-end',
        },

        volumeSliderThumb: {
            width: 8,
            height: 8,
            borderRadius: 8,
            backgroundColor: colors.white,
            marginBottom: -2,
        },

        volumeSliderFill: {
            width: 4,
            height: 20,
            backgroundColor: colors.white,
            borderRadius: 8,
        },

        videoIconButton: {
            padding: 4,
            borderRadius: 4,
        },

        videoIconButtonHovered: {
            backgroundColor: colors.green700,
        },

        videoThumbnailContainer: {
            width: '100%',
            height: '100%',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'absolute',
            top: 0,
            left: 0,
        },

        videoThumbnailPlayButton: {
            backgroundColor: theme.videoPlayerBG,
            borderRadius: 100,
            width: 72,
            height: 72,
            alignItems: 'center',
            justifyContent: 'center',
        },

        videoExpandButton: {
            position: 'absolute',
            top: 12,
            right: 12,
            backgroundColor: theme.videoPlayerBG,
            borderRadius: 8,
            padding: 8,
        },

        videoPlayerTimeComponentWidth: {
            width: 40,
        },

        updateAnimation: {
            width: variables.updateAnimationW,
            height: variables.updateAnimationH,
        },

        updateAnimationNarrowWeb: {
            width: '100%',
            // On web the dotlottie-react wrapper defaults to height: 100%, which would stretch the animation to fill the container.
            // 'auto' lets the animation's aspect ratio determine the height instead.
            height: 'auto',
        },

        updateRequiredViewHeader: {
            height: variables.updateViewHeaderHeight,
        },

        updateRequiredViewTextContainer: {
            width: variables.updateTextViewContainerWidth,
        },

        twoFARequiredOverlay: {
            zIndex: 20, // must be greater than floatingCameraButton.zIndex
        },

        twoFARequiredTestToolsHost: {
            zIndex: 22, // must be greater than twoFARequiredOverlay.zIndex
        },

        twoFARequiredContainer: {
            maxWidth: 520,
            margin: 'auto',
        },

        workspaceTitleStyle: {
            ...headlineFont,
            fontSize: variables.fontSizeXLarge,
            flex: 1,
        },

        expensifyCardIllustrationContainer: {
            width: 680,
            height: 220,
        },

        toddInCarIllustrationContainer: {
            width: 256,
            height: 144,
        },

        emptyStateCardIllustrationContainer: {
            ...flex.alignItemsCenter,
            ...flex.justifyContentCenter,
        },

        cardRulesEmptyStateIllustration: {
            width: variables.cardRulesEmptyStateIllustrationWidth,
            height: variables.cardRulesEmptyStateIllustrationHeight,
        },

        sortingMachineRulesEmptyStateIllustration: {
            width: variables.sortingMachineRulesEmptyStateIllustrationWidth,
            height: variables.sortingMachineRulesEmptyStateIllustrationHeight,
        },

        spyPigeonRulesEmptyStateIllustration: {
            width: variables.spyPigeonRulesEmptyStateIllustrationWidth,
            height: variables.spyPigeonRulesEmptyStateIllustrationHeight,
        },

        agentsRulesEmptyStateIllustration: {
            width: variables.agentsRulesEmptyStateIllustrationWidth,
            height: variables.agentsRulesEmptyStateIllustrationHeight,
        },

        agentRulesErrorRow: {
            ...spacing.pt2,
            ...spacing.pb3,
        },

        agentRulePromptInput: {
            maxHeight: variables.agentRulePromptInputHeight,
        },

        describeRulePromptInput: {
            height: variables.describeRulePromptInputHeight,
        },

        describeNewRulePromptInput: {
            height: variables.describeNewRulePromptInputHeight,
        },

        describeRulePromptInputNarrow: {
            height: variables.textInputAutoGrowMaxHeight,
        },

        emptyStateSamlIllustration: {
            width: 183,
            height: 160,
        },

        agentsPageEmptyStateIllustration: {
            width: 96,
            height: 142,
        },

        expensifyCardEmptyIllustration: {
            width: variables.expensifyCardEmptyIllustrationWidth,
            height: variables.expensifyCardEmptyIllustrationHeight,
        },

        errorStateCardIllustration: {
            width: 254,
            height: 165,
            marginBottom: 12,
        },

        travelCardIllustration: {
            width: 191,
            height: 170,
        },

        travelCVVDigitBox: {
            width: variables.componentSizeLarge,
            height: variables.componentSizeLarge,
            borderWidth: 1,
            borderColor: theme.border,
            borderRadius: variables.componentBorderRadiusMedium,
        },

        travelBillingIcon: {
            backgroundColor: colors.productLight700,
            borderRadius: variables.componentBorderRadiusNormal,
        },

        successBankSharedCardIllustration: {
            width: 164,
            height: 164,
            marginBottom: 12,
        },

        emptyStateMoneyRequestReport: {
            maxHeight: 85,
            minHeight: 85,
            ...flex.alignItemsCenter,
            ...flex.justifyContentCenter,
        },

        emptyStateMoneyRequestPreviewReport: {
            borderWidth: 1,
            borderColor: theme.border,
            height: 168,
            width: '100%',
            boxSizing: 'border-box',
            ...borders.br4,
            ...flex.alignItemsCenter,
            ...flex.justifyContentCenter,
        },

        emptyStateTransactionMergeIllustration: {
            width: 180,
            height: 220,
        },

        pendingStateCardIllustration: {
            width: 233,
            height: 162,
        },

        computerIllustrationContainer: {
            width: 272,
            height: 188,
        },

        pendingBankCardIllustration: {
            width: 217,
            height: 150,
        },

        cardIcon: {
            overflow: 'hidden',
            borderRadius: variables.cardBorderRadius,
            alignSelf: 'center',
        },

        cardMiniature: {
            overflow: 'hidden',
            borderRadius: variables.cardMiniatureBorderRadius,
            alignSelf: 'center',
        },

        textLineThrough: {
            textDecorationLine: 'line-through',
        },

        emptyStateForeground: {
            margin: 32,
            justifyContent: 'center',
            alignItems: 'center',
            flexGrow: 1,
        },

        emptyStateContent: {
            width: '100%',
        },

        agentsPageEmptyStateSubtitle: {
            alignSelf: 'center',
            maxWidth: 335,
        },

        emptyStateFolderWithPaperIconSize: {
            width: 160,
            height: 100,
        },

        emptyStateFolderStaticIllustration: {
            width: 184,
            height: 112,
        },

        emptyStateFireworksStaticIllustration: {
            width: 164,
            height: 148,
        },

        tripEmptyStateIllustration: {
            width: 190,
            height: 170,
        },

        emptyShelvesIllustration: {
            width: 178,
            height: 219,
        },

        offlineFeedbackDeleted: {
            textDecorationLine: 'line-through',
            textDecorationStyle: 'solid',
        },
        offlineFeedbackPending: {
            opacity: 0.5,
        },
        offlineFeedbackDefault: {
            // fixes a crash on iOS when we attempt to remove already unmounted children
            // see https://github.com/Expensify/App/issues/48197 for more details
            // it's a temporary solution while we are working on a permanent fix
            opacity: Platform.OS === 'ios' ? 0.99 : undefined,
        },
        offlineFeedbackTextContainer: {
            flexDirection: 'column',
            flex: 1,
        },
        offlineFeedbackText: {
            color: theme.textSupporting,
            verticalAlign: 'middle',
            fontSize: variables.fontSizeLabel,
        },
        offlineFeedbackErrorDot: {
            marginRight: 12,
        },

        workflowApprovalVerticalLine: {
            height: 16,
            width: 1,
            marginLeft: 19,
            backgroundColor: theme.border,
        },

        userPillsContainer: {
            gap: 4,
            marginTop: 4,
            marginBottom: 4,
            paddingRight: 12,
        },

        userPill: {
            gap: 4,
            paddingLeft: 5,
            paddingRight: 7,
            paddingVertical: 3,
            borderWidth: 1,
            borderColor: theme.border,
            borderRadius: variables.componentBorderRadiusLarge,
            maxWidth: 260,
        },

        userPillStandalone: {
            marginTop: 4,
            marginBottom: 4,
        },

        userPillText: {
            fontSize: variables.fontSizeNormal,
            lineHeight: variables.lineHeightXLarge,
            flexShrink: 1,
        },

        userPillMoreText: {
            color: theme.textSupporting,
            fontSize: variables.fontSizeNormal,
            lineHeight: variables.lineHeightXLarge,
        },

        integrationIcon: {
            overflow: 'hidden',
            borderRadius: variables.buttonBorderRadius,
        },

        connectionOrbitRing: {
            position: 'absolute',
            top: variables.connectionOrbitBadgeSize / 2,
            left: variables.connectionOrbitBadgeSize / 2,
        },

        // Badges start at the ring's center and are moved onto the ring by the animation
        connectionOrbitBadge: {
            position: 'absolute',
            top: variables.connectionOrbitDiameter / 2,
            left: variables.connectionOrbitDiameter / 2,
            width: variables.connectionOrbitBadgeSize,
            height: variables.connectionOrbitBadgeSize,
            borderRadius: variables.connectionOrbitBadgeSize / 2,
            overflow: 'hidden',
        },

        importColumnCard: {
            backgroundColor: theme.cardBG,
            borderRadius: variables.componentBorderRadiusNormal,
            padding: 16,
        },

        accountSwitcherPopover: {
            width: variables.sideBarWidth - 19,
        },

        progressBarWrapper: {
            height: 2,
            width: '100%',
            backgroundColor: theme.transparent,
            overflow: 'hidden',
            position: 'absolute',
            bottom: -1,
        },

        progressBar: {
            height: '100%',
            backgroundColor: theme.success,
            width: '100%',
        },

        qbdSetupLinkBox: {
            backgroundColor: theme.hoverComponentBG,
            borderRadius: variables.componentBorderRadiusMedium,
            borderColor: theme.border,
            padding: 16,
        },

        // We have to use 9998 here as sidePanel has to be displayed right under popovers which have z-index of 9999
        sidePanelContainer: {zIndex: variables.sidePanelZIndex},

        mfaModalNavigatorRoot: {zIndex: variables.modalBaseZIndex},

        reportPreviewArrowButton: {
            borderRadius: 50,
            width: variables.w28,
            height: variables.h28,
            alignItems: 'center',
            justifyContent: 'center',
            marginLeft: 4,
        },

        avatarSelectorWrapper: {
            borderRadius: 50,
            padding: 4,
            borderWidth: 2,
            borderColor: 'transparent',
        },

        avatarSelectorContainer: {
            alignItems: 'center',
            justifyContent: 'center',
        },

        avatarSelectorListContainer: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 0,
            justifyContent: 'space-between',
        },

        avatarSelected: {borderColor: theme.success, borderWidth: 2},

        expenseWidgetRadius: {
            borderRadius: variables.componentBorderRadiusNormal,
        },

        translucentNavigationBarBG: {
            backgroundColor: theme.translucentNavigationBarBackgroundColor,
        },

        todoBadge: {
            alignItems: 'center',
            justifyContent: 'center',
            width: variables.w28,
            height: 24,
            paddingHorizontal: 2,
        },

        searchSectionBadge: {
            alignItems: 'center',
            justifyContent: 'center',
            height: 16,
        },

        searchTypeMenuAccessoryBox: {
            alignItems: 'center',
            justifyContent: 'center',
            width: variables.w28,
        },

        searchTypeMenuCollapsedBadge: {
            position: 'absolute',
            bottom: -6,
            right: -8,
        },

        searchTypeMenuItemPadding: {
            paddingRight: 12,
        },

        searchTypeMenuAccordionPadding: {
            paddingLeft: 8,
            paddingRight: 12,
            paddingVertical: 8,
        },

        searchTypeMenuAccordionCollapsedDividerContainer: {
            flex: 1,
            height: variables.iconSizeSmall,
            justifyContent: 'center',
        },

        searchTypeMenuAccordionCollapsedDivider: {
            height: 1,
            width: '100%',
            backgroundColor: theme.border,
        },

        stickToBottom: {
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
        },

        stickToLeft: {
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
        },

        stickToTop: {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
        },

        earlyDiscountButton: {
            flexGrow: 1,
            flexShrink: 1,
            flexBasis: 'auto',
        },

        backgroundWhite: {
            backgroundColor: colors.white,
        },

        embeddedDemoIframe: {
            height: '100%',
            width: '100%',
            border: 'none',
        },

        featureTrainingModalNavButtons: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            gap: variables.spacing2,
        },

        twoColumnLayoutCol: {
            flexGrow: 1,
            flexShrink: 1,
            // Choosing a lowest value just above the threshold for the items to adjust width against the various screens. Only 2 items are shown 35 * 2 = 70 thus third item of 35% width can't fit forcing a two column layout.
            flexBasis: '35%',
        },

        thumbnailImageContainerHover: {
            backgroundColor: theme.hoverComponentBG,
        },

        thumbnailImageContainerHighlight: {
            backgroundColor: theme.highlightBG,
        },

        multiScanEducationalPopupImage: {
            backgroundColor: colors.pink700,
            overflow: 'hidden',
            paddingHorizontal: 0,
            aspectRatio: variables.multiScanIllustrationAspectRatio,
        },

        receiptPreview: toViewStyle({
            position: 'absolute',
            // Fallback corner; ReceiptPreview overrides left/top to sit beside the hovered thumbnail.
            left: 60,
            top: 60,
            width: variables.receiptPreviewWidth,
            maxHeight: 'calc(100vh - 120px)',
            borderRadius: variables.componentBorderRadiusLarge,
            borderWidth: 1,
            borderColor: theme.border,
            overflow: 'hidden',
            boxShadow: theme.shadow,
            backgroundColor: theme.appBG,
        }),

        receiptPreviewEReceiptsContainer: {
            ...sizing.w100,
            ...sizing.h100,
            backgroundColor: colors.green800,
        },

        // The floating card is the containing block (translateZ0), so a resizable single RHP's card fills it at whatever width
        // it is dragged to, independent of the box react-navigation measures (singleRHPStackBox).
        singleRHPCardInterpolatorStyles: {
            ...positioning.pFixed,
            top: 0,
            right: 0,
            width: '100%',
            height: '100%',
        },

        flexibleHeight: {
            height: 'auto',
            minHeight: 200,
        },

        receiptCellLoadingContainer: {
            backgroundColor: theme.activeComponentBG,
        },

        wideRHPMoneyRequestReceiptViewScrollViewContainer: {
            ...spacing.pt4,
            ...spacing.pb2,
            minHeight: '100%',
        },

        uploadFileView: getReceiptDropZoneViewStyle(theme, variables.uploadViewMargin, 40),

        textInputAndIconContainer: {
            zIndex: -1,
            flexDirection: 'row',
        },
        statusIndicator: {
            borderColor: theme.sidebar,
            borderRadius: 8,
            borderWidth: 2,
            position: 'absolute',
            right: -4,
            top: -3,
            height: 12,
            width: 12,
            zIndex: 10,
        },
        searchDisplayIndicator: {
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 0,
            backgroundColor: theme.sidebar,
            right: -5,
            top: -5,
        },
        searchDisplayIndicatorSmall: {
            height: 10,
            width: 10,
            right: -4,
            top: -4,
        },
        // Inset the green fill instead of covering it with a border to avoid an antialiased green fringe on iOS.
        searchDisplayIndicatorDot: {
            height: 8,
            width: 8,
            borderRadius: 4,
            backgroundColor: theme.success,
        },
        searchDisplayIndicatorDotSmall: {
            height: 6,
            width: 6,
            borderRadius: 3,
        },
        navigationTabBarStatusIndicator: {
            borderColor: theme.sidebar,
            borderRadius: 8,
            borderWidth: 2,
            position: 'absolute',
            right: -2,
            top: -3,
            height: 12,
            width: 12,
            zIndex: 10,
        },
        modalStackNavigatorContainer: toViewStyle({
            height: '100%',
            right: 0,
            position: Platform.OS === 'web' ? 'fixed' : 'absolute',
        }),
        twoFactorAuthCodesBox: {
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.highlightBG,
            paddingVertical: 28,
            borderRadius: 16,
            marginTop: 32,
        },
        twoFactorAuthSecretBox: {
            backgroundColor: theme.highlightBG,
            borderRadius: 16,
        },
        anonymousRoomFooter: {
            padding: 20,
            backgroundColor: theme.cardBG,
            borderRadius: variables.componentBorderRadiusLarge,
            overflow: 'hidden',
        },
        dropzoneArea: {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100%',
            height: '100%',
        },
        easeInOpacityTransition: {
            transition: 'opacity 0.2s ease-in',
        },
        overscrollSpacerPosition: {
            position: 'absolute',
            left: 0,
            right: 0,
        },
        emptyStateHeader: {
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 24,
        },
        sidePanelOverlay: {
            ...positioning.pFixed,
            top: 0,
            bottom: 0,
            left: 0,
            right: -variables.sideBarWidth,
            backgroundColor: theme.overlay,
        },
        // Straddles the side panel's left edge, so the line drawn at its centre runs just outside the panel's border.
        sidePanelResizeHandle: {
            ...positioning.pAbsolute,
            top: 0,
            bottom: 0,
            left: -CONST.RESIZE_HANDLE.PANE_HIT_WIDTH / 2,
            width: CONST.RESIZE_HANDLE.PANE_HIT_WIDTH,
        } satisfies ViewStyle,

        sidePanelContent: toViewStyle({
            position: Platform.OS === 'web' ? 'fixed' : 'absolute',
            top: 0,
            bottom: 0,
            right: 0,
            height: '100%',
            backgroundColor: theme.modalBackground,
            borderLeftColor: theme.border,
        }),
        searchBarMargin: {
            marginHorizontal: 20,
            marginBottom: 20,
        },
        loadingMessage: {
            alignItems: 'center',
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
        },
        domainIcon: {
            backgroundColor: theme.border,
            padding: 5,
            borderRadius: 8,
            width: 28,
            height: 28,
        },
        domainIconCompact: {
            backgroundColor: theme.border,
            padding: 10,
            borderRadius: 8,
            width: 40,
            height: 40,
        },
        copyableTextField: {
            color: theme.textSupporting,
            flex: 1,
            ...FontUtils.fontFamily.platform.MONOSPACE,
            ...wordBreak.breakWord,
        },
        copyableTextFieldMinHeight: {
            minHeight: variables.componentSizeNormal + 32,
        },

        copyableTextFieldButton: {
            width: 28,
            height: 28,
            borderRadius: variables.buttonBorderRadius,
            justifyContent: 'center',
            alignItems: 'center',
        },
        // Single-line code blocks keep the copy button tight to the corner.
        codeBlockCopyButtonWrapper: {
            position: 'absolute',
            top: 4,
            right: 4,
        },
        // Multi-line code blocks get extra breathing room around the copy button.
        codeBlockCopyButtonWrapperMultiline: {
            position: 'absolute',
            top: 8,
            right: 8,
        },
        moneyRequestView: {
            position: 'relative',
            paddingTop: 16,
            marginTop: -16,
            ...overflowMoneyRequestView,
        },
        wordBreakAll: {
            ...wordBreak.breakAll,
        },
        preferencesStaticIllustration: {
            width: 280,
            height: 180,
        },
        securitySettingsStaticIllustration: {
            width: 112,
            height: 160,
        },
        commuterExclusionStaticIllustration: {
            width: 160,
            height: 140,
        },
        helpStaticIllustration: {
            width: 174,
            height: 156,
        },
        connectionsStaticIllustration: {
            width: 364,
            height: 166,
        },
        copilotsIllustration: {
            width: 272,
            height: 138,
        },
        copilotRoleBadge: {
            marginLeft: 6,
        },
        aboutStaticIllustration: {
            width: 100,
            height: 106,
        },
        troubleshootStaticIllustration: {
            width: 170,
            height: 160,
        },
        saveTheWorldStaticIllustration: {
            width: 179,
            height: 180,
        },
        paymentMethodErrorRow: {
            paddingHorizontal: variables.iconSizeMenuItem + variables.iconSizeNormal / 2,
        },
        transactionReceiptButton: {
            minWidth: variables.transactionReceiptButtonWidth,
        },
        chartWebFallback: {
            flex: 1,
            justifyContent: 'center',
            alignItems: 'center',
            backgroundColor: theme.highlightBG,
            borderRadius: variables.componentBorderRadiusLarge,
            padding: 20,
            minHeight: CHART_CONTENT_MIN_HEIGHT,
        },
        chartHeader: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: variables.componentBorderRadius,
            marginBottom: 16,
        },
        chartTitle: {
            ...textVariants.textStrong,
            color: theme.text,
        },
        chartTooltipBox: {
            backgroundColor: theme.appBG,
            borderColor: theme.border,
            borderWidth: 1,
            borderRadius: variables.componentBorderRadiusNormal,
            boxShadow: theme.shadow,
            padding: 12,
            rowGap: 8,
        },
        chartTooltipLayer: {
            ...tooltipPlatformStyle,
            zIndex: variables.tooltipZIndex,
        },
        chartTooltipOrigin: {
            position: 'absolute',
            top: 0,
            left: 0,
        },
        chartTooltipTitle: {
            ...textVariants.labelStrong,
            color: theme.text,
        },
        chartTooltipText: {
            ...textVariants.label,
            color: theme.text,
        },
        chartTooltipDot: {
            borderRadius: '50%',
            width: 8,
            height: 8,
        },
        chartTooltipAverageDash: {
            width: 7,
            height: 1,
            borderRadius: 0.5,
            backgroundColor: theme.text,
            opacity: VictoryTheme.averageLine.opacity,
        },
        chartContainer: {
            borderRadius: variables.componentBorderRadiusLarge,
        },
        chartContent: {
            height: CHART_CONTENT_MIN_HEIGHT,
        },
        chartActivityIndicator: {
            height: CHART_CONTENT_MIN_HEIGHT,
            justifyContent: 'center',
            alignItems: 'center',
        },
        pieChartLegendContainer: {
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            marginHorizontal: variables.pieChartLegendMargin,
            marginTop: variables.pieChartLegendMargin,
            flexDirection: 'row',
            flexWrap: 'wrap',
            rowGap: 8,
            columnGap: 16,
        },
        pieChartCenterLabel: {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: 16,
        },
        pieChartLegendDot: {
            borderRadius: '50%',
            width: 8,
            height: 8,
        },
        pieChartLegendLabel: {
            fontSize: variables.iconSizeExtraSmall,
            lineHeight: variables.lineHeightChartLabel,
        },
        // `getPieChartLoadingHeight` sizes the loading chart from the responsive legend styles below, so update it with them.
        pieChartResponsiveRow: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            columnGap: VictoryTheme.pie.legendGap,
        },
        pieChartResponsiveColumn: {
            flexDirection: 'column',
            alignItems: 'center',
        },
        pieChartLegendSide: {
            minWidth: VictoryTheme.pie.legendMinWidth,
            flexShrink: 1,
            justifyContent: 'center',
            rowGap: VictoryTheme.pie.legendRowGap,
        },
        pieChartLegendBelow: {
            alignSelf: 'stretch',
            marginTop: VictoryTheme.pie.legendStackGap,
            rowGap: VictoryTheme.pie.legendRowGap,
        },
        pieChartLegendRow: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            columnGap: 8,
        },
        pieChartLegendDotColumn: {
            height: variables.lineHeightChartLabel,
            justifyContent: 'center',
        },
        chartInlineTable: {
            marginTop: 32,
            rowGap: 24,
        },
        chartInlineTableDot: {
            borderRadius: '50%',
            width: 16,
            height: 16,
            margin: 2,
        },
        chartInlineTableAvatarBorder: {
            borderWidth: 2,
            borderRadius: '50%',
        },
    }) satisfies StaticStyles;

const dynamicStyles = (theme: ThemeColors) =>
    ({
        // Fixed width so the stack never re-measures mid-drag, and always rendered because adding or removing it remounts the stack.
        singleRHPStackBox: (isResizable: boolean) =>
            (isResizable
                ? {
                      ...positioning.pAbsolute,
                      top: 0,
                      right: 0,
                      bottom: 0,
                      width: variables.rhpWidth,
                  }
                : flex.flex1) satisfies ViewStyle,

        // Sized like the lone floating card, so a drag paints its width through the CSS variable and the handle sits on its left edge.
        singleRHPExtendedCardInterpolatorStyles: (singleRHPWidth: number) =>
            ({
                ...getRHPExtendedCardFrame(theme),
                // Border-box card, so the border is added back on top of the width or the content gets clipped.
                width: getSingleRHPWidthStyleValue(singleRHPWidth, RHP_FLOATING_CARD_BORDERS_WIDTH),
            }) satisfies ViewStyle,

        // Straddles the left edge of the single RHP card, whether floating alone (RHPFloatingCard) or stacked on a wide card, both flush with the same right margin.
        rhpResizeHandle: (singleRHPWidth: number) =>
            ({
                ...positioning.pAbsolute,
                top: variables.rhpFloatingCardMargin,
                bottom: variables.rhpFloatingCardMargin,
                width: CONST.RESIZE_HANDLE.PANE_HIT_WIDTH,
                right: getSingleRHPWidthStyleValue(singleRHPWidth, RHP_FLOATING_CARD_INSET - CONST.RESIZE_HANDLE.PANE_HIT_WIDTH / 2),
            }) satisfies ViewStyle,

        // Spans the single RHP card and the handle straddling its left edge, and shares their containing block's right, top and bottom edges.
        rhpResizableDialog: (singleRHPWidth: number) =>
            ({
                ...positioning.pAbsolute,
                ...pointerEventsBoxNone,
                top: 0,
                right: 0,
                bottom: 0,
                width: getSingleRHPWidthStyleValue(singleRHPWidth, RHP_FLOATING_CARD_INSET + CONST.RESIZE_HANDLE.PANE_HIT_WIDTH / 2),
            }) satisfies ViewStyle,

        // Floats the offline indicator above a footer laid over the bottom of a tab root screen, without shrinking the
        // content that runs under the footer. Touches pass through to that content, so it still scrolls when the
        // indicator covers all of it that is left on a short landscape screen.
        offlineIndicatorAboveFooter: (footerHeight: number) =>
            ({
                position: 'absolute',
                right: 0,
                bottom: footerHeight,
                left: 0,
                zIndex: variables.searchFooterZIndex,
                backgroundColor: theme.appBG,
                ...pointerEventsNone,
            }) satisfies ViewStyle,

        // Fills the screen from the top of the tab bar down to the bottom edge, so no content shows between the
        // offline indicator and the bar. Touches pass through to the content under it, as above a footer.
        tabBarOfflineIndicator: (tabBarCoveredHeight: number) =>
            ({
                position: 'absolute',
                right: 0,
                bottom: 0,
                left: 0,
                height: CONST.OFFLINE_INDICATOR_HEIGHT + tabBarCoveredHeight,
                paddingBottom: tabBarCoveredHeight,
                backgroundColor: theme.appBG,
                ...pointerEventsNone,
            }) satisfies ViewStyle,

        // The chat preview sits on the context menu sheet and grows with its messages, up to the top inset.
        contextMenuChatPeek: (maxHeight: number, bottom: number) =>
            ({
                position: 'absolute',
                maxHeight,
                right: variables.contextMenuPreviewGap,
                bottom,
                left: variables.contextMenuPreviewGap,
                borderRadius: variables.componentBorderRadiusLarge,
                backgroundColor: theme.appBG,
                overflow: 'hidden',
            }) satisfies ViewStyle,

        // The copy of the pressed message sits where the message is, on the background a message has under the mouse, so it reads as the one picked.
        // It is cut when the message is taller than the space above the sheet.
        contextMenuMessageHighlight: (frame: {x: number; y: number; width: number}, height: number, isOnSheet: boolean) =>
            ({
                position: 'absolute',
                top: frame.y,
                left: frame.x,
                width: frame.width,
                // A message resting on the sheet runs on behind the sheet's rounded corners, so no dimmed chat shows between the two.
                height: isOnSheet ? height + variables.componentBorderRadiusLarge : height,
                borderTopLeftRadius: variables.componentBorderRadiusNormal,
                borderTopRightRadius: variables.componentBorderRadiusNormal,
                borderBottomLeftRadius: isOnSheet ? 0 : variables.componentBorderRadiusNormal,
                borderBottomRightRadius: isOnSheet ? 0 : variables.componentBorderRadiusNormal,
                backgroundColor: theme.hoverComponentBG,
                boxShadow: theme.shadow,
                overflow: 'hidden',
                ...pointerEventsNone,
            }) satisfies ViewStyle,

        // Runs a footer's background down under the tab bar that covers the bottom of a tab root screen, so the
        // footer's content sits above the bar.
        tabRootFooter: (tabBarCoveredHeight: number) =>
            ({
                paddingBottom: tabBarCoveredHeight,
                backgroundColor: theme.appBG,
            }) satisfies ViewStyle,

        // Zero-height strip anchored above the native tab bar, so the floating buttons can be positioned
        // against it without taking part in the tab screen's layout.
        nativeTabBarFloatingButtons: (bottom: number, left: number, right: number) =>
            ({
                position: 'absolute',
                right,
                bottom,
                left,
                height: 0,
            }) satisfies ViewStyle,

        // Lays the debug mode banner over the bottom of the screen, right above the native tab bar.
        nativeTabBarDebugBanner: (bottom: number, left: number, right: number) =>
            ({
                position: 'absolute',
                right,
                bottom,
                left,
            }) satisfies ViewStyle,

        // Covers Material's bar and the gesture inset under it, and casts the shadow up over the screen content.
        androidNativeTabBarShadow: (bottomInset: number) =>
            ({
                position: 'absolute',
                right: 0,
                bottom: 0,
                left: 0,
                height: variables.androidNativeTabBarHeight + bottomInset,
                boxShadow: theme.androidTabBarShadow,
            }) satisfies ViewStyle,

        getSplitListItemAmountStyle: (inputMarginLeft: number, amountWidth: DimensionValue) => ({
            marginLeft: inputMarginLeft,
            width: amountWidth,
            marginRight: 4,
        }),

        // The width is shrunk by the Side Panel offset at the call site (passed in), so the super wide
        // sheet's left edge stays put instead of being pushed off-screen while the Side Panel is open.
        // See https://github.com/Expensify/App/issues/99035
        getSuperWideRHPExtendedCardInterpolatorStyles: (width: ReturnType<typeof Animated.subtract>) =>
            ({
                ...getRHPExtendedCardFrame(theme),
                width,
            }) satisfies Animated.WithAnimatedValue<ViewStyle>,

        uploadFileViewBorderWidth: (isSmallScreenWidth: boolean) =>
            ({
                borderWidth: isSmallScreenWidth ? 0 : 2,
            }) satisfies ViewStyle,

        chooseFilesView: (isSmallScreenWidth: boolean) =>
            ({
                ...getReceiptDropZoneViewStyle(theme, variables.chooseFilesViewMargin, 20),
                borderWidth: isSmallScreenWidth ? 0 : 2,
            }) satisfies ViewStyle,

        autoGrowHeightInputContainer: (textInputHeight: number, minHeight: number, maxHeight: number) =>
            ({
                height: lodashClamp(textInputHeight, minHeight, maxHeight),
                minHeight,
            }) satisfies ViewStyle,

        // The hidden copy is absolutely positioned. On native, a maxWidth there only clamps its box after the text is laid out against the
        // wider parent, so long text wrapped into fewer lines than the input and the measured height cut off the last lines. Once the input's
        // width is known, a fixed width wraps the copy like the input. Until then, or while it is 0, a fixed width would measure one character per line.
        autoGrowHeightHiddenInput: (width: number | null, maxHeight?: number) =>
            ({
                maxWidth: width ?? 0,
                ...(!!width && {width}),
                maxHeight: maxHeight && maxHeight + 1,
                overflow: 'hidden',
            }) satisfies TextStyle,

        textInputLabelTransformation: (translateY: SharedValue<number>, scale: SharedValue<number>, isForTextComponent?: boolean) => {
            'worklet';

            if (isForTextComponent) {
                return {
                    fontSize: interpolate(scale.get(), [0, ACTIVE_LABEL_SCALE], [0, variables.fontSizeLabel]),
                } satisfies TextStyle;
            }

            return {
                transform: [{translateY: translateY.get()}],
                fontSize: interpolate(scale.get(), [0, ACTIVE_LABEL_SCALE], [0, variables.fontSizeLabel]),
            } satisfies TextStyle;
        },

        /** The part of the screen the More menu covers: everything above the bar, laid over the floating buttons. */
        moreMenuArea: (bottom: number, left: number, right: number) =>
            ({
                ...StyleSheet.absoluteFill,
                bottom,
                left,
                right,
                zIndex: variables.moreMenuAreaZIndex,
                justifyContent: 'flex-end',
            }) satisfies ViewStyle,

        // The card is as wide as the bar under it, short of the inset a floating bar keeps from the screen's sides where the bar
        // spans the window. The area the card sits in can already keep out of a side inset, so the card's margins count from
        // the area's edges.
        moreMenuCard: (bottomOffset: number, tabBarInset: number, leftInset: number, rightInset: number, areaLeftInset: number, areaRightInset: number) =>
            ({
                marginLeft: Math.max(tabBarInset, leftInset, variables.floatingTabBarHorizontalInset) - areaLeftInset,
                marginRight: Math.max(tabBarInset, rightInset, variables.floatingTabBarHorizontalInset) - areaRightInset,
                marginBottom: bottomOffset + variables.moreMenuCardGap,
                borderRadius: variables.componentBorderRadiusCard,
                backgroundColor: theme.componentBG,
                boxShadow: theme.shadow,
            }) satisfies ViewStyle,

        // The More menu card grows out of the More item and shrinks back into it. More ends a horizontal bar on the right and a
        // vertical bar at the bottom, so the card grows from its bottom left corner only when the vertical bar is on the left.
        moreMenuCardTransformOrigin: (isMoreItemOnLeft: boolean) =>
            ({
                transformOrigin: isMoreItemOnLeft ? 'bottom left' : 'bottom right',
            }) satisfies ViewStyle,

        // A row's corners sit inside the card's at the card's padding, so they share the card's curve.
        moreMenuRow: (isGlass: boolean) =>
            ({
                borderRadius: (isGlass ? variables.componentBorderRadiusXLarge : variables.componentBorderRadiusCard) - variables.moreMenuCardPadding,
            }) satisfies ViewStyle,

        statusIndicatorColor: (backgroundColor: string = theme.danger) =>
            ({
                backgroundColor,
            }) satisfies ViewStyle,

        modalStackNavigatorContainerWidth: (isSmallScreenWidth: boolean) =>
            ({
                width: isSmallScreenWidth ? '100%' : variables.rhpWidth,
            }) satisfies ViewStyle,

        OnboardingNavigatorInnerView: (shouldUseNarrowLayout: boolean) =>
            ({
                width: shouldUseNarrowLayout ? variables.onboardingModalWidth : '100%',
                height: shouldUseNarrowLayout ? 732 : '100%',
                borderRadius: shouldUseNarrowLayout ? 16 : 0,
            }) satisfies ViewStyle,

        createMenuPositionSidebar: (windowHeight: number) =>
            ({
                horizontal: 16,
                // Menu should be displayed 8px above the floating action button.
                // To achieve that sidebar must be moved by: distance from the bottom of the sidebar to the fab (16px) + fab height on a wide layout (variables.componentSizeNormal) + distance above the fab (8px)
                vertical: windowHeight - 16 - variables.componentSizeNormal - 8,
            }) satisfies AnchorPosition,

        overlayStyles: ({
            progress,
            positionLeftValue,
            positionRightValue,
            edgeBand,
            maxOpacity,
        }: {
            progress: OverlayStylesParams;
            positionLeftValue: OverlayPositionValue;
            positionRightValue: OverlayPositionValue;
            edgeBand?: OverlayEdgeBand;
            maxOpacity: number;
        }) =>
            ({
                // We need to stretch the overlay to cover the sidebar and the translate animation distance.
                left: positionLeftValue,
                right: positionRightValue,
                // A band takes a height instead of an inset from the opposite edge. That inset would come from the window height, which
                // on iOS shrinks to the visible area when the keyboard opens while this fixed overlay still spans the page, so the band
                // would grow over the content it borders.
                top: edgeBand?.edge === 'bottom' ? undefined : 0,
                bottom: edgeBand?.edge === 'top' ? undefined : 0,
                height: edgeBand?.height,
                opacity: progress.interpolate({
                    inputRange: [0, 0.5],
                    outputRange: [0, maxOpacity],
                    extrapolate: 'clamp',
                }),
            }) satisfies Animated.WithAnimatedValue<ViewStyle>,

        getPDFPasswordFormStyle: (isSmallScreenWidth: boolean) =>
            ({
                width: isSmallScreenWidth ? '100%' : 350,
                flexBasis: isSmallScreenWidth ? '100%' : 350,
                flexGrow: 0,
                alignSelf: 'flex-start',
            }) satisfies ViewStyle,

        centeredModalStyles: (isSmallScreenWidth: boolean, isFullScreenWhenSmall: boolean) =>
            ({
                borderWidth: isSmallScreenWidth && !isFullScreenWhenSmall ? 1 : 0,
                marginHorizontal: isSmallScreenWidth ? 0 : 20,
            }) satisfies ViewStyle,

        twoFactorAuthCodesBoxPadding: ({isExtraSmallScreenWidth, isSmallScreenWidth}: TwoFactorAuthCodesBoxParams) => {
            let paddingHorizontal = spacing.ph9;

            if (isSmallScreenWidth) {
                paddingHorizontal = spacing.ph4;
            }

            if (isExtraSmallScreenWidth) {
                paddingHorizontal = spacing.ph2;
            }

            return {
                ...paddingHorizontal,
            } satisfies ViewStyle;
        },

        anonymousRoomFooterFlexDirection: (isSmallSizeLayout: boolean) =>
            ({
                flexDirection: isSmallSizeLayout ? 'column' : 'row',
                ...(!isSmallSizeLayout && {
                    alignItems: 'center',
                    justifyContent: 'space-between',
                }),
            }) satisfies ViewStyle & TextStyle,
        anonymousRoomFooterWordmarkAndLogoContainer: (isSmallSizeLayout: boolean) =>
            ({
                ...(isSmallSizeLayout && {
                    justifyContent: 'space-between',
                    marginTop: 16,
                }),
            }) satisfies ViewStyle,

        workspaceUpgradeIntroBox: ({isExtraSmallScreenWidth}: WorkspaceUpgradeIntroBoxParams): ViewStyle => {
            let paddingHorizontal = spacing.ph5;
            let paddingVertical = spacing.pv5;

            if (isExtraSmallScreenWidth) {
                paddingHorizontal = spacing.ph2;
                paddingVertical = spacing.pv2;
            }

            return {
                ...paddingVertical,
                ...paddingHorizontal,
            } satisfies ViewStyle;
        },

        rootNavigatorContainerStyles: (isSmallScreenWidth: boolean, sidebarWidth: number = variables.sideBarWithLHBWidth) =>
            ({marginLeft: isSmallScreenWidth ? 0 : sidebarWidth, flex: 1}) satisfies ViewStyle,

        activeDropzoneDashedBorder: (borderColor: string, isActive: boolean) => {
            const browser = getBrowser();
            const isSafariOrChromeBrowser = getPlatform() === CONST.PLATFORM.WEB && (browser === CONST.BROWSER.SAFARI || browser === CONST.BROWSER.CHROME);

            return {
                opacity: isActive ? 1 : 0,
                ...(isSafariOrChromeBrowser && {
                    backgroundImage: `url("data:image/svg+xml,%3csvg width='100%25' height='100%25' xmlns='http://www.w3.org/2000/svg'%3e%3crect x='1' y='1' width='calc(100%25 - 3px)' height='calc(100%25 - 3px)' fill='none' stroke='${encodeURIComponent(borderColor)}' stroke-width='2' stroke-dasharray='8' stroke-dashoffset='4 8' stroke-linecap='round' rx='8' ry='8' /%3e%3c/svg%3e")`,
                    backgroundSize: '100% 100%',
                    backgroundRepeat: 'no-repeat',
                }),
                // fallback for the desktop and other browsers that this svg doesn't work with
                ...(!isSafariOrChromeBrowser && {
                    borderWidth: 2,
                    borderStyle: 'dashed',
                    borderColor,
                    borderRadius: variables.componentBorderRadiusNormal,
                }),
            };
        },

        attachmentDropOverlay: (isActive?: boolean) => ({
            backgroundColor: isActive ? theme.attachmentDropUIBGActive : theme.attachmentDropUIBG,
            transition: 'background-color 0.2s ease-in',
        }),

        receiptDropOverlay: (isActive?: boolean) => ({
            backgroundColor: isActive ? theme.receiptDropUIBGActive : theme.receiptDropUIBG,
            transition: 'background-color 0.2s ease-in',
        }),

        fileUploadImageWrapper: (fileTopPosition: number) =>
            ({
                top: fileTopPosition,
            }) satisfies ViewStyle,

        tabText: (isSelected: boolean, hasIcon = false): TextStyle => ({
            marginLeft: hasIcon ? 8 : 0,
            ...FontUtils.fontFamily.platform.EXP_NEUE_BOLD,
            color: isSelected ? theme.text : theme.textSupporting,
            lineHeight: variables.lineHeightLarge,
            fontSize: variables.fontSizeLabel,
        }),

        tabBackground: (hovered: boolean, isFocused: boolean, isDisabled: boolean, background: string | Animated.AnimatedInterpolation<string>): ViewStyle => {
            if (isDisabled) {
                return {backgroundColor: undefined};
            }

            return {
                backgroundColor: hovered && !isFocused ? theme.highlightBG : (background as string),
            };
        },

        tabOpacity: (
            isDisabled: boolean,
            hovered: boolean,
            isFocused: boolean,
            activeOpacityValue: number | Animated.AnimatedInterpolation<number>,
            inactiveOpacityValue: number | Animated.AnimatedInterpolation<number>,
        ) => {
            if (isDisabled) {
                return {
                    opacity: activeOpacityValue,
                };
            }

            return {
                opacity: hovered && !isFocused ? inactiveOpacityValue : activeOpacityValue,
            };
        },

        overscrollSpacer: (backgroundColor: string, height: number) =>
            ({
                backgroundColor,
                height,
                top: -height,
            }) satisfies ViewStyle,

        justSignedInModalAnimation: (is2FARequired: boolean) => ({
            height: is2FARequired ? variables.modalTopIconHeight : variables.modalTopBigIconHeight,
        }),

        screenWrapperContainerMinHeight: (minHeight: number | undefined) => ({
            minHeight,
        }),

        aspectRatioLottie: (animation: DotLottieAnimation) => ({aspectRatio: animation.w / animation.h}),

        colorSchemeStyle: (colorScheme: ColorScheme) => ({colorScheme}),

        emojiHeaderContainerWidth: (isSmallScreenWidth: boolean, windowWidth: number) =>
            ({
                width: isSmallScreenWidth ? windowWidth - 32 : CONST.EMOJI_PICKER_SIZE.WIDTH - 32,
            }) satisfies ViewStyle,

        sidePanelOverlayOpacity: (isOverlayVisible: boolean) => ({
            opacity: isOverlayVisible ? variables.overlayOpacity : 0,
        }),
        sidePanelContentWidth: (shouldUseNarrowLayout: boolean, sidePanelWidth: number): ViewStyle => ({
            width: shouldUseNarrowLayout ? '100%' : getSidePanelWidthStyleValue(sidePanelWidth),
        }),
        sidePanelContentBorderWidth: (isExtraLargeScreenWidth: boolean): ViewStyle => ({
            borderLeftWidth: isExtraLargeScreenWidth ? 1 : 0,
        }),

        searchBarWidth: (shouldUseNarrowLayout: boolean) => ({
            maxWidth: shouldUseNarrowLayout ? '100%' : 300,
        }),

        getWidgetRowGroupStyle: (shouldUseNarrowLayout: boolean): ViewStyle => ({
            flexDirection: 'column',
            marginBottom: shouldUseNarrowLayout ? 8 : 20,
        }),

        getSafeAreaPressablePosition: (safeAreaPosition: 'right' | 'left', width: number): ViewStyle => ({
            position: 'absolute',
            [safeAreaPosition]: 0,
            top: 0,
            bottom: 0,
            width,
        }),

        getSelectionListPopoverHeight: ({
            itemCount,
            itemHeight = variables.optionRowHeightCompact,
            windowHeight,
            isInLandscapeMode,
            hasTitle,
            hasHeader,
            hasButton = true,
            isSearchable,
            isNegatable,
            extraHeight = 0,
        }: SelectionListPopover) => {
            const MODAL_VERTICAL_PADDING = variables.popoverVerticalPadding;
            const BUTTON_HEIGHT = hasButton ? 48 : 0;
            const HEADER_HEIGHT = hasHeader ? 48 : 0;
            const TITLE_HEIGHT = hasTitle ? 34 : 0;
            const SEARCHBAR_HEIGHT = isSearchable ? variables.popoverSearchInputHeight : 0;
            const NEGATION_TOGGLE_BORDER_WIDTH = 1;
            const NEGATION_TOGGLE_HEIGHT = isNegatable ? variables.componentSizeSmall + NEGATION_TOGGLE_BORDER_WIDTH * 2 + spacing.gap3.gap : 0;

            const ESTIMATED_LIST_HEIGHT = itemCount * itemHeight + SEARCHBAR_HEIGHT + extraHeight;
            const ESTIMATED_NON_LIST_HEIGHT = BUTTON_HEIGHT + HEADER_HEIGHT + TITLE_HEIGHT + MODAL_VERTICAL_PADDING + NEGATION_TOGGLE_HEIGHT;

            const heightRatio = isInLandscapeMode ? CONST.MODAL_MAX_HEIGHT_TO_WINDOW_HEIGHT_RATIO_LANDSCAPE_MODE : CONST.MODAL_MAX_HEIGHT_TO_WINDOW_HEIGHT_RATIO;

            // Native platforms don't support maxHeight in the way thats expected, so lets manually set the height to either
            // the listHeight, the max height of the popover, or 90% of the window height, such that we never overflow the screen
            // and never expand over the max height
            const height = Math.min(ESTIMATED_LIST_HEIGHT, CONST.POPOVER_DROPDOWN_MAX_HEIGHT - ESTIMATED_NON_LIST_HEIGHT, windowHeight * heightRatio - ESTIMATED_NON_LIST_HEIGHT);
            return {height};
        },

        getPopoverMaxHeight: (windowHeight: number, isInLandscapeMode: boolean) => {
            const heightRatio = isInLandscapeMode ? CONST.MODAL_MAX_HEIGHT_TO_WINDOW_HEIGHT_RATIO_LANDSCAPE_MODE : CONST.MODAL_MAX_HEIGHT_TO_WINDOW_HEIGHT_RATIO;
            return {maxHeight: Math.min(CONST.POPOVER_DROPDOWN_MAX_HEIGHT, windowHeight * heightRatio)};
        },

        getMoneyRequestViewImage: (showBorderless: boolean) => ({
            ...spacing.mh5,
            overflow: 'hidden',
            borderWidth: showBorderless ? 0 : 1,
            borderColor: theme.border,
            borderRadius: variables.componentBorderRadiusLarge,
            height: 180,
            maxWidth: '100%',
        }),

        getCenteredModalOuterView: (shouldDockToBottom: boolean) =>
            ({
                justifyContent: shouldDockToBottom ? 'flex-end' : 'center',
            }) as const,

        getCenteredModalInnerView: (shouldDockToBottom: boolean, width?: number, height?: DimensionValue) => {
            const borderBottomRadius = shouldDockToBottom ? 0 : variables.componentBorderRadiusLarge;

            return {
                width: shouldDockToBottom ? '100%' : (width ?? variables.featureTrainingModalWidth),
                // No default height - the card hugs its content (children must have intrinsic height)
                height,
                maxHeight: '100%' as const,
                borderRadius: variables.componentBorderRadiusLarge,
                borderBottomRightRadius: borderBottomRadius,
                borderBottomLeftRadius: borderBottomRadius,
                overflow: 'hidden' as const,
                backgroundColor: theme.componentBG,
            };
        },

        getCardAuthenticationModalInnerView: (shouldUseNarrowLayout: boolean) =>
            ({
                flex: 1,
                margin: shouldUseNarrowLayout ? 0 : 20,
                borderRadius: shouldUseNarrowLayout ? 0 : variables.componentBorderRadiusLarge,
                overflow: 'hidden',
                boxShadow: shouldUseNarrowLayout ? undefined : theme.shadow,
                backgroundColor: theme.componentBG,
            }) satisfies ViewStyle,

        getTestToolsNavigatorOuterView: (shouldUseNarrowLayout: boolean) => ({
            justifyContent: shouldUseNarrowLayout ? 'flex-end' : 'center',
        }),

        getTestToolsNavigatorInnerView: (shouldUseNarrowLayout: boolean, isAuthenticated: boolean) => {
            const borderBottomRadius = shouldUseNarrowLayout ? 0 : variables.componentBorderRadiusLarge;
            // Use fixed height values based on the actual content height after the removal of the
            // "Use profiling" and "Client side logging" menu items.
            // - ~654px when authenticated
            // - ~400px when unauthenticated
            // For narrow layouts, we keep using percentages because fixed heights like 654px can overflow on mWeb Safari.
            const defaultHeight = shouldUseNarrowLayout ? '78%' : 654;
            const height = isAuthenticated ? defaultHeight : 400;

            return {
                width: shouldUseNarrowLayout ? '100%' : '91%',
                height,
                maxHeight: '100%',
                borderRadius: variables.componentBorderRadiusLarge,
                borderBottomRightRadius: borderBottomRadius,
                borderBottomLeftRadius: borderBottomRadius,
                overflow: 'hidden',
            };
        },

        getEmptyStateCompanyCardsIllustrationContainer: (shouldUseNarrowLayout: boolean) => (shouldUseNarrowLayout ? {height: 220} : {aspectRatio: 680 / 220}),

        getEmptyStateCompanyCardsIllustration: (shouldUseNarrowLayout: boolean) => (shouldUseNarrowLayout ? {width: 680, height: 220} : {width: '100%', height: '100%'}),

        searchListContentContainerStyles: (hasFilterBars: boolean) => ({
            paddingTop: getSearchNarrowHeaderHeight(hasFilterBars),
        }),

        sectionMenuItem: (shouldUseNarrowLayout: boolean) => ({
            borderRadius: 8,
            paddingLeft: 16,
            paddingRight: 16,
            paddingVertical: shouldUseNarrowLayout ? 8 : 4,
            height: shouldUseNarrowLayout ? variables.sectionMenuItemHeight : variables.sectionMenuItemHeightCompact,
            alignItems: 'center',
        }),

        searchActionsBar: (shouldUseNarrowLayout: boolean) => ({
            alignItems: 'center',
            height: shouldUseNarrowLayout ? variables.componentSizeNormal : variables.h28,
            justifyContent: 'center',
            width: shouldUseNarrowLayout ? variables.componentSizeNormal : variables.h28,
            backgroundColor: shouldUseNarrowLayout ? undefined : theme.buttonDefaultBG,
            borderRadius: 999,
        }),

        // The 40px bulk-actions button swaps in for the table filter bar row (32px search bar on wide layouts, 44px on narrow),
        // so offset its vertical margin to keep the row height identical and prevent the table from shifting.
        tableBulkActionsButton: (shouldUseNarrowTableLayout: boolean) => ({
            marginVertical: shouldUseNarrowTableLayout ? 2 : -4,
        }),
    }) satisfies DynamicStyles;

// Styles that cannot be wrapped in StyleSheet.create because they eg. must be passed to 3rd party libraries as JS objects
const plainStyles = (theme: ThemeColors) =>
    ({
        // These widths are Animated.Values, which StyleSheet.create's types reject. They are only passed
        // to Animated components, which ignore what StyleSheet.create prepares, so plain objects behave the same.
        wideRHPExtendedCardInterpolatorStyles: {
            ...getRHPExtendedCardFrame(theme),
            width: animatedWideRHPWidth,
        } satisfies Animated.WithAnimatedValue<ViewStyle>,
        wideRHPMoneyRequestReceiptViewContainer: {
            backgroundColor: theme.appBG,
            width: animatedReceiptPaneRHPWidth,
            height: '100%',
            borderRightWidth: 1,
            borderColor: theme.border,
        } satisfies Animated.WithAnimatedValue<ViewStyle>,
        wideRHPDropZoneContainer: {
            width: animatedReceiptPaneRHPWidth,
            height: '100%',
        } satisfies Animated.WithAnimatedValue<ViewStyle>,

        webViewStyles: webViewStyles(theme),
        textInputDesktop: addOutlineWidth(theme, {}, 0),
        noOutline: addOutlineWidth(theme, {}, 0),
        picker: (disabled = false, backgroundColor: string = theme.appBG) =>
            ({
                iconContainer: {
                    top: Math.round(variables.inputHeight * 0.5) - 11,
                    right: 0,
                    ...pointerEventsNone,
                },

                inputWeb: {
                    appearance: 'none',
                    ...(disabled ? cursor.cursorDisabled : cursor.cursorPointer),
                    ...picker(theme),
                    backgroundColor,
                },

                inputIOS: {
                    ...picker(theme),
                },
                done: {
                    color: theme.text,
                },
                doneDepressed: {
                    // Extracted from react-native-picker-select, src/styles.js
                    fontSize: 17,
                },
                modalViewMiddle: {
                    backgroundColor: theme.border,
                    borderTopWidth: 0,
                },
                modalViewBottom: {
                    backgroundColor: theme.highlightBG,
                },

                inputAndroid: {
                    ...picker(theme),
                },
            }) satisfies CustomPickerStyle,

        pickerSmall: (disabled = false, backgroundColor: string = theme.highlightBG) =>
            ({
                inputIOS: {
                    ...FontUtils.fontFamily.platform.EXP_NEUE,
                    fontSize: variables.fontSizeSmall,
                    paddingLeft: 0,
                    paddingRight: 17,
                    paddingTop: 6,
                    paddingBottom: 6,
                    borderWidth: 0,
                    color: theme.text,
                    height: 26,
                    opacity: 1,
                    backgroundColor: 'transparent',
                },
                done: {
                    color: theme.text,
                },
                doneDepressed: {
                    // Extracted from react-native-picker-select, src/styles.js
                    fontSize: 17,
                },
                modalViewMiddle: {
                    position: 'relative',
                    backgroundColor: theme.border,
                    borderTopWidth: 0,
                },
                modalViewBottom: {
                    backgroundColor: theme.highlightBG,
                },
                inputWeb: {
                    ...FontUtils.fontFamily.platform.EXP_NEUE,
                    fontSize: variables.fontSizeSmall,
                    paddingLeft: 0,
                    paddingRight: 17,
                    paddingTop: 6,
                    paddingBottom: 6,
                    borderWidth: 0,
                    color: theme.text,
                    appearance: 'none',
                    height: 26,
                    opacity: 1,
                    backgroundColor,
                    ...(disabled ? cursor.cursorDisabled : cursor.cursorPointer),
                },
                inputAndroid: {
                    ...FontUtils.fontFamily.platform.EXP_NEUE,
                    fontSize: variables.fontSizeSmall,
                    paddingLeft: 0,
                    paddingRight: 17,
                    paddingTop: 6,
                    paddingBottom: 6,
                    borderWidth: 0,
                    color: theme.text,
                    height: 26,
                    opacity: 1,
                    backgroundColor: 'transparent',
                },
                iconContainer: {
                    top: 7,
                    ...pointerEventsNone,
                },
                icon: {
                    width: variables.iconSizeExtraSmall,
                    height: variables.iconSizeExtraSmall,
                },
                chevronContainer: {
                    pointerEvents: 'none',
                    opacity: 0,
                },
            }) satisfies CustomPickerStyle,
        mapDirection: {
            lineColor: colors.green400,
            lineWidth: 6,
            lineCap: 'round',
        } satisfies MapDirectionStyle,

        mapDirectionBorder: {
            lineColor: colors.green600,
            lineWidth: 8,
            lineCap: 'round',
        } satisfies MapDirectionStyle,

        alternativeMapDirection: {
            lineColor: colors.green200,
            lineWidth: 6,
            lineCap: 'round',
        },

        mapDirectionLayer: {
            layout: {'line-join': 'round', 'line-cap': 'round'},
            paint: {'line-color': colors.green400, 'line-width': 6},
        },

        alternativeMapDirectionLayer: {
            layout: {'line-join': 'round', 'line-cap': 'round'},
            paint: {'line-color': colors.green200, 'line-width': 6},
        },

        mapDirectionLayerBorder: {
            layout: {'line-join': 'round', 'line-cap': 'round'},
            paint: {'line-color': colors.green600, 'line-width': 8},
        },
        searchTopBarZIndexStyle: {
            zIndex: variables.searchTopBarZIndex,
        },

        searchFooterZIndexStyle: {
            zIndex: variables.searchFooterZIndex,
        },

        getWidgetContainerTitleStyle: (color: string) =>
            ({
                ...textVariants.textStrong,
                color,
            }) satisfies TextStyle,

        getWidgetContainerBottomPaddingStyle: (shouldUseNarrowLayout: boolean): ViewStyle => (shouldUseNarrowLayout ? spacing.pb2 : spacing.pb5),

        getWidgetHeaderButtonOverflowStyle,

        // Negative right margin matches the vertical ones so the icon's spacing to the card edge equals its top spacing
        getWidgetHeaderMenuButtonStyle: (buttonSize: number) =>
            ({
                width: buttonSize,
                height: buttonSize,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: variables.buttonBorderRadius,
                ...getWidgetHeaderButtonOverflowStyle(buttonSize),
                marginRight: (variables.widgetHeaderTitleLineHeight - buttonSize) / 2,
            }) satisfies ViewStyle,

        getWidgetContainerHeaderStyle: (cardPadding: number) =>
            ({
                flexDirection: 'row',
                alignItems: 'center',
                marginBottom: 20,
                marginHorizontal: cardPadding,
                marginTop: cardPadding,
            }) satisfies ViewStyle,

        // Grows to fill the "+" column so the button sits at the bottom on multi-line input. On a single
        // line it wraps away inside composerButtonStack (overflow hidden) and the button centers instead.
        conciergePromptBoxButtonSpacer: {
            flexGrow: 1,
            flexShrink: 0,
            minHeight: COMPOSER_SIZE_BUTTON_SIZE,
        },

        // Overlays the exceeded-length message just below the compose box so showing it never grows the box's
        // footprint and pushes the content underneath down.
        conciergePromptBoxExceededLength: {
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
        },

        // Hidden probe that measures whether the long placeholder wraps. The paddingRight renders it a few px
        // narrower than the composer so it wraps first, avoiding a flash at borderline widths.
        conciergePromptBoxPlaceholderProbe: {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            opacity: 0,
            paddingRight: 24,
        },

        conciergePromptBoxPlaceholderSkeleton: {
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: variables.composerTextInputPaddingLeft,
            justifyContent: 'center',
        },

        widgetItemIconContainer: {
            alignItems: 'center',
            justifyContent: 'center',
            width: variables.componentSizeNormal,
            height: variables.componentSizeNormal,
        },

        homePageMainLayout: (shouldUseNarrowLayout: boolean) =>
            ({
                flexDirection: shouldUseNarrowLayout ? 'column' : 'row',
                gap: shouldUseNarrowLayout ? layoutSpacing.cardGap.narrow : layoutSpacing.cardGap.wide,
                width: '100%',
                maxWidth: variables.centeredContentMaxWidth,
                alignSelf: 'center',
            }) satisfies ViewStyle,

        centeredContentWidthLimiter: {
            width: '100%',
            maxWidth: variables.centeredContentMaxWidth,
            alignSelf: 'center',
        },

        homePageLeftColumn: {flex: 7, flexBasis: '58.333%', maxWidth: variables.homePageLeftColumnMaxWidth, flexDirection: 'column', gap: 20} satisfies ViewStyle,

        homePageRightColumn: {flex: 5, flexBasis: '41.667%', flexDirection: 'column', gap: 20} satisfies ViewStyle,

        insightsDashboardLayout: (shouldUseNarrowLayout: boolean) =>
            ({
                width: '100%',
                maxWidth: variables.centeredContentMaxWidth,
                alignSelf: 'center',
                gap: shouldUseNarrowLayout ? layoutSpacing.cardGap.narrow : layoutSpacing.cardGap.wide,
            }) satisfies ViewStyle,

        insightsDashboardScrollView: {
            ...scrollbarGutterStable,
        },

        insightsPageControlsContainer: {
            ...scrollbarGutterStable,
            overflow: 'hidden',
        },

        insightsChartGrid: (shouldUseNarrowLayout: boolean) =>
            ({
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: shouldUseNarrowLayout ? layoutSpacing.cardGap.narrow : layoutSpacing.cardGap.wide,
            }) satisfies ViewStyle,

        insightsChartColumn: (shouldUseNarrowLayout: boolean) =>
            ({
                gap: shouldUseNarrowLayout ? layoutSpacing.cardGap.narrow : layoutSpacing.cardGap.wide,
            }) satisfies ViewStyle,

        insightsAICard: {
            width: variables.insightsAICardWidth,
        } satisfies ViewStyle,

        insightsDataTableSkeletonTopOffset: (topOffset: number) =>
            ({
                marginTop: topOffset,
            }) satisfies ViewStyle,

        insightsRankingTableShareColumn: {
            flex: 1.5,
            minWidth: 0,
            alignSelf: 'stretch',
            paddingRight: variables.insightsRankingTableShareLabelSpace,
        } satisfies ViewStyle,

        insightsRankingTableNumberColumn: {
            width: variables.w130,
        } satisfies ViewStyle,

        insightsRankingTableChangeColumn: {
            width: variables.w96,
            alignItems: 'flex-start',
        } satisfies ViewStyle,

        insightsDetailsError: {
            flex: 0,
            minHeight: variables.insightsDetailsErrorMinHeight,
            paddingBottom: 0,
        } satisfies ViewStyle,

        insightsRankingTableBar: (widthPercent: number) =>
            ({
                width: `${widthPercent}%`,
                minWidth: variables.insightsRankingTableBarMinWidth,
                height: variables.insightsRankingTableBarHeight,
                borderRadius: variables.insightsRankingTableBarHeight / 2,
                backgroundColor: colors.green400,
                flexShrink: 0,
            }) satisfies ViewStyle,

        insightsRankingTableBarTrack: {
            flexDirection: 'row',
            height: variables.insightsRankingTableBarHeight,
            borderRadius: variables.insightsRankingTableBarHeight / 2,
            backgroundColor: theme.border,
        } satisfies ViewStyle,

        insightsRankingTableAverageLineAnchor: (leftPercent: number, overhangTop = 0, overhangBottom?: number) =>
            ({
                position: 'absolute',
                top: -overhangTop,
                bottom: -(overhangBottom ?? overhangTop),
                left: `${leftPercent}%`,
                width: 0,
                alignItems: 'center',
            }) satisfies ViewStyle,

        insightsRankingTableAverageDashedLine: (width: number) =>
            ({
                width,
            }) satisfies ViewStyle,

        insightsRankingTableAverageLegendMark: {
            height: variables.insightsRankingTableBarHeight + variables.insightsRankingTableAverageMarkerOverhang * 2,
        } satisfies ViewStyle,

        insightsRankingTableAveragePill: {
            backgroundColor: theme.heading,
            borderRadius: variables.componentBorderRadiusSmall,
            paddingHorizontal: VictoryTheme.averageLine.pillPaddingHorizontal,
            paddingVertical: VictoryTheme.averageLine.pillPaddingVertical,
        } satisfies ViewStyle,

        insightsEmptyStateIllustration: {
            width: variables.insightsEmptyStateIllustrationSize,
            height: variables.insightsEmptyStateIllustrationSize,
        } satisfies ImageStyle,
    }) satisfies Styles;

const styles = (theme: ThemeColors) =>
    ({
        ...staticStyles(theme),
        ...dynamicStyles(theme),
        ...plainStyles(theme),
    }) satisfies Styles;

type ThemeStyles = ReturnType<typeof styles>;

export default styles;
export type {ThemeStyles, StatusBarStyle, ColorScheme, AnchorPosition, AnchorDimensions, OverlayStylesParams, OverlayPositionValue, OverlayEdgeBand};
