import type ImageSVGProps from '@components/ImageSVG/types';

import {LETTER_AVATAR_COLOR_OPTIONS} from '@libs/Avatars/letterAvatarPalette';
import {isMobile, isMobileChrome} from '@libs/Browser';
import getPlatform from '@libs/getPlatform';
import {hashText} from '@libs/UserUtils';
import {toViewStyle} from '@libs/WebOnlyStyleUtils';

import colors from '@styles/theme/colors';
import type {ThemeColors} from '@styles/theme/types';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {Transaction} from '@src/types/onyx';
import type {Dimensions} from '@src/types/utils/Layout';
import type Nullable from '@src/types/utils/Nullable';

// eslint-disable-next-line no-restricted-imports
import type {Animated, ColorValue, ImageStyle, PressableStateCallbackType, StyleProp, TextStyle, ViewStyle} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';
import type {EdgeInsets} from 'react-native-safe-area-context';
import type {ValueOf} from 'type-fest';

import {PixelRatio, Dimensions as RNDimensions, StyleSheet} from 'react-native';

import type {ThemeStyles} from '..';
import type {
    AllStyles,
    AvatarShape,
    AvatarSizeName,
    AvatarStyle,
    ButtonSizeValue,
    ButtonStateName,
    ButtonVariantStyles,
    EReceiptColorName,
    EreceiptColorStyle,
    GetIconFillColorParams,
    ParsableStyle,
    SVGAvatarColorStyle,
    TextColorStyle,
} from './types';

import shouldPreventScrollOnAutoCompleteSuggestion from './autoCompleteSuggestion';
import getAutoGrowHeightInputContainerStyles from './autoGrowHeightInputContainerStyles';
import getCardStyles from './cardStyles';
import containerComposeStyles from './containerComposeStyles';
import flex from './flex';
import createModalStyleUtils from './generators/ModalStyleUtils';
import createReportActionContextMenuStyleUtils from './generators/ReportActionContextMenuStyleUtils';
import createTooltipStyleUtils from './generators/TooltipStyleUtils';
import getContextMenuItemStyles from './getContextMenuItemStyles';
import getFloatingTabBarHeight from './getFloatingTabBarHeight';
import getHiddenChatContentStyle from './getHiddenChatContentStyle';
import getHighResolutionInfoWrapperStyle from './getHighResolutionInfoWrapperStyle';
import getMoneyRequestReportPreviewStyle from './getMoneyRequestReportPreviewStyle';
import getNavigationBarType from './getNavigationBarType/index';
import getNavigationModalCardStyle from './getNavigationModalCardStyles';
import getSafeAreaInsets from './getSafeAreaInsets';
import getSearchNarrowHeaderHeight from './getSearchNarrowHeaderHeight';
import getSuccessReportCardLostIllustrationStyle from './getSuccessReportCardLostIllustrationStyle';
import {compactContentContainerStyles} from './optionRowStyles';
import positioning from './positioning';
import searchHeaderDefaultOffset from './searchHeaderDefaultOffset';
import getSearchPageNarrowHeaderStyles from './searchPageNarrowHeaderStyles';
import splitPercentageInputStyles from './splitPercentageInputStyles';

/** Where a Search table column places its content. */
type SearchColumnAlignment = ValueOf<typeof CONST.SEARCH.TABLE_COLUMN_ALIGNMENT>;

type ReportTableColumnLayout = {
    width: ViewStyle;
    alignment: SearchColumnAlignment;
};

type GetReportTableColumnStylesParams = {
    isDateColumnWide?: boolean;
    isDateColumnCreated?: boolean;
    isAmountColumnWide?: boolean;
    isTaxAmountColumnWide?: boolean;
    isSubmittedColumnWide?: boolean;
    isApprovedColumnWide?: boolean;
    isPostedColumnWide?: boolean;
    isExportedColumnWide?: boolean;
    isPaidColumnWide?: boolean;
    shouldRemoveTotalColumnFlex?: boolean;
    isWithdrawnColumnWide?: boolean;
    isActionColumnWide?: boolean;
};

const workspaceColorOptions: SVGAvatarColorStyle[] = LETTER_AVATAR_COLOR_OPTIONS.map(({backgroundColor, fillColor}) => ({
    backgroundColor,
    fill: fillColor,
}));

const DEFAULT_WORKSPACE_COLOR = {
    backgroundColor: colors.blue400,
    fill: colors.blue700,
};

const eReceiptColorStyles: Partial<Record<EReceiptColorName, EreceiptColorStyle>> = {
    [CONST.ERECEIPT_COLORS.YELLOW]: {
        backgroundColor: colors.yellow800,
        color: colors.yellow400,
        titleColor: colors.yellow500,
    },
    [CONST.ERECEIPT_COLORS.ICE]: {
        backgroundColor: colors.ice800,
        color: colors.ice400,
        titleColor: colors.ice500,
    },
    [CONST.ERECEIPT_COLORS.BLUE]: {
        backgroundColor: colors.blue800,
        color: colors.blue400,
        titleColor: colors.blue500,
    },
    [CONST.ERECEIPT_COLORS.GREEN]: {
        backgroundColor: colors.green800,
        color: colors.green400,
        titleColor: colors.green500,
    },
    [CONST.ERECEIPT_COLORS.TANGERINE]: {
        backgroundColor: colors.tangerine800,
        color: colors.tangerine400,
        titleColor: colors.tangerine500,
    },
    [CONST.ERECEIPT_COLORS.PINK]: {
        backgroundColor: colors.pink800,
        color: colors.pink400,
        titleColor: colors.pink500,
    },
};

const eReceiptColors: EReceiptColorName[] = [
    CONST.ERECEIPT_COLORS.YELLOW,
    CONST.ERECEIPT_COLORS.ICE,
    CONST.ERECEIPT_COLORS.BLUE,
    CONST.ERECEIPT_COLORS.GREEN,
    CONST.ERECEIPT_COLORS.TANGERINE,
    CONST.ERECEIPT_COLORS.PINK,
];

const avatarBorderSizes = {
    [CONST.AVATAR_SIZE.XXXX_SMALL]: variables.componentBorderRadiusSmall,
    [CONST.AVATAR_SIZE.XXX_SMALL]: variables.componentBorderRadiusSmall,
    [CONST.AVATAR_SIZE.XX_SMALL]: variables.componentBorderRadiusMedium,
    [CONST.AVATAR_SIZE.X_SMALL]: variables.componentBorderRadiusMedium,
    [CONST.AVATAR_SIZE.SMALL]: variables.componentBorderRadiusMedium,
    [CONST.AVATAR_SIZE.MID_SMALL]: variables.componentBorderRadiusMedium,
    [CONST.AVATAR_SIZE.DEFAULT]: variables.componentBorderRadiusNormal,
    [CONST.AVATAR_SIZE.LARGE]: variables.componentBorderRadiusLarge,
    [CONST.AVATAR_SIZE.X_LARGE]: variables.componentBorderRadiusLarge,
    [CONST.AVATAR_SIZE.XX_LARGE]: variables.componentBorderRadiusLarge,
    [CONST.AVATAR_SIZE.XXX_LARGE]: variables.componentBorderRadiusLarge,
    [CONST.AVATAR_SIZE.XXXX_LARGE]: variables.componentBorderRadiusLarge,
} as const satisfies Record<AvatarSizeName, number>;

const avatarSizes = {
    [CONST.AVATAR_SIZE.XXXX_SMALL]: variables.avatarSizeXxxxSmall,
    [CONST.AVATAR_SIZE.XXX_SMALL]: variables.avatarSizeXxxSmall,
    [CONST.AVATAR_SIZE.XX_SMALL]: variables.avatarSizeXxSmall,
    [CONST.AVATAR_SIZE.X_SMALL]: variables.avatarSizeXSmall,
    [CONST.AVATAR_SIZE.SMALL]: variables.avatarSizeSmall,
    [CONST.AVATAR_SIZE.MID_SMALL]: variables.avatarSizeMidSmall,
    [CONST.AVATAR_SIZE.DEFAULT]: variables.avatarSizeMedium,
    [CONST.AVATAR_SIZE.LARGE]: variables.avatarSizeLarge,
    [CONST.AVATAR_SIZE.X_LARGE]: variables.avatarSizeXLarge,
    [CONST.AVATAR_SIZE.XX_LARGE]: variables.avatarSizeXxLarge,
    [CONST.AVATAR_SIZE.XXX_LARGE]: variables.avatarSizeXxxLarge,
    [CONST.AVATAR_SIZE.XXXX_LARGE]: variables.avatarSizeXxxxLarge,
} as const satisfies Record<AvatarSizeName, number>;

type AvatarSizeValue = ValueOf<typeof avatarSizes>;

const avatarFontSizes = {
    [CONST.AVATAR_SIZE.XXXX_SMALL]: variables.fontSizeExtraSmall,
    [CONST.AVATAR_SIZE.XXX_SMALL]: variables.fontSizeExtraSmall,
    [CONST.AVATAR_SIZE.XX_SMALL]: variables.fontSizeExtraSmall,
    [CONST.AVATAR_SIZE.X_SMALL]: variables.fontSizeExtraSmall,
    [CONST.AVATAR_SIZE.SMALL]: variables.fontSizeSmall,
    [CONST.AVATAR_SIZE.MID_SMALL]: variables.fontSizeSmall,
    [CONST.AVATAR_SIZE.DEFAULT]: variables.fontSizeNormal,
    [CONST.AVATAR_SIZE.LARGE]: variables.fontSizeMedium,
    [CONST.AVATAR_SIZE.X_LARGE]: variables.fontSizeMedium,
    [CONST.AVATAR_SIZE.XX_LARGE]: variables.fontSizeXLarge,
    [CONST.AVATAR_SIZE.XXX_LARGE]: variables.fontSizeXLarge,
    [CONST.AVATAR_SIZE.XXXX_LARGE]: variables.fontSizeXLarge,
} satisfies Record<AvatarSizeName, number>;

const avatarBorderWidths = {
    [CONST.AVATAR_SIZE.XXXX_SMALL]: variables.avatarBorderWidthSmall,
    [CONST.AVATAR_SIZE.XXX_SMALL]: variables.avatarBorderWidthSmall,
    [CONST.AVATAR_SIZE.XX_SMALL]: variables.avatarBorderWidthSmall,
    [CONST.AVATAR_SIZE.X_SMALL]: variables.avatarBorderWidthSmall,
    [CONST.AVATAR_SIZE.SMALL]: variables.avatarBorderWidthSmall,
    [CONST.AVATAR_SIZE.MID_SMALL]: variables.avatarBorderWidthSmall,
    [CONST.AVATAR_SIZE.DEFAULT]: variables.avatarBorderWidthDefault,
    [CONST.AVATAR_SIZE.LARGE]: variables.avatarBorderWidthDefault,
    [CONST.AVATAR_SIZE.X_LARGE]: variables.avatarBorderWidthDefault,
    [CONST.AVATAR_SIZE.XX_LARGE]: variables.avatarBorderWidthDefault,
    [CONST.AVATAR_SIZE.XXX_LARGE]: variables.avatarBorderWidthLarge,
    [CONST.AVATAR_SIZE.XXXX_LARGE]: variables.avatarBorderWidthLarge,
} satisfies Record<AvatarSizeName, number>;

const selectedAvatarRingBorderWidth = 2;
const selectedAvatarRingPadding = 1;
const selectedAvatarRingOffset = selectedAvatarRingBorderWidth + selectedAvatarRingPadding;

/**
 * Converts a color in hexadecimal notation into RGB notation.
 *
 * @param hexadecimal A color in hexadecimal notation.
 * @returns `undefined` if the input color is not in hexadecimal notation. Otherwise, the RGB components of the input color.
 */
function hexadecimalToRGBArray(hexadecimal: string): number[] | undefined {
    const components = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hexadecimal);

    if (components === null) {
        return undefined;
    }

    return components.slice(1).map((component) => parseInt(component, 16));
}

/**
 * Converts a color in RGBA notation to an equivalent color in RGB notation.
 *
 * @param foregroundRGB The three components of the foreground color in RGB notation.
 * @param backgroundRGB The three components of the background color in RGB notation.
 * @param opacity The desired opacity of the foreground color.
 * @returns The RGB components of the RGBA color converted to RGB.
 */
function convertRGBAToRGB(foregroundRGB: number[], backgroundRGB: number[], opacity: number): number[] {
    const [foregroundRed, foregroundGreen, foregroundBlue] = foregroundRGB;
    const [backgroundRed, backgroundGreen, backgroundBlue] = backgroundRGB;

    return [(1 - opacity) * backgroundRed + opacity * foregroundRed, (1 - opacity) * backgroundGreen + opacity * foregroundGreen, (1 - opacity) * backgroundBlue + opacity * foregroundBlue];
}

/**
 * Converts three unit values to the three components of a color in RGB notation.
 *
 * @param red A unit value representing the first component of a color in RGB notation.
 * @param green A unit value representing the second component of a color in RGB notation.
 * @param blue A unit value representing the third component of a color in RGB notation.
 * @returns An array with the three components of a color in RGB notation.
 */
function convertUnitValuesToRGB(red: number, green: number, blue: number): number[] {
    return [Math.floor(red * 255), Math.floor(green * 255), Math.floor(blue * 255)];
}

/**
 * Converts the three components of a color in RGB notation to three unit values.
 *
 * @param red The first component of a color in RGB notation.
 * @param green The second component of a color in RGB notation.
 * @param blue The third component of a color in RGB notation.
 * @returns An array with three unit values representing the components of a color in RGB notation.
 */
function convertRGBToUnitValues(red: number, green: number, blue: number): number[] {
    return [red / 255, green / 255, blue / 255];
}

/**
 * Matches an RGBA or RGB color value and extracts the color components.
 *
 * @param color - The RGBA or RGB color value to match and extract components from.
 * @returns An array containing the extracted color components [red, green, blue, alpha].
 *
 * Returns null if the input string does not match the pattern.
 */
function extractValuesFromRGB(color: string): number[] | null {
    const rgbaPattern = /rgba?\((?<r>[.\d]+)[, ]+(?<g>[.\d]+)[, ]+(?<b>[.\d]+)(?:\s?[,/]\s?(?<a>[.\d]+%?))?\)$/i;
    const matchRGBA = color.match(rgbaPattern);
    if (matchRGBA) {
        const [, red, green, blue, alpha] = matchRGBA;
        return [parseInt(red, 10), parseInt(green, 10), parseInt(blue, 10), alpha ? parseFloat(alpha) : 1];
    }

    return null;
}

/**
 * Return the style size from an avatar size constant
 */
function getAvatarSize(size: AvatarSizeName): AvatarSizeValue {
    return avatarSizes[size];
}

/**
 * Return the avatar footprint including border width on both sides
 */
function getAvatarSizeWithBorder(size: AvatarSizeName): number {
    const avatarSize = getAvatarSize(size);
    const borderWidth = avatarBorderWidths[size];
    return avatarSize + 2 * borderWidth;
}

/**
 * Return the width style from an avatar size constant
 */
function getAvatarWidthStyle(size: AvatarSizeName): ViewStyle {
    const avatarSize = getAvatarSize(size);
    return {
        width: avatarSize,
    };
}

/**
 * Get Font size of '+1' text on avatar overlay
 */
function getAvatarExtraFontSizeStyle(size: AvatarSizeName): TextStyle {
    return {
        fontSize: avatarFontSizes[size],
    };
}

/**
 * Get border size of Avatar based on avatar size
 */
function getAvatarBorderWidth(size: AvatarSizeName): ViewStyle {
    return {
        borderWidth: avatarBorderWidths[size],
    };
}

/**
 * Map an icon type to the avatar shape it renders with
 */
function getShapeFromIconType(type?: string): AvatarShape {
    return type === CONST.ICON_TYPE_WORKSPACE ? CONST.AVATAR_SHAPE.ROUNDED_SQUARE : CONST.AVATAR_SHAPE.CIRCLE;
}

/**
 * Return the border radius for an avatar of the given shape
 */
function getAvatarBorderRadius(size: AvatarSizeName, shape: AvatarShape): ViewStyle {
    if (shape === CONST.AVATAR_SHAPE.ROUNDED_SQUARE) {
        return {borderRadius: avatarBorderSizes[size]};
    }

    // Default to rounded border
    return {borderRadius: variables.buttonBorderRadius};
}

/**
 * Return the border style for an avatar of the given shape
 */
function getAvatarBorderStyle(size: AvatarSizeName, shape: AvatarShape): ViewStyle {
    return {
        overflow: 'hidden',
        ...getAvatarBorderRadius(size, shape),
    };
}

/**
 * Returns the avatar subscript icon container styles
 */
function getAvatarSubscriptIconContainerStyle(iconWidth = 16, iconHeight = 16): ViewStyle {
    const borderWidth = variables.avatarBorderWidthSmall;

    // The width of the container is the width of the icon + 2x border width (left and right)
    const containerWidth = iconWidth + 2 * borderWidth;
    // The height of the container is the height of the icon + 2x border width (top and bottom)
    const containerHeight = iconHeight + 2 * borderWidth;

    return {
        overflow: 'hidden',
        position: 'absolute',
        bottom: -4,
        right: -4,
        borderWidth,
        borderRadius: 2 + borderWidth,
        width: containerWidth,
        height: containerHeight,
    };
}

/**
 * Helper method to return workspace avatar color styles
 */
function getDefaultWorkspaceAvatarColor(text: string): SVGAvatarColorStyle {
    const colorHash = hashText(text.trim(), workspaceColorOptions.length);
    return workspaceColorOptions.at(colorHash) ?? DEFAULT_WORKSPACE_COLOR;
}

/**
 * Helper method to return formatted backgroundColor and fill styles
 */
function getBackgroundColorAndFill(backgroundColor: string, fill: string): SVGAvatarColorStyle {
    return {backgroundColor, fill};
}

/**
 * Helper method to return eReceipt color code
 */
function getEReceiptColorCode(transaction: OnyxEntry<Transaction>): EReceiptColorName {
    const transactionID = transaction?.parentTransactionID || transaction?.transactionID;
    if (!transactionID) {
        return CONST.ERECEIPT_COLORS.YELLOW;
    }

    const colorHash = hashText(transactionID.trim(), eReceiptColors.length);

    return eReceiptColors.at(colorHash) ?? CONST.ERECEIPT_COLORS.YELLOW;
}

/**
 * Helper method to return eReceipt color code for Receipt Thumbnails
 */
function getFileExtensionColorCode(fileExtension?: string): EReceiptColorName {
    switch (fileExtension) {
        case CONST.IOU.FILE_TYPES.DOC:
            return CONST.ERECEIPT_COLORS.PINK;
        case CONST.IOU.FILE_TYPES.HTML:
            return CONST.ERECEIPT_COLORS.TANGERINE;
        default:
            return CONST.ERECEIPT_COLORS.GREEN;
    }
}

/**
 * Helper method to return eReceipt color styles
 */
function getEReceiptColorStyles(colorCode: EReceiptColorName): EreceiptColorStyle | undefined {
    return eReceiptColorStyles[colorCode];
}

type SafeAreaPadding = {
    paddingTop: number;
    paddingBottom: number;
    paddingLeft: number;
    paddingRight: number;
};

type PlatformSafeAreaPaddingOptions = {
    /** The share of the bottom and side insets to keep, from 0 to 1. Defaults to the platform's share. */
    insetsPercentage?: number;

    /** Whether the side inset is a foldable iPhone's vertical bar, read with useHasVerticalBar. The whole side inset is kept then. */
    hasVerticalBar?: boolean;
};

/**
 * Takes safe area insets and returns platform specific padding to use for a View
 */
function getPlatformSafeAreaPadding(insets?: EdgeInsets, {insetsPercentage: insetsPercentageOption, hasVerticalBar = false}: PlatformSafeAreaPaddingOptions = {}): SafeAreaPadding {
    const platform = getPlatform();

    let insetsPercentage = insetsPercentageOption;
    if (insetsPercentage == null) {
        switch (platform) {
            case CONST.PLATFORM.IOS:
                insetsPercentage = variables.iosSafeAreaInsetsPercentage;
                break;
            case CONST.PLATFORM.ANDROID:
                insetsPercentage = variables.androidSafeAreaInsetsPercentage;
                break;
            default:
                insetsPercentage = 1;
        }
    }

    // The trimmed side insets suit an iPhone's notch, which leaves room beside it. On a foldable iPhone the side inset is the
    // vertical bar, which the status bar and bar items fill, so anything less than the whole inset puts content under them.
    const sideInsetsPercentage = hasVerticalBar ? 1 : insetsPercentage;

    return {
        paddingTop: insets?.top ?? 0,
        paddingBottom: (insets?.bottom ?? 0) * insetsPercentage,
        paddingLeft: (insets?.left ?? 0) * sideInsetsPercentage,
        paddingRight: (insets?.right ?? 0) * sideInsetsPercentage,
    };
}

/**
 * Takes safe area insets and returns margin to use for a View
 */
function getSafeAreaMargins(insets?: EdgeInsets): ViewStyle {
    return {
        marginBottom: (insets?.bottom ?? 0) * variables.iosSafeAreaInsetsPercentage,
    };
}

type GetZoomSizingStyleParams = {
    isZoomed: boolean;
    imageSize: Dimensions;
    containerSize: Dimensions;
    zoomScale: number;
    isLoading: boolean;
};

function getZoomSizingStyle({imageSize, containerSize, zoomScale, isZoomed, isLoading}: GetZoomSizingStyleParams): ViewStyle | undefined {
    // Hide image until finished loading to prevent showing preview with wrong dimensions
    if (isLoading || imageSize.width === 0 || imageSize.height === 0) {
        return undefined;
    }
    const top = `${Math.max((containerSize.height - imageSize.height) / 2, 0)}px`;
    const left = `${Math.max((containerSize.width - imageSize.width) / 2, 0)}px`;

    // Return different size and offset style based on zoomScale and isZoom.
    if (isZoomed) {
        // When both width and height are smaller than container(modal) size, set the height by multiplying zoomScale if it is zoomed in.
        if (zoomScale >= 1) {
            return toViewStyle({
                height: `${imageSize.height * zoomScale}px`,
                width: `${imageSize.width * zoomScale}px`,
            });
        }

        // If image height and width are bigger than container size, display image with original size because original size is bigger and position absolute.
        return toViewStyle({
            height: `${imageSize.height}px`,
            width: `${imageSize.width}px`,
            top,
            left,
        });
    }

    // If image is not zoomed in and image size is smaller than container size, display with original size based on offset and position absolute.
    if (zoomScale > 1) {
        return toViewStyle({
            height: `${imageSize.height}px`,
            width: `${imageSize.width}px`,
            top,
            left,
        });
    }

    // If image is bigger than container size, display full image in the screen with scaled size (fit by container size) and position absolute.
    // top, left offset should be different when displaying long or wide image.
    const scaledTop = `${Math.max((containerSize.height - imageSize.height * zoomScale) / 2, 0)}px`;
    const scaledLeft = `${Math.max((containerSize.width - imageSize.width * zoomScale) / 2, 0)}px`;
    return toViewStyle({
        height: `${imageSize.height * zoomScale}px`,
        width: `${imageSize.width * zoomScale}px`,
        top: scaledTop,
        left: scaledLeft,
    });
}

/**
 * Returns a style with width set to the specified number, or on web to a CSS expression like `calc()`
 */
function getWidthStyle(width: number | string): ViewStyle & ImageStyle {
    return {
        width,
    };
}

/**
 * Returns a style with border radius set to the specified number
 */
function getBorderRadiusStyle(borderRadius: number): ViewStyle & ImageStyle {
    return {
        borderRadius,
    };
}

/**
 * Returns a style with backgroundColor and borderColor set to the same color
 */
function getBackgroundAndBorderStyle(backgroundColor: ColorValue | undefined): ViewStyle {
    return {
        backgroundColor,
        borderColor: backgroundColor,
    };
}

/**
 * Returns a style with the specified backgroundColor
 */
function getBackgroundColorStyle(backgroundColor: ColorValue): ViewStyle {
    return {
        backgroundColor,
    };
}

/**
 * Sizes the camera viewfinder.
 *
 * When `shouldFillPortraitViewport` is true (the default), a portrait viewfinder with a known aspect ratio overflows the
 * container so the preview fills the screen and is cropped. Pass false to keep the preview fully visible instead.
 *
 * When `shouldFitInside` is true, the viewfinder keeps the aspect ratio and fits inside the container along its longer
 * side. This is for a photo shaped across the window, as on a display mounted a quarter turn from the camera.
 */
function getCameraViewfinderStyle(aspectRatio: number | undefined, isInLandscapeMode: boolean, shouldFillPortraitViewport = true, shouldFitInside = false): ViewStyle {
    if (shouldFitInside && aspectRatio) {
        return aspectRatio > 1 ? {aspectRatio, width: '100%', maxHeight: '100%'} : {aspectRatio, height: '100%', maxWidth: '100%'};
    }
    if (isInLandscapeMode && aspectRatio) {
        return {aspectRatio, height: '100%', maxWidth: '100%'};
    }
    if (aspectRatio && shouldFillPortraitViewport) {
        return {aspectRatio, minWidth: '100%', minHeight: '100%'};
    }
    return {flex: 1, alignSelf: 'stretch'};
}

/**
 * Returns a style for text color
 */
function getTextColorStyle(color: string) {
    return {
        color,
    };
}

/**
 * Returns a style with the specified borderColor
 */
function getBorderColorStyle(borderColor: ColorValue): ViewStyle {
    return {
        borderColor,
    };
}

/**
 * Returns the width style for the wordmark logo on the sign in page
 */
function getSignInWordmarkWidthStyle(isSmallScreenWidth: boolean, environment: ValueOf<typeof CONST.ENVIRONMENT>): ViewStyle {
    if (environment === CONST.ENVIRONMENT.DEV) {
        return isSmallScreenWidth ? {width: variables.signInLogoWidthPill} : {width: variables.signInLogoWidthLargeScreenPill};
    }
    if (environment === CONST.ENVIRONMENT.STAGING) {
        return isSmallScreenWidth ? {width: variables.signInLogoWidthPill} : {width: variables.signInLogoWidthLargeScreenPill};
    }
    if (environment === CONST.ENVIRONMENT.PRODUCTION) {
        return isSmallScreenWidth ? {width: variables.signInLogoWidth} : {width: variables.signInLogoWidthLargeScreen};
    }
    return isSmallScreenWidth ? {width: variables.signInLogoWidthPill} : {width: variables.signInLogoWidthLargeScreenPill};
}

/**
 * Returns a background color with opacity style
 */
function getBackgroundColorWithOpacityStyle(backgroundColor: string, opacity: number): ViewStyle {
    const result = hexadecimalToRGBArray(backgroundColor);
    if (result !== undefined) {
        return {
            backgroundColor: `rgba(${result.at(0)}, ${result.at(1)}, ${result.at(2)}, ${opacity})`,
        };
    }
    return {};
}

function getPDFViewStyle(width: number, height: number): Pick<ViewStyle, 'height' | 'width' | 'maxWidth' | 'maxHeight'> {
    return {
        width: '100%',
        height: '100%',
        maxWidth: width,
        maxHeight: height,
    };
}

function getWidthAndHeightStyle(width: number, height?: number): Dimensions {
    return {
        width,
        height: height ?? width,
    };
}

function getIconWidthAndHeightStyle(size: ValueOf<typeof CONST.ICON_SIZE> | undefined, width: number, height: number, isButtonIcon: boolean): Pick<ImageSVGProps, 'width' | 'height'> {
    switch (size) {
        case CONST.ICON_SIZE.EXTRA_SMALL:
            return {width: isButtonIcon ? variables.iconSizeXXSmall : variables.iconSizeExtraSmall, height: isButtonIcon ? variables.iconSizeXXSmall : variables.iconSizeExtraSmall};
        case CONST.ICON_SIZE.SMALL:
            return {width: isButtonIcon ? variables.iconSizeExtraSmall : variables.iconSizeSmall, height: isButtonIcon ? variables.iconSizeExtraSmall : variables.iconSizeSmall};
        case CONST.ICON_SIZE.MEDIUM:
            return {width: isButtonIcon ? variables.iconSizeSmall : variables.iconSizeNormal, height: isButtonIcon ? variables.iconSizeSmall : variables.iconSizeNormal};
        case CONST.ICON_SIZE.LARGE:
            return {width: isButtonIcon ? variables.iconSizeNormal : variables.iconSizeLarge, height: isButtonIcon ? variables.iconSizeNormal : variables.iconSizeLarge};
        default: {
            return {width, height};
        }
    }
}

function getButtonSizeStyle(styles: ThemeStyles, size: ButtonSizeValue): ViewStyle | undefined {
    const sizeStyleMap: Record<ButtonSizeValue, ViewStyle> = {
        [CONST.DROPDOWN_BUTTON_SIZE.EXTRA_SMALL]: styles.buttonExtraSmall,
        [CONST.DROPDOWN_BUTTON_SIZE.SMALL]: styles.buttonSmall,
        [CONST.DROPDOWN_BUTTON_SIZE.MEDIUM]: styles.buttonMedium,
        [CONST.DROPDOWN_BUTTON_SIZE.LARGE]: styles.buttonLarge,
    };
    return size ? sizeStyleMap[size] : undefined;
}

function getButtonPaddingStyle(styles: ThemeStyles, size: ButtonSizeValue, hasIcon?: boolean, hasText?: boolean, shouldShowRightIcon?: boolean): ViewStyle | undefined {
    const hasSymmetricIcons = !!hasIcon === !!shouldShowRightIcon;
    if (hasSymmetricIcons) {
        return undefined;
    }

    if (!hasText) {
        return styles.ph0;
    }

    const horizontalPaddingBySize: Record<ButtonSizeValue, ViewStyle> = {
        [CONST.DROPDOWN_BUTTON_SIZE.EXTRA_SMALL]: hasIcon ? styles.pl2 : styles.pr2,
        [CONST.DROPDOWN_BUTTON_SIZE.SMALL]: hasIcon ? styles.pl2 : styles.pr2,
        [CONST.DROPDOWN_BUTTON_SIZE.MEDIUM]: hasIcon ? styles.pl3 : styles.pr3,
        [CONST.DROPDOWN_BUTTON_SIZE.LARGE]: hasIcon ? styles.pl4 : styles.pr4,
    };
    return horizontalPaddingBySize[size];
}

function getButtonStyleWithIcon(styles: ThemeStyles, size: ButtonSizeValue, hasIcon?: boolean, hasText?: boolean, shouldShowRightIcon?: boolean): StyleProp<ViewStyle> {
    const buttonSizeStyle = getButtonSizeStyle(styles, size);
    const buttonPaddingStyle = getButtonPaddingStyle(styles, size, hasIcon, hasText, shouldShowRightIcon);
    return [buttonSizeStyle, buttonPaddingStyle];
}

function getButtonVariantStyles(styles: ThemeStyles): ButtonVariantStyles {
    return {
        normal: {
            success: styles.buttonSuccess,
            danger: styles.buttonDanger,
        },
        disabled: {
            success: [styles.buttonOpacityDisabled],
            danger: [styles.buttonOpacityDisabled],
        },
    };
}

type MarginPaddingValue = ViewStyle['marginTop' | 'marginBottom' | 'paddingTop' | 'paddingBottom'];

/**
 * Combine margin/padding with safe area inset
 *
 * @param modalContainerValue - margin or padding value
 * @param safeAreaValue - safe area inset
 * @param shouldAddSafeAreaValue - indicator whether safe area inset should be applied
 */
function getCombinedSpacing(modalContainerValue: MarginPaddingValue, safeAreaValue: number, shouldAddSafeAreaValue: boolean): MarginPaddingValue {
    // modalContainerValue can only be added to safe area inset if it's a number, otherwise it's returned as is
    if (typeof modalContainerValue === 'number') {
        return modalContainerValue + (shouldAddSafeAreaValue ? safeAreaValue : 0);
    }

    if (!modalContainerValue) {
        return shouldAddSafeAreaValue ? safeAreaValue : 0;
    }

    return modalContainerValue;
}

type ModalPaddingStylesParams = {
    shouldAddBottomSafeAreaMargin: boolean;
    shouldAddTopSafeAreaMargin: boolean;
    shouldAddBottomSafeAreaPadding: boolean;
    shouldAddTopSafeAreaPadding: boolean;
    modalContainerStyle: ViewStyle;
    insets: EdgeInsets;

    /** Whether the modal reaches the sides of the window, from getModalStyles. Defaults to true. */
    shouldAddSideSafeAreaPadding?: boolean;

    /** Whether the side inset is a foldable iPhone's vertical bar, read with useHasVerticalBar. The whole side inset is kept then. */
    hasVerticalBar: boolean;
};

function getModalPaddingStyles({
    shouldAddBottomSafeAreaMargin,
    shouldAddTopSafeAreaMargin,
    shouldAddBottomSafeAreaPadding,
    shouldAddTopSafeAreaPadding,
    modalContainerStyle,
    insets,
    shouldAddSideSafeAreaPadding = true,
    hasVerticalBar,
}: ModalPaddingStylesParams): ViewStyle {
    const {
        paddingTop: safeAreaPaddingTop,
        paddingBottom: safeAreaPaddingBottom,
        paddingLeft: safeAreaPaddingLeft,
        paddingRight: safeAreaPaddingRight,
    } = getPlatformSafeAreaPadding(insets, {hasVerticalBar});

    // use fallback value for safeAreaPaddingBottom to keep padding bottom consistent with padding top.
    // More info: issue #17376
    const safeAreaPaddingBottomWithFallback = insets.bottom === 0 && typeof modalContainerStyle.paddingTop === 'number' ? (modalContainerStyle.paddingTop ?? 0) : safeAreaPaddingBottom;
    return {
        marginTop: getCombinedSpacing(modalContainerStyle.marginTop, safeAreaPaddingTop, shouldAddTopSafeAreaMargin),
        marginBottom: getCombinedSpacing(modalContainerStyle.marginBottom, safeAreaPaddingBottomWithFallback, shouldAddBottomSafeAreaMargin),
        paddingTop: getCombinedSpacing(modalContainerStyle.paddingTop, safeAreaPaddingTop, shouldAddTopSafeAreaPadding),
        paddingBottom: getCombinedSpacing(modalContainerStyle.paddingBottom, safeAreaPaddingBottom, shouldAddBottomSafeAreaPadding),
        paddingLeft: shouldAddSideSafeAreaPadding ? (safeAreaPaddingLeft ?? 0) : 0,
        paddingRight: shouldAddSideSafeAreaPadding ? (safeAreaPaddingRight ?? 0) : 0,
    };
}

/**
 * Returns the font size for the HTML code tag renderer.
 */
function getCodeFontSize(isInsideH1: boolean, isInsideTaskTitle?: boolean) {
    if (isInsideH1 && !isInsideTaskTitle) {
        return 15;
    }
    if (isInsideTaskTitle) {
        return 18;
    }
    return 13;
}

/**
 * Gives the width for Emoji picker Widget
 */
function getEmojiPickerStyle(isSmallScreenWidth: boolean): ViewStyle {
    if (isSmallScreenWidth) {
        return {
            width: CONST.SMALL_EMOJI_PICKER_SIZE.WIDTH,
        };
    }
    return {
        width: CONST.EMOJI_PICKER_SIZE.WIDTH,
        height: CONST.EMOJI_PICKER_SIZE.HEIGHT,
    };
}

/**
 * Sticks a list's header box at minus the height above its column header, so exactly that much scrolls off and leaves
 * the column header flush against the scroller. `zIndex` lifts it above the rows, which paint later in tree order.
 * Only for platforms where `canUseCssPositionSticky()` is true.
 */
function getStickyListHeaderStyle(scrolledOffHeight: number): ViewStyle {
    return toViewStyle({position: 'sticky', top: -scrolledOffHeight, zIndex: 1});
}

function getPaymentMethodMenuWidth(isSmallScreenWidth: boolean): ViewStyle {
    const margin = 20;
    return {
        width: !isSmallScreenWidth ? variables.sideBarWidth - margin * 2 : undefined,
    };
}

/**
 * Parse styleParam and return Styles array
 */
function parseStyleAsArray<T extends AllStyles>(styleParam: T | T[]): T[] {
    return Array.isArray(styleParam) ? styleParam : [styleParam];
}

/**
 * Parse style function and return Styles object
 */
function parseStyleFromFunction(style: ParsableStyle, state: PressableStateCallbackType): StyleProp<ViewStyle> {
    return typeof style === 'function' ? style(state) : style;
}

/**
 * Receives any number of object or array style objects and returns them all as an array
 */
function combineStyles<T extends AllStyles>(...allStyles: Array<T | T[]>): T[] {
    let finalStyles: T[] = [];
    for (const style of allStyles) {
        finalStyles = finalStyles.concat(parseStyleAsArray(style));
    }
    return finalStyles;
}

/**
 * Get variable padding-left as style
 */
function getPaddingLeft(paddingLeft: number): Pick<ViewStyle, 'paddingLeft'> {
    return {
        paddingLeft,
    };
}

/**
 * Get variable padding-right as style
 */
function getPaddingRight(paddingRight: number): ViewStyle {
    return {
        paddingRight,
    };
}

/**
 * Extract horizontal padding and border widths from a flattened style object,
 * respecting RN precedence (specific → horizontal → all).
 */
function getTextInputMeasurementStyles(style: ViewStyle): TextStyle {
    const paddingLeft = style.paddingLeft ?? style.paddingHorizontal ?? style.padding;
    const paddingRight = style.paddingRight ?? style.paddingHorizontal ?? style.padding;
    const borderLeftWidth = style.borderLeftWidth ?? style.borderWidth;
    const borderRightWidth = style.borderRightWidth ?? style.borderWidth;

    return {
        ...(paddingLeft && {paddingLeft}),
        ...(paddingRight && {paddingRight}),
        ...(borderLeftWidth && {borderLeftWidth}),
        ...(borderRightWidth && {borderRightWidth}),
    };
}

/**
 * Get variable padding-bottom as style
 */
function getPaddingBottom(paddingBottom: number): ViewStyle {
    return {
        paddingBottom,
    };
}

/**
 * Get vertical padding diff from provided styles (paddingTop - paddingBottom)
 */
function getVerticalPaddingDiffFromStyle(textInputContainerStyles: ViewStyle): number {
    const flatStyle = StyleSheet.flatten(textInputContainerStyles);

    // Safely extract padding values only if they are numbers
    const getNumericPadding = (paddingValue: string | number | Animated.AnimatedNode | null | undefined): number => {
        return typeof paddingValue === 'number' ? paddingValue : 0;
    };

    const paddingTop = getNumericPadding(flatStyle?.paddingTop ?? flatStyle?.padding);
    const paddingBottom = getNumericPadding(flatStyle?.paddingBottom ?? flatStyle?.padding);
    return paddingTop - paddingBottom;
}

/**
 * Get the padding and border a style puts on each side of its content horizontally
 */
function getHorizontalInsetsFromStyle(style: StyleProp<ViewStyle>): {left: number; right: number} {
    const {padding, paddingHorizontal, paddingLeft, paddingRight, paddingStart, paddingEnd, borderWidth, borderLeftWidth, borderRightWidth, borderStartWidth, borderEndWidth} =
        StyleSheet.flatten(style) ?? {};
    const getNumericValue = (value: string | number | Animated.AnimatedNode | null | undefined): number => (typeof value === 'number' ? value : 0);

    return {
        left: getNumericValue(paddingLeft ?? paddingStart ?? paddingHorizontal ?? padding) + getNumericValue(borderLeftWidth ?? borderStartWidth ?? borderWidth),
        right: getNumericValue(paddingRight ?? paddingEnd ?? paddingHorizontal ?? padding) + getNumericValue(borderRightWidth ?? borderEndWidth ?? borderWidth),
    };
}

/**
 * Get the vertical space the auto grow height input's ancestors take up inside the input container (borders, padding and the multiline label padding)
 */
function getAutoGrowHeightInputVerticalInset(textInputContainerStyles: StyleProp<ViewStyle>, hasMultilineLabelPadding: boolean): number {
    const flatStyle = StyleSheet.flatten(textInputContainerStyles);

    // Safely extract values only if they are numbers
    const getNumericValue = (value: string | number | Animated.AnimatedNode | null | undefined): number => (typeof value === 'number' ? value : 0);

    const borderWidth = getNumericValue(flatStyle?.borderWidth);
    const borderTopWidth = getNumericValue(flatStyle?.borderTopWidth ?? borderWidth);
    const borderBottomWidth = getNumericValue(flatStyle?.borderBottomWidth ?? borderWidth);
    const paddingTop = getNumericValue(flatStyle?.paddingTop ?? flatStyle?.paddingVertical ?? flatStyle?.padding);
    const paddingBottom = getNumericValue(flatStyle?.paddingBottom ?? flatStyle?.paddingVertical ?? flatStyle?.padding);

    return borderTopWidth + borderBottomWidth + paddingTop + paddingBottom + (hasMultilineLabelPadding ? variables.inputPaddingTop : 0);
}

/**
 * Checks to see if the iOS device has safe areas or not
 */
function hasSafeAreas(windowWidth: number, windowHeight: number): boolean {
    const heightsIPhonesWithNotches = new Set([812, 896, 844, 926]);
    return heightsIPhonesWithNotches.has(windowHeight) || heightsIPhonesWithNotches.has(windowWidth);
}

/**
 * Get height as style
 */
function getHeight(height: number): ViewStyle {
    return {
        height,
    };
}

/**
 * Pins a scroll view to the bottom of its container, raised by the given distance. The scroll view keeps the given
 * height, or fills the container without one, and draws its content outside its bounds.
 */
function getBottomPinnedScrollViewStyle(height: number | undefined, raisedBy: number): ViewStyle {
    return {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: raisedBy,
        height: height ?? '100%',
        overflow: 'visible',
    };
}

/**
 * Get minimum height as style
 */
function getMinimumHeight(minHeight: number): ViewStyle {
    return {
        minHeight,
    };
}

/**
 * Get minimum width as style, or on web a CSS expression like `calc()`
 */
function getMinimumWidth(minWidth: number | string): ViewStyle & ImageStyle {
    return {
        minWidth,
    };
}

/**
 * Get maximum height as style
 */
function getMaximumHeight(maxHeight: number): ViewStyle {
    return {
        maxHeight,
    };
}

/**
 * Get maximum width as style
 */
function getMaximumWidth(maxWidth: number): ViewStyle {
    return {
        maxWidth,
    };
}

type AvatarBorderStyleParams = {
    theme: ThemeColors;
    isHovered: boolean;
    isPressed: boolean;
    isInReportAction: boolean;
    /** Border color when the avatar is idle — should match the surface behind the avatars. Defaults to `theme.appBG`. */
    avatarBorderColor?: ColorValue;
    isActive?: boolean;
    customPressedBorderColor?: string;
};

function getHorizontalStackedAvatarBorderStyle({
    theme,
    isHovered,
    isPressed,
    isInReportAction = false,
    avatarBorderColor,
    isActive = false,
    customPressedBorderColor,
}: AvatarBorderStyleParams): ViewStyle {
    let borderColor = avatarBorderColor ?? theme.appBG;

    if (isHovered) {
        borderColor = isInReportAction ? theme.hoverComponentBG : theme.border;
    }
    if (isActive) {
        borderColor = theme.messageHighlightBG;
    }

    if (isPressed) {
        borderColor = isInReportAction ? theme.hoverComponentBG : theme.buttonPressedBG;
        if (customPressedBorderColor) {
            borderColor = customPressedBorderColor;
        }
    }

    return {borderColor};
}

/**
 * Get computed avatar styles based on position and border size
 */
function getHorizontalStackedAvatarStyle(index: number, overlapSize: number, firstAvatarMarginLeft = 0): ViewStyle {
    return {
        marginLeft: index > 0 ? -overlapSize : firstAvatarMarginLeft,
        zIndex: index + 2,
    };
}

/**
 * Get computed avatar styles of '+1' overlay based on size
 */
function getHorizontalStackedOverlayAvatarStyle(size: AvatarSizeName): ViewStyle {
    const avatarSize = getAvatarSize(size);
    const borderWidth = avatarBorderWidths[size];

    return {
        borderWidth,
        borderRadius: avatarSize,
        marginLeft: -getAvatarSizeWithBorder(size),
        zIndex: 6,
        borderStyle: 'solid',
    };
}

/**
 * Gets the correct size for the empty state background image based on screen dimensions
 */
function getReportWelcomeBackgroundImageStyle(isSmallScreenWidth: boolean): ViewStyle {
    if (isSmallScreenWidth) {
        return {
            position: 'absolute',
            bottom: 0,
            height: CONST.EMPTY_STATE_BACKGROUND.SMALL_SCREEN.IMAGE_HEIGHT,
            width: '100%',
        };
    }

    return {
        position: 'absolute',
        bottom: 0,
        height: CONST.EMPTY_STATE_BACKGROUND.WIDE_SCREEN.IMAGE_HEIGHT,
        width: '100%',
    };
}

/**
 * Gets the style for the container of the empty state background image that overlap the created report action
 */
function getReportWelcomeBackgroundContainerStyle(): ViewStyle {
    return {
        position: 'absolute',
        top: CONST.EMPTY_STATE_BACKGROUND.OVERLAP,
        width: '100%',
    };
}

/**
 * Returns fontSize style
 */
function getFontSizeStyle(fontSize: number): TextStyle {
    return {
        fontSize,
    };
}

/**
 * Returns lineHeight style
 */
function getLineHeightStyle(lineHeight: number): TextStyle {
    return {
        lineHeight,
    };
}

type GetBaseAutoCompleteSuggestionContainerStyleParams = {
    left: number;
    bottom: number;
    width: number;
};

/**
 * Gets the correct position for the base auto complete suggestion container
 */
function getBaseAutoCompleteSuggestionContainerStyle({left, bottom, width}: GetBaseAutoCompleteSuggestionContainerStyleParams): ViewStyle {
    return {
        position: 'absolute',
        bottom,
        left,
        width,
    };
}

const shouldPreventScroll = shouldPreventScrollOnAutoCompleteSuggestion();

const suggestionContainerBorderWidth = 2;
const suggestionContainerChromeHeight = 2 * CONST.AUTO_COMPLETE_SUGGESTER.SUGGESTER_INNER_PADDING + (shouldPreventScroll ? suggestionContainerBorderWidth : 0);

/**
 * Gets the correct position for auto complete suggestion container
 */
function getAutoCompleteSuggestionContainerStyle(itemsHeight: number): ViewStyle {
    'worklet';

    return {
        height: itemsHeight + suggestionContainerChromeHeight,
        minHeight: CONST.AUTO_COMPLETE_SUGGESTER.SUGGESTION_ROW_HEIGHT,
    };
}

function getAutoCompleteSuggestionContainerHeight(itemsHeight: number): number {
    return itemsHeight + suggestionContainerChromeHeight;
}

function getEmojiReactionBubbleTextStyle(isContextMenu = false): TextStyle {
    if (isContextMenu) {
        return {
            fontSize: 17,
            lineHeight: 24,
        };
    }

    return {
        fontSize: 15,
        lineHeight: 22,
    };
}

function getTransformScaleStyle(scaleValue: number): ViewStyle {
    return {
        transform: [{scale: scaleValue}],
    };
}

/**
 * Scales a view about its top-left corner, e.g. to display high-resolution content
 * at a smaller size inside a clipping box without re-rendering it.
 */
function getTopLeftTransformScaleStyle(scaleValue: number): ViewStyle & {transformOrigin?: string} {
    return {
        transform: [{scale: scaleValue}],
        transformOrigin: 'top left',
    };
}

/**
 * Returns a style object with a rotation transformation applied based on the provided direction prop.
 *
 * @param direction - The direction of the rotation (CONST.DIRECTION.LEFT or CONST.DIRECTION.RIGHT).
 */
function getDirectionStyle(direction: ValueOf<typeof CONST.DIRECTION>): ViewStyle {
    if (direction === CONST.DIRECTION.LEFT) {
        return {transform: [{rotate: '180deg'}]};
    }

    return {};
}

/**
 * Returns a style object with display flex or none basing on the condition value.
 */
function displayIfTrue(condition: boolean): ViewStyle {
    return {display: condition ? 'flex' : 'none'};
}

/**
 * Gets the correct height for emoji picker list based on screen dimensions
 */
function getEmojiPickerListHeight(isRenderingShortcutRow: boolean, windowHeight: number): ViewStyle {
    const style = {
        height: isRenderingShortcutRow ? CONST.NON_NATIVE_EMOJI_PICKER_LIST_HEIGHT + CONST.CATEGORY_SHORTCUT_BAR_HEIGHT : CONST.NON_NATIVE_EMOJI_PICKER_LIST_HEIGHT,
    };

    if (windowHeight) {
        // dimensions of content above and below the emoji picker list
        const dimensions = isRenderingShortcutRow
            ? CONST.EMOJI_PICKER_TEXT_INPUT_SIZES + CONST.EMOJI_PICKER_SKIN_TONE_LIST_HEIGHT + CONST.CATEGORY_SHORTCUT_BAR_HEIGHT
            : CONST.EMOJI_PICKER_TEXT_INPUT_SIZES + CONST.EMOJI_PICKER_SKIN_TONE_LIST_HEIGHT;
        const maxHeight = windowHeight - dimensions;
        return {
            ...style,
            maxHeight,
            /**
             * On native platforms, `maxHeight` doesn't work as expected, so we manually
             * enforce the height by returning the smaller of the element's height or the
             * `maxHeight`, ensuring it doesn't exceed the maximum allowed.
             */
            height: Math.min(style.height, maxHeight),
        };
    }
    return style;
}

/**
 * Returns vertical padding based on number of lines.
 */
function getComposeTextAreaPadding(isComposerFullSize: boolean, textContainsOnlyEmojis: boolean): TextStyle {
    let paddingTop = 8;
    let paddingBottom = 8;
    // Issue #26222: If isComposerFullSize paddingValue will always be 5 to prevent padding jumps when adding multiple lines.
    if (!isComposerFullSize) {
        paddingTop = 8;
        paddingBottom = 8;
    }
    // We need to reduce the top padding because emojis have a bigger font height.
    if (textContainsOnlyEmojis) {
        paddingTop = 3;
    }
    return {paddingTop, paddingBottom};
}

/**
 * Returns style object for the mobile on WEB
 */
function getOuterModalStyle(windowHeight: number, viewportOffsetTop: number): ViewStyle {
    return isMobile() ? {maxHeight: windowHeight, marginTop: viewportOffsetTop} : {};
}

/**
 * Returns style object for flexWrap depending on the screen size
 */
function getWrappingStyle(isExtraSmallScreenWidth: boolean): ViewStyle {
    return {
        flexWrap: isExtraSmallScreenWidth ? 'wrap' : 'nowrap',
    };
}

/**
 * Returns the text container styles for menu items depending on if the menu item container is in compact mode or not
 */
function getMenuItemTextContainerStyle(compactMode: boolean): ViewStyle {
    return {
        minHeight: compactMode ? 20 : variables.componentSizeNormal,
    };
}

/**
 * Returns the style for a menu item's icon based on of the container is in compact mode or not
 */
function getMenuItemIconStyle(compactMode: boolean): ViewStyle {
    return {
        justifyContent: 'center',
        alignItems: 'center',
        width: compactMode ? 20 : variables.componentSizeNormal,
    };
}

/**
 * Returns color style
 */
function getColorStyle(color: ColorValue): TextColorStyle {
    return {color};
}

/**
 * Returns the selection button pressable style
 */
function getSelectionButtonPressableStyle(borderRadius = 6): ViewStyle {
    return {
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius,
    };
}

/**
 * Returns style object for the drop button height
 */
function getDropDownButtonHeight(buttonSize: ButtonSizeValue): ViewStyle {
    if (buttonSize === CONST.DROPDOWN_BUTTON_SIZE.LARGE) {
        return {
            height: variables.componentSizeLarge,
        };
    }

    if (buttonSize === CONST.DROPDOWN_BUTTON_SIZE.SMALL) {
        return {
            height: variables.componentSizeSmall,
        };
    }

    if (buttonSize === CONST.DROPDOWN_BUTTON_SIZE.EXTRA_SMALL) {
        return {
            height: variables.componentSizeXSmall,
        };
    }

    return {
        height: variables.componentSizeNormal,
    };
}

/**
 * Returns fitting fontSize and lineHeight values in order to prevent large amounts from being cut off on small screen widths.
 */
function getAmountFontSizeAndLineHeight(isSmallScreenWidth: boolean, windowWidth: number, displayAmountLength: number, numberOfParticipant: number): TextStyle {
    let toSubtract = 0;
    const baseFontSize = variables.fontSizeXLarge;
    const baseLineHeight = variables.lineHeightXXLarge;

    const numberOfAvatar = numberOfParticipant < 4 ? numberOfParticipant : 4;
    const differentWithMaxLength = 17 - displayAmountLength;

    // with a window width is more than 420px the maximum amount will not be cut off with the maximum avatar displays
    if (isSmallScreenWidth && windowWidth < 420) {
        // Based on width Difference we can see the max length of amount can be displayed with the number of avatars.
        // From there we can calculate subtract in accordance with the number of avatar and the length of amount text
        const widthDifference = 420 - windowWidth;
        switch (true) {
            // It is very rare for native devices to have a width smaller than 350px so add a constant subtract here
            case widthDifference > 70:
                toSubtract = 11;
                break;
            case widthDifference > 60:
                if (18 - numberOfAvatar * 2 < displayAmountLength) {
                    toSubtract = numberOfAvatar * 2 - differentWithMaxLength;
                }
                break;
            case widthDifference > 50:
                if (19 - numberOfAvatar * 2 < displayAmountLength) {
                    toSubtract = (numberOfAvatar - 1) * 2 + 1 - differentWithMaxLength;
                }
                break;
            case widthDifference > 40:
                if (20 - numberOfAvatar * 2 < displayAmountLength) {
                    toSubtract = (numberOfAvatar - 1) * 2 - differentWithMaxLength;
                }
                break;
            case widthDifference > 30:
                if (21 - numberOfAvatar * 2 < displayAmountLength) {
                    toSubtract = (numberOfAvatar - 1) * 2 - 1 - differentWithMaxLength;
                }
                break;
            case widthDifference > 20:
                if (22 - numberOfAvatar * 2 < displayAmountLength) {
                    toSubtract = (numberOfAvatar - 2) * 2 - differentWithMaxLength;
                }
                break;
            default:
                if (displayAmountLength + numberOfAvatar === 21) {
                    toSubtract = 3;
                }
                break;
        }
    }

    return {
        fontSize: baseFontSize - toSubtract,
        lineHeight: baseLineHeight - toSubtract,
    };
}

/**
 * Returns fitting fontSize value for the money request amount input
 * to prevent large amounts from overflowing on small screens.
 */
function getAmountInputFontSize(amountLength: number): TextStyle {
    // Display Zoom ("Larger Text") shrinks the logical window width (e.g. ~320pt vs ~390pt normal).
    // Accessibility large-text increases PixelRatio.getFontScale() above 1.
    // Both cases reduce available space, so we compute a combined scale factor and apply it to
    // both the base font size and the minimum font size.
    const {width: windowWidth} = RNDimensions.get('window');
    const referenceWidth = 390;
    const displayZoomFactor = Math.min(1, windowWidth / referenceWidth);
    const accessibilityFontScale = PixelRatio.getFontScale();
    const accessibilityFactor = accessibilityFontScale > 1 ? 1 / accessibilityFontScale : 1;
    const scaleFactor = Math.min(displayZoomFactor, accessibilityFactor);

    const baseFontSize = Math.round(variables.iouAmountTextSizeLarge * scaleFactor);
    const minFontSize = Math.max(14, Math.round(20 * scaleFactor));
    const maxLengthBeforeScaling = 10;
    const reductionPerChar = 2;

    if (amountLength <= maxLengthBeforeScaling) {
        return {fontSize: baseFontSize};
    }

    const reduction = Math.min((amountLength - maxLengthBeforeScaling) * reductionPerChar, baseFontSize - minFontSize);
    return {fontSize: Math.max(baseFontSize - reduction, minFontSize)};
}

/**
 * Get transparent color by setting alpha value 0 of the passed hex(#xxxxxx) color code
 */
function getTransparentColor(color: string) {
    return `${color}00`;
}

function getOpacityStyle(opacity: number) {
    return {opacity};
}

function getMultiGestureCanvasContainerStyle(canvasWidth: number): ViewStyle {
    return {
        width: canvasWidth,
        overflow: 'hidden',
    };
}

function percentage(percentageValue: number, totalValue: number) {
    return (totalValue / 100) * percentageValue;
}

/**
 * Calculates the width in px of characters from 0 to 9 and '.'
 */
function getCharacterWidth(character: string) {
    const defaultWidth = 8;
    if (character === '.') {
        return percentage(25, defaultWidth);
    }
    const number = +character;

    // The digit '1' is 62.5% smaller than the default width
    if (number === 1) {
        return percentage(62.5, defaultWidth);
    }
    if (number >= 2 && number <= 5) {
        return defaultWidth;
    }
    if (number === 7) {
        return percentage(87.5, defaultWidth);
    }
    if ((number >= 6 && number <= 9) || number === 0) {
        return percentage(112.5, defaultWidth);
    }
    return defaultWidth;
}

function getAmountWidth(amount: string): number {
    let width = 0;
    for (let i = 0; i < amount.length; i++) {
        width += getCharacterWidth(amount.charAt(i));
    }
    return width;
}

/**
 * When the item is selected and disabled, we want selected item styles.
 * When the item is focused and disabled, we want disabled item styles.
 * Single true value will give result accordingly.
 */
function getItemBackgroundColorStyle(isSelected: boolean, isFocused: boolean, isDisabled: boolean, selectedBG: string, focusedBG: string): ViewStyle {
    if (isSelected) {
        return {backgroundColor: selectedBG};
    }

    if (isDisabled) {
        return {backgroundColor: undefined};
    }

    if (isFocused) {
        return {backgroundColor: focusedBG};
    }

    return {};
}

/**
 * In SettlementButton, when the list exceeds a certain number of items,
 * we don't want to apply padding to the container. Instead, we want only
 * the first last item to have spacing to create the effect of having more items in the list.
 */
function getOptionMargin(itemIndex: number, itemsLen: number) {
    if (itemIndex === itemsLen && itemsLen >= 5) {
        return {marginBottom: 16};
    }

    if (itemIndex === 0 && itemsLen >= 5) {
        return {marginTop: 16};
    }

    return {};
}

const staticStyleUtils = {
    positioning,
    searchHeaderDefaultOffset,
    combineStyles,
    getSearchNarrowHeaderHeight,
    displayIfTrue,
    getAmountFontSizeAndLineHeight,
    getAmountInputFontSize,
    getAutoCompleteSuggestionContainerHeight,
    getAutoCompleteSuggestionContainerStyle,
    getAvatarBorderRadius,
    getAvatarBorderStyle,
    getAvatarBorderWidth,
    getAvatarExtraFontSizeStyle,
    getAvatarSize,
    getAvatarSizeWithBorder,
    getAvatarWidthStyle,
    getAvatarSubscriptIconContainerStyle,
    getShapeFromIconType,
    getBackgroundAndBorderStyle,
    getBackgroundColorStyle,
    getBackgroundColorWithOpacityStyle,
    getCameraViewfinderStyle,
    getPaddingLeft,
    getPaddingRight,
    getPaddingBottom,
    getVerticalPaddingDiffFromStyle,
    getHorizontalInsetsFromStyle,
    getAutoGrowHeightInputVerticalInset,
    hasSafeAreas,
    getBottomPinnedScrollViewStyle,
    getHeight,
    getMinimumHeight,
    getMinimumWidth,
    getMaximumHeight,
    getMaximumWidth,
    getHorizontalStackedAvatarBorderStyle,
    getHorizontalStackedAvatarStyle,
    getHorizontalStackedOverlayAvatarStyle,
    getMoneyRequestReportPreviewStyle,
    getReportWelcomeBackgroundImageStyle,
    getReportWelcomeBackgroundContainerStyle,
    getBaseAutoCompleteSuggestionContainerStyle,
    getBorderColorStyle,
    getSelectionButtonPressableStyle,
    getComposeTextAreaPadding,
    getColorStyle,
    getDefaultWorkspaceAvatarColor,
    getBackgroundColorAndFill,
    getDirectionStyle,
    getDropDownButtonHeight,
    getEmojiPickerListHeight,
    getEmojiPickerStyle,
    getStickyListHeaderStyle,
    getEmojiReactionBubbleTextStyle,
    getTransformScaleStyle,
    getTopLeftTransformScaleStyle,
    getCodeFontSize,
    getFontSizeStyle,
    getLineHeightStyle,
    getMenuItemTextContainerStyle,
    getMenuItemIconStyle,
    getModalPaddingStyles,
    getOuterModalStyle,
    getPaymentMethodMenuWidth,
    getSafeAreaInsets,
    getSafeAreaMargins,
    getPlatformSafeAreaPadding,
    getSignInWordmarkWidthStyle,
    getTextColorStyle,
    getTransparentColor,
    getWidthAndHeightStyle,
    getPDFViewStyle,
    getSearchColumnAlignmentStyle,
    getWidthStyle,
    getWrappingStyle,
    getZoomSizingStyle,
    parseStyleAsArray,
    parseStyleFromFunction,
    getEReceiptColorStyles,
    getEReceiptColorCode,
    getFileExtensionColorCode,
    getNavigationModalCardStyle,
    getCardStyles,
    getSearchPageNarrowHeaderStyles,
    getAutoGrowHeightInputContainerStyles,
    splitPercentageInputStyles,
    getOpacityStyle,
    getMultiGestureCanvasContainerStyle,
    getIconWidthAndHeightStyle,
    getButtonStyleWithIcon,
    getButtonSizeStyle,
    getButtonPaddingStyle,
    getButtonVariantStyles,
    getCharacterWidth,
    getAmountWidth,
    getBorderRadiusStyle,
    getTextInputMeasurementStyles,
    getHighResolutionInfoWrapperStyle,
    getItemBackgroundColorStyle,
    getNavigationBarType,
    getSuccessReportCardLostIllustrationStyle,
    getOptionMargin,
    getFloatingTabBarHeight,
};

/**
 * Returns a Search table column's width and alignment, which its cells and its heading share
 */
function getReportTableColumnLayout(styles: ThemeStyles, columnName: string, options: GetReportTableColumnStylesParams = {}): ReportTableColumnLayout {
    const {
        isSubmittedColumnWide,
        isApprovedColumnWide,
        isPostedColumnWide,
        isExportedColumnWide,
        isPaidColumnWide,
        isDateColumnWide,
        isDateColumnCreated,
        isTaxAmountColumnWide,
        isAmountColumnWide,
        shouldRemoveTotalColumnFlex,
        isWithdrawnColumnWide,
        isActionColumnWide,
    } = options;

    let columnWidth;
    let alignment: SearchColumnAlignment = CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.START;
    switch (columnName) {
        case CONST.SEARCH.TABLE_COLUMNS.COMMENTS:
            columnWidth = {...getWidthStyle(variables.w36)};
            alignment = CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.CENTER;
            break;
        case CONST.SEARCH.TABLE_COLUMNS.RECEIPT:
            columnWidth = {...getWidthStyle(variables.w28)};
            alignment = CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.CENTER;
            break;
        case CONST.SEARCH.TABLE_COLUMNS.AVATAR:
            columnWidth = {...getWidthStyle(variables.w28)};
            alignment = CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.CENTER;
            break;
        case CONST.SEARCH.TABLE_COLUMNS.STATUS:
            columnWidth = {...getWidthStyle(variables.w80)};
            alignment = CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.CENTER;
            break;
        case CONST.SEARCH.TABLE_COLUMNS.PAID_STATUS:
            columnWidth = {...getWidthStyle(variables.w130)};
            break;
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWAL_STATUS:
            columnWidth = {...getWidthStyle(variables.w130)};
            alignment = CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.CENTER;
            break;
        case CONST.SEARCH.TABLE_COLUMNS.SUBMITTED:
            columnWidth = {...getWidthStyle(isSubmittedColumnWide ? variables.w102 : variables.w62)};
            break;
        case CONST.SEARCH.TABLE_COLUMNS.APPROVED:
            columnWidth = {...getWidthStyle(isApprovedColumnWide ? variables.w102 : variables.w62)};
            break;
        case CONST.SEARCH.TABLE_COLUMNS.PAID:
            columnWidth = {...getWidthStyle(isPaidColumnWide ? variables.w102 : variables.w62)};
            break;
        case CONST.SEARCH.TABLE_COLUMNS.FIRST_APPROVED:
            // Fixed width: wide enough for both the long "First approved" header and a past-year date, so no year-based widening is needed.
            columnWidth = {...getWidthStyle(variables.w102)};
            break;
        case CONST.SEARCH.TABLE_COLUMNS.POSTED:
            columnWidth = {...getWidthStyle(isPostedColumnWide ? variables.w102 : variables.w62)};
            break;
        case CONST.SEARCH.TABLE_COLUMNS.EXPORTED:
            columnWidth = {...getWidthStyle(isExportedColumnWide ? variables.w102 : variables.w62)};
            break;
        case CONST.SEARCH.TABLE_COLUMNS.DATE: {
            const normalDateWidth = isDateColumnCreated ? variables.w80 : variables.w62;
            columnWidth = {
                ...getWidthStyle(isDateColumnWide ? variables.w102 : normalDateWidth),
            };
            break;
        }
        case CONST.SEARCH.TABLE_COLUMNS.START_DATE:
        case CONST.SEARCH.TABLE_COLUMNS.END_DATE:
            columnWidth = {...getWidthStyle(variables.w102)};
            break;
        case CONST.SEARCH.TABLE_COLUMNS.WITHDRAWN:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWN:
            columnWidth = {
                ...getWidthStyle(isWithdrawnColumnWide ? variables.w92 : variables.w72),
            };
            break;
        case CONST.SEARCH.TABLE_COLUMNS.CATEGORY:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_DAY:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_WEEK:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_YEAR:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_QUARTER:
        case CONST.SEARCH.TABLE_COLUMNS.TAG:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_TAG:
            columnWidth = {...getWidthStyle(variables.w36), ...styles.flex1};
            break;
        case CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_VIOLATION:
            // Wider than category/tag so short violation labels are less likely to truncate.
            columnWidth = {...getWidthStyle(variables.w130), ...styles.flex1};
            break;
        case CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT:
            columnWidth = {...getWidthStyle(isTaxAmountColumnWide ? variables.w130 : variables.w96)};
            alignment = CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.END;
            break;
        case CONST.SEARCH.TABLE_COLUMNS.EXPENSES:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES:
            columnWidth = {...getWidthStyle(variables.w130)};
            break;
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED:
        case CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED:
        case CONST.SEARCH.TABLE_COLUMNS.AMOUNT_REIMBURSED:
            // Fixed width: wide enough for the long headers these columns carry, so no amount-based widening is needed.
            columnWidth = {...getWidthStyle(variables.w130)};
            alignment = CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.END;
            break;
        case CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE_TOTAL:
        case CONST.SEARCH.TABLE_COLUMNS.NON_REIMBURSABLE_TOTAL:
        case CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT:
        case CONST.SEARCH.TABLE_COLUMNS.CONVERTED_AMOUNT:
        case CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL:
        case CONST.SEARCH.TABLE_COLUMNS.TOTAL_PER_ATTENDEE:
        case CONST.SEARCH.TABLE_COLUMNS.TOTAL:
            columnWidth = {
                ...getWidthStyle(isAmountColumnWide ? variables.w130 : variables.w96),
                ...(!shouldRemoveTotalColumnFlex && styles.flex1),
            };
            alignment = CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.END;
            break;
        case CONST.SEARCH.TABLE_COLUMNS.TYPE:
            columnWidth = {...getWidthStyle(variables.w16)};
            alignment = CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.CENTER;
            break;
        case CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE:
        case CONST.SEARCH.TABLE_COLUMNS.BILLABLE:
        case CONST.SEARCH.TABLE_COLUMNS.HELD:
        case CONST.SEARCH.TABLE_COLUMNS.DECLINED:
            columnWidth = {...getWidthStyle(variables.w80)};
            break;
        case CONST.SEARCH.TABLE_COLUMNS.MCC:
        case CONST.SEARCH.TABLE_COLUMNS.TAX_CODE:
            columnWidth = {...getWidthStyle(variables.w92)};
            break;
        case CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE:
        case CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE:
            columnWidth = {...getWidthStyle(variables.w130), ...styles.flex1};
            break;
        case CONST.SEARCH.TABLE_COLUMNS.TAX_RATE:
            columnWidth = {...getWidthStyle(variables.w92), ...styles.flex1};
            break;
        case CONST.SEARCH.TABLE_COLUMNS.ACTION:
            columnWidth = {...getWidthStyle(isActionColumnWide ? variables.w80 : variables.w68)};
            alignment = CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.CENTER;
            break;
        case CONST.SEARCH.TABLE_COLUMNS.EXPORTED_TO:
            columnWidth = {...getWidthStyle(variables.w72)};
            alignment = CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.CENTER;
            break;
        case CONST.SEARCH.TABLE_COLUMNS.ATTENDEES:
            columnWidth = {...getWidthStyle(variables.w72)};
            break;
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_FEED:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_BANK_ACCOUNT:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWAL_ID:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_CARD:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_FROM:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_APPROVER:
        case CONST.SEARCH.TABLE_COLUMNS.FEED:
        case CONST.SEARCH.TABLE_COLUMNS.BANK_ACCOUNT:
        case CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID:
        case CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_USER_ID:
        case CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID:
        case CONST.SEARCH.TABLE_COLUMNS.ORDER_DEAL_NUMBERS:
        case CONST.SEARCH.TABLE_COLUMNS.POLICY_NAME:
        case CONST.SEARCH.TABLE_COLUMNS.CARD:
        case CONST.SEARCH.TABLE_COLUMNS.REPORT_ID:
        case CONST.SEARCH.TABLE_COLUMNS.BASE_62_REPORT_ID:
        case CONST.SEARCH.TABLE_COLUMNS.TRANSACTION_ID:
        case CONST.SEARCH.TABLE_COLUMNS.MERCHANT:
        case CONST.SEARCH.TABLE_COLUMNS.VENDOR:
        case CONST.SEARCH.TABLE_COLUMNS.FROM:
        case CONST.SEARCH.TABLE_COLUMNS.TO:
        case CONST.SEARCH.TABLE_COLUMNS.FIRST_APPROVER:
        case CONST.SEARCH.TABLE_COLUMNS.PAID_BY:
        case CONST.SEARCH.TABLE_COLUMNS.ASSIGNEE:
        case CONST.SEARCH.TABLE_COLUMNS.TITLE:
        case CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION:
        case CONST.SEARCH.TABLE_COLUMNS.IN:
        case CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE:
        default:
            columnWidth = styles.flex1;
    }

    return {width: columnWidth, alignment};
}

/**
 * Returns the `alignItems` style that places a Search table column's content by the column's alignment
 */
function getSearchColumnAlignmentStyle(alignment: SearchColumnAlignment): ViewStyle | undefined {
    switch (alignment) {
        case CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.CENTER:
            return flex.alignItemsCenter;
        case CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.END:
            return flex.alignItemsEnd;
        default:
            return undefined;
    }
}

const createStyleUtils = (theme: ThemeColors, styles: ThemeStyles) => ({
    ...staticStyleUtils,
    ...createModalStyleUtils({theme, styles}),
    ...createTooltipStyleUtils({theme, styles}),
    ...createReportActionContextMenuStyleUtils({theme, styles}),

    getCompactContentContainerStyles: () => compactContentContainerStyles(styles),
    getContextMenuItemStyles: (windowWidth?: number) => getContextMenuItemStyles(styles, windowWidth),
    getContainerComposeStyles: () => containerComposeStyles(styles),
    getHiddenChatContentStyle: () => getHiddenChatContentStyle(styles),

    /**
     * Gets styles for AutoCompleteSuggestion row
     */
    getAutoCompleteSuggestionItemStyle: (highlightedEmojiIndex: number, rowHeight: number, isHovered: boolean, currentEmojiIndex: number): ViewStyle[] => {
        let backgroundColor;

        if (currentEmojiIndex === highlightedEmojiIndex) {
            backgroundColor = theme.activeComponentBG;
        } else if (isHovered) {
            backgroundColor = theme.hoverComponentBG;
        }

        return [
            {
                height: rowHeight,
                justifyContent: 'center',
            },
            backgroundColor
                ? {
                      backgroundColor,
                  }
                : {},
        ];
    },

    /**
     * Returns auto grow height text input style
     */
    getAutoGrowHeightInputStyle: (textInputHeight: number, maxHeight: number, verticalInset: number): ViewStyle => {
        // textInputHeight comes from the hidden measurement, which also includes the input's own vertical padding,
        // so flip as soon as it no longer fits the fixed height below. Otherwise content can be clipped at some font scales.
        if (textInputHeight > maxHeight - verticalInset) {
            return {
                ...styles.pr0,
                ...styles.overflowAuto,
            };
        }

        return {
            ...styles.pr0,
            ...styles.overflowHidden,
            // maxHeight is not of the input only but of the whole input container, so the inset has to be subtracted.
            // It must match the height the input gets once it flips to overflow: auto, otherwise the box resizes at the
            // flip and the scroll offset the browser picked while growing stops short of the end of the content.
            height: maxHeight - verticalInset,
        };
    },

    /*
     * Returns styles for the text input container, with extraSpace allowing overflow without affecting the layout.
     */
    getAutoGrowWidthInputContainerStyles: (width: number, extraSpace: number, marginSide?: 'left' | 'right'): ViewStyle => {
        if (!!width && !!extraSpace) {
            const marginKey = marginSide === 'left' ? 'marginLeft' : 'marginRight';
            return {[marginKey]: -extraSpace, width: width + extraSpace};
        }
        return {width};
    },

    /*
     * Returns the actual maxHeight of the auto-growing markdown text input.
     */
    getMarkdownMaxHeight: (maxAutoGrowHeight: number | undefined): TextStyle => {
        // maxHeight is not of the input only but the of the whole input container
        // which also includes the top padding and bottom border
        return maxAutoGrowHeight
            ? {
                  maxHeight: maxAutoGrowHeight - styles.textInputMultilineContainer.paddingTop - styles.textInputContainer.borderWidth * 2,
              }
            : {};
    },

    /**
     * Computes styles for the text input icon container.
     * Applies horizontal padding if requested, and sets the top margin based on padding difference.
     */
    getTextInputIconContainerStyles: (hasLabel: boolean, includePadding = true, verticalPaddingDiff = 0): ViewStyle => {
        const paddingStyle = includePadding ? {paddingHorizontal: 11} : {};
        return {
            ...paddingStyle,
            marginTop: -(verticalPaddingDiff / 2),
            height: '100%',
            justifyContent: 'center',
        };
    },

    /**
     * Ring drawn around an avatar while its navigation entry is selected
     */
    getSelectedAvatarRingStyle: (size: AvatarSizeName): ViewStyle => {
        const ringSize = getAvatarSize(size) + selectedAvatarRingOffset * 2;
        return {
            height: ringSize,
            width: ringSize,
            borderRadius: ringSize / 2,
            padding: selectedAvatarRingPadding,
            borderWidth: selectedAvatarRingBorderWidth,
            borderColor: theme.success,
            right: -selectedAvatarRingOffset,
            top: -selectedAvatarRingOffset,
        };
    },

    /**
     * Return the style from an avatar size constant
     */
    getAvatarStyle: (size: AvatarSizeName): AvatarStyle => {
        const avatarSize = getAvatarSize(size);
        return {
            height: avatarSize,
            width: avatarSize,
            borderRadius: variables.componentBorderRadiusCircle,
            backgroundColor: theme.border,
        };
    },

    /**
     * Generate a style for the background color of the Badge
     */
    getBadgeColorStyle: (isSuccess: boolean, isError: boolean, isPressed = false, isAdHoc = false, isStrong = false): ViewStyle => {
        if (isSuccess) {
            if (isAdHoc) {
                return isPressed ? styles.badgeAdHocSuccessPressed : styles.badgeAdHocSuccess;
            }
            if (isStrong) {
                return isPressed ? styles.badgeSuccessStrongPressed : styles.badgeSuccessStrong;
            }
            return styles.badgeSuccess;
        }
        if (isError) {
            if (isStrong) {
                return isPressed ? styles.badgeDangerStrongPressed : styles.badgeDangerStrong;
            }
            return styles.badgeDanger;
        }
        return {};
    },

    getIconColorStyle: (isSuccess: boolean, isError: boolean, isStrong = false): string => {
        if (isStrong) {
            return theme.icon;
        }
        if (isSuccess) {
            return theme.badgeSuccessText;
        }
        if (isError) {
            return theme.badgeDangerText;
        }
        return theme.icon;
    },

    getEnvironmentBadgeStyle: (isSuccess: boolean, isError: boolean, isAdhoc: boolean): ViewStyle => {
        if (isAdhoc) {
            return styles.badgeAdHocSuccess;
        }
        if (isSuccess) {
            return styles.badgeEnvironmentSuccess;
        }
        if (isError) {
            return styles.badgeEnvironmentDanger;
        }
        return {};
    },

    /**
     * Generate a style for the background color of the button, based on its current state.
     *
     * @param buttonState - One of {'default', 'hovered', 'pressed'}
     * @param isMenuItem - whether this button is apart of a list
     */
    getButtonBackgroundColorStyle: (buttonState: ButtonStateName = CONST.BUTTON_STATES.DEFAULT, isMenuItem = false): ViewStyle => {
        switch (buttonState) {
            case CONST.BUTTON_STATES.PRESSED:
                return isMenuItem ? {backgroundColor: theme.buttonHoveredBG} : {backgroundColor: theme.buttonPressedBG};
            case CONST.BUTTON_STATES.ACTIVE:
                return isMenuItem ? {backgroundColor: theme.border} : {backgroundColor: theme.buttonHoveredBG};
            case CONST.BUTTON_STATES.DISABLED:
            case CONST.BUTTON_STATES.DEFAULT:
            default:
                return {};
        }
    },

    /**
     * Returns the selection button container style
     */
    getSelectionButtonContainerStyle: (size: number, borderRadius = 4): ViewStyle => ({
        backgroundColor: theme.componentBG,
        height: size,
        width: size,
        borderColor: theme.bordersBold,
        borderWidth: 2,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius,
        margin: 2,
    }),

    /**
     * Select the correct color for text.
     */
    getColoredBackgroundStyle: (isColored: boolean): StyleProp<TextStyle> => ({
        backgroundColor: isColored ? theme.mentionBG : undefined,
    }),

    /**
     * Returns link styles based on whether the link is disabled or not
     */
    getDisabledLinkStyles: (isDisabled = false): TextStyle => {
        const disabledLinkStyles = {
            color: theme.textSupporting,
            ...styles.cursorDisabled,
        };

        return {
            ...styles.link,
            ...(isDisabled ? disabledLinkStyles : {}),
        };
    },

    /**
     * Get the style for the AM and PM buttons in the TimePicker
     */
    getStatusAMandPMButtonStyle: (amPmValue: string): {styleForAM: StyleProp<ViewStyle>; styleForPM: StyleProp<ViewStyle>} => {
        const computedStyleForAM: ViewStyle = amPmValue !== CONST.TIME_PERIOD.AM ? {backgroundColor: theme.componentBG} : {};
        const computedStyleForPM: ViewStyle = amPmValue !== CONST.TIME_PERIOD.PM ? {backgroundColor: theme.componentBG} : {};

        return {
            styleForAM: [styles.timePickerWidth72, computedStyleForAM],
            styleForPM: [styles.timePickerWidth72, computedStyleForPM],
        };
    },

    /**
     * Get the styles of the text next to dot indicators
     */
    getDotIndicatorTextStyles: (isErrorText = true): TextStyle => (isErrorText ? {...styles.offlineFeedbackText, color: styles.formError.color} : {...styles.offlineFeedbackText}),

    getEmojiReactionBubbleStyle: (isHovered: boolean, hasUserReacted: boolean, isContextMenu = false): ViewStyle => {
        let backgroundColor = theme.buttonDefaultBG;

        if (isHovered) {
            backgroundColor = theme.buttonHoveredBG;
        }

        if (hasUserReacted) {
            backgroundColor = theme.reactionActiveBackground;
        }

        if (isContextMenu) {
            return {
                paddingVertical: 3,
                paddingHorizontal: 12,
                backgroundColor,
            };
        }

        return {
            paddingVertical: 2,
            paddingHorizontal: 8,
            backgroundColor,
        };
    },

    getEmojiReactionCounterTextStyle: (hasUserReacted: boolean): TextStyle => {
        if (hasUserReacted) {
            return {color: theme.reactionActiveText};
        }

        return {color: theme.text};
    },

    getErrorPageContainerStyle: (safeAreaPaddingBottom = 0): ViewStyle => ({
        backgroundColor: theme.componentBG,
        paddingBottom: 40 + safeAreaPaddingBottom,
    }),

    getGoogleListViewStyle: (shouldDisplayBorder: boolean): ViewStyle => {
        if (shouldDisplayBorder) {
            return {
                ...styles.borderTopRounded,
                ...styles.borderBottomRounded,
                marginTop: 4,
                paddingVertical: 6,
            };
        }

        return {
            transform: 'scale(0)',
        };
    },

    /**
     * Return the height of validateCode input container
     */
    getHeightOfValidateCodeInput: (): ViewStyle => ({height: styles.validateCodeInputContainer.height - styles.textInputContainer.borderWidth * 2}),

    /**
     * Generate fill color of an icon based on its state. See `GetIconFillColorParams` for what each option does.
     */
    getIconFillColor: ({buttonState = CONST.BUTTON_STATES.DEFAULT, isMenuIcon = false, isPane = false}: GetIconFillColorParams = {}): string => {
        switch (buttonState) {
            case CONST.BUTTON_STATES.ACTIVE:
            case CONST.BUTTON_STATES.PRESSED:
                if (isPane) {
                    return theme.iconMenu;
                }
                return theme.iconHovered;
            case CONST.BUTTON_STATES.COMPLETE:
                return theme.iconSuccessFill;
            case CONST.BUTTON_STATES.DEFAULT:
            case CONST.BUTTON_STATES.DISABLED:
            default:
                if (isMenuIcon && !isPane) {
                    return theme.iconMenu;
                }
                return theme.icon;
        }
    },

    /**
     * Returns style object for the user mention component based on whether the mention is ours or not.
     */
    getMentionStyle: (isOurMention: boolean): TextStyle => {
        const backgroundColor = isOurMention ? theme.ourMentionBG : theme.mentionBG;
        return {
            backgroundColor,
            borderRadius: variables.componentBorderRadiusSmall,
            paddingHorizontal: 2,
        };
    },

    /**
     * Returns text color for the user mention text based on whether the mention is ours or not.
     */
    getMentionTextColor: (isOurMention: boolean): string => (isOurMention ? theme.ourMentionText : theme.mentionText),

    /** Returns the arrow color of a change in spend, red when it went up and green when it went down */
    getSpendChangeIconColor: (isIncrease: boolean): string => (isIncrease ? theme.danger : theme.success),

    /** Returns the text color of a change in spend, red when it went up and green when it went down */
    getSpendChangeTextColor: (isIncrease: boolean): string => (isIncrease ? theme.textError : theme.textSuccess),

    /**
     * Generate the wrapper styles for the mini ReportActionContextMenu.
     */
    getMiniReportActionContextMenuWrapperStyle: (isReportActionItemGrouped: boolean): ViewStyle => ({
        ...(isReportActionItemGrouped ? positioning.tn8 : positioning.tn4),
        ...positioning.r4,
        ...styles.cursorDefault,
        ...styles.userSelectNone,
        overflowAnchor: 'none',
        position: 'absolute',
        zIndex: 8,
    }),

    /**
     * Generate the styles for the ReportActionItem wrapper view.
     */
    getReportActionItemStyle: (isHovered = false, isClickable = false): ViewStyle => ({
        display: 'flex',
        justifyContent: 'space-between',
        backgroundColor: isHovered
            ? theme.hoverComponentBG
            : // Warning: Setting this to a non-transparent color will cause unread indicator to break on Android
              theme.transparent,
        opacity: 1,
        ...(isClickable ? styles.cursorPointer : styles.cursorInitial),
    }),

    /**
     * Determines the theme color for a modal based on the app's background color,
     * the modal's backdrop, and the backdrop's opacity.
     *
     * @param bgColor - theme background color
     * @returns The theme color as an RGB value.
     */
    getThemeBackgroundColor: (bgColor: string): string => {
        const backdropOpacity = variables.overlayOpacity;

        const [backgroundRed, backgroundGreen, backgroundBlue] = extractValuesFromRGB(bgColor) ?? hexadecimalToRGBArray(bgColor) ?? [];
        const [backdropRed, backdropGreen, backdropBlue] = hexadecimalToRGBArray(theme.overlay) ?? [];
        const normalizedBackdropRGB = convertRGBToUnitValues(backdropRed, backdropGreen, backdropBlue);
        const normalizedBackgroundRGB = convertRGBToUnitValues(backgroundRed, backgroundGreen, backgroundBlue);
        const [red, green, blue] = convertRGBAToRGB(normalizedBackdropRGB, normalizedBackgroundRGB, backdropOpacity);
        const themeRGB = convertUnitValuesToRGB(red, green, blue);

        return `rgb(${themeRGB.join(', ')})`;
    },

    getZoomCursorStyle: (isZoomed: boolean, isDragging: boolean): ViewStyle => {
        if (!isZoomed) {
            return styles.cursorZoomIn;
        }

        return isDragging ? styles.cursorGrabbing : styles.cursorZoomOut;
    },

    getSearchTableRowBorderStyle: (isLastItem?: boolean, isSelected?: boolean): ViewStyle => ({
        borderRadius: 0,
        borderBottomWidth: isLastItem ? 0 : 1,
        borderColor: isSelected ? theme.borderSelected : theme.border,
        ...(isLastItem ? styles.tableBottomRadius : {}),
    }),

    getSearchTableGroupRowBorderStyle: (isFirstItem?: boolean, isLastItem?: boolean, isSelected?: boolean): ViewStyle => ({
        borderRadius: 0,
        borderWidth: isFirstItem ? 0 : 1,
        borderColor: theme.transparent,
        borderTopColor: isSelected ? theme.borderSelected : theme.border,

        ...(isLastItem ? styles.tableBottomRadius : {}),
    }),

    getSearchTableRowPressableStyle: (isLastItem?: boolean, isSelected?: boolean, padding?: {vertical?: number; horizontal?: number}): ViewStyle => ({
        minHeight: variables.tableRowHeight,
        borderTopLeftRadius: 0,
        borderTopRightRadius: 0,
        borderBottomLeftRadius: 0,
        borderBottomRightRadius: 0,
        borderBottomWidth: isLastItem ? 0 : 1,
        borderColor: isSelected ? theme.borderSelected : theme.border,
        ...(isLastItem ? styles.tableBottomRadius : {}),
        ...(padding?.vertical !== undefined && {
            paddingVertical: padding.vertical,
        }),
        ...(padding?.horizontal !== undefined && {
            paddingHorizontal: padding.horizontal,
        }),
    }),

    getSelectedBorderBottomStyle: (isSelected?: boolean): ViewStyle => ({
        ...styles.borderBottom,
        borderColor: isSelected ? theme.borderSelected : theme.border,
    }),

    getSelectedBorderRightStyle: (isSelected?: boolean): ViewStyle => ({
        ...styles.borderRight,
        borderColor: isSelected ? theme.borderSelected : theme.border,
    }),

    getSearchRowBackgroundStyle: (isSelected?: boolean): ViewStyle => ({
        backgroundColor: isSelected ? theme.activeComponentBG : theme.highlightBG,
    }),

    /**
     * The color a Search group header shows in its current state, never transparent. Headers that aren't a `ListItemPressable` read it
     * for their avatar ring, so the ring stays the same shade as the header.
     *
     * @param isActive Row is hovered or has keyboard focus.
     */
    getSearchRowStateBackgroundColor: (isSelected: boolean, isActive: boolean, isDisabled: boolean): ColorValue =>
        getItemBackgroundColorStyle(isSelected, isActive, isDisabled, theme.activeComponentBG, theme.hoverComponentBG).backgroundColor ?? theme.highlightBG,

    getReportTableColumnStyles: (columnName: string, options: GetReportTableColumnStylesParams = {}): ViewStyle => {
        const {width, alignment} = getReportTableColumnLayout(styles, columnName, options);
        return {...width, ...getSearchColumnAlignmentStyle(alignment)};
    },

    getReportTableColumnAlignment: (columnName: string): SearchColumnAlignment => getReportTableColumnLayout(styles, columnName).alignment,

    getTextOverflowStyle: (overflow: string): TextStyle => ({
        textOverflow: overflow,
    }),

    /**
     * Returns container styles for showing the icons in MultipleAvatars/SubscriptAvatar
     */
    getContainerStyles: (size: string, isInReportAction = false): ViewStyle[] => {
        let containerStyles: ViewStyle[];

        switch (size) {
            case CONST.AVATAR_SIZE.SMALL:
                containerStyles = [styles.emptyAvatarSmall, styles.emptyAvatarMargin];
                break;
            case CONST.AVATAR_SIZE.X_SMALL:
                containerStyles = [styles.emptyAvatarXSmall, styles.emptyAvatarMarginXSmall];
                break;
            case CONST.AVATAR_SIZE.X_LARGE:
                containerStyles = [styles.emptyAvatarXLarge, styles.emptyAvatarMargin];
                break;
            case CONST.AVATAR_SIZE.XXX_LARGE:
                containerStyles = [styles.emptyAvatarXxxLarge, styles.mb2, styles.mr2];
                break;
            case CONST.AVATAR_SIZE.XXXX_LARGE:
                containerStyles = [styles.emptyAvatarXxxxLarge, styles.mb3, styles.mr3];
                break;
            default:
                containerStyles = [styles.emptyAvatar, isInReportAction ? styles.emptyAvatarMarginChat : styles.emptyAvatarMargin];
        }

        return containerStyles;
    },

    getUpdateRequiredViewStyles: (isSmallScreenWidth: boolean): ViewStyle[] => [
        {
            alignItems: 'center',
            justifyContent: 'center',
            ...(isSmallScreenWidth ? {} : styles.pb40),
        },
    ],

    /**
     * Returns a style that sets the maximum height of the composer based on the number of lines and whether the composer is full size or not.
     */
    getComposerMaxHeightStyle: (maxLines: number | undefined, isComposerFullSize: boolean): TextStyle => {
        if (isComposerFullSize || maxLines == null) {
            return {};
        }

        const composerLineHeight = variables.lineHeightXLarge ?? 0;

        return {
            maxHeight: maxLines * composerLineHeight,
        };
    },

    getFullscreenCenteredContentStyles: () => [StyleSheet.absoluteFill, styles.justifyContentCenter, styles.alignItemsCenter],

    /**
     * Returns the styles for the Tools modal
     */
    getTestToolsModalStyle: (windowWidth: number): ViewStyle[] => [styles.settingsPageBody, styles.p5, {width: windowWidth * 0.9}],

    /**
     * When adding a new prefix character, adjust this method to add expected character width.
     * This is because character width isn't known before it's rendered to the screen, and once it's rendered,
     * it's too late to calculate it's width because the change in padding would cause a visible jump.
     * Some characters are wider than the others when rendered, e.g. '@' vs '#'. Chosen font-family and font-size
     * also have an impact on the width of the character, but as long as there's only one font-family and one font-size,
     * this method will produce reliable results.
     */
    getCharacterPadding: (prefix: string): number => {
        let padding = 0;
        for (const char of prefix.split('')) {
            if (char.match(/[a-z]/i) && char === char.toUpperCase()) {
                padding += 11;
            } else {
                padding += 8;
            }
        }

        return padding;
    },

    // TODO: remove it when we'll implement the callback to handle this toggle in Expensify/Expensify#368335
    getWorkspaceWorkflowsOfflineDescriptionStyle: (descriptionTextStyle: TextStyle | TextStyle[]): StyleProp<TextStyle> => ({
        ...StyleSheet.flatten(descriptionTextStyle),
        opacity: styles.opacitySemiTransparent.opacity,
    }),

    getTripReservationIconContainer: (isSmallIcon: boolean): StyleProp<ViewStyle> => ({
        width: getAvatarSize(isSmallIcon ? CONST.AVATAR_SIZE.SMALL : CONST.AVATAR_SIZE.DEFAULT),
        height: getAvatarSize(isSmallIcon ? CONST.AVATAR_SIZE.SMALL : CONST.AVATAR_SIZE.DEFAULT),
        borderRadius: isSmallIcon ? getAvatarSize(CONST.AVATAR_SIZE.SMALL) : variables.componentBorderRadiusXLarge,
        backgroundColor: theme.border,
        alignItems: 'center',
        justifyContent: 'center',
    }),

    getTaskPreviewIconWrapper: (avatarSize?: AvatarSizeName) => ({
        height: avatarSize ? getAvatarSize(avatarSize) : variables.fontSizeNormalHeight,
        ...styles.justifyContentCenter,
    }),

    getTaskPreviewTitleStyle: (iconHeight: number, isTaskCompleted: boolean): StyleProp<TextStyle> => [
        styles.flex1,
        isTaskCompleted ? [styles.textSupporting, styles.textLineThrough] : [],
        {marginTop: (iconHeight - variables.fontSizeNormalHeight) / 2},
    ],
    getResetStyle: <K extends TextStyle | ViewStyle>(keys: Array<keyof K>) =>
        keys.reduce((styleObj: Nullable<K>, key) => {
            // eslint-disable-next-line no-param-reassign
            styleObj[key] = null;
            return styleObj;
        }, {} as Nullable<K>) as K,
    getFeatureTrainingCarouselDotStyle: (size: number, color: string, isActive: boolean): ViewStyle => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        marginHorizontal: size,
        backgroundColor: color,
        opacity: isActive ? 1 : 0.3,
    }),

    getFeatureTrainingCarouselCloseButtonContainerStyle: (padding: number): ViewStyle => ({
        position: 'absolute',
        top: padding,
        right: padding,
        zIndex: 1,
    }),

    getFeatureTrainingCarouselDotsContainerStyle: (bottomOffset: number): ViewStyle => ({
        bottom: bottomOffset,
    }),

    getScrollableFeatureTrainingModalStyles: (
        insets: EdgeInsets,
        isKeyboardOpen = false,
    ): {
        style?: ViewStyle;
        containerStyle?: ViewStyle;
    } => {
        const {paddingBottom: safeAreaPaddingBottom} = getPlatformSafeAreaPadding(insets);
        // When keyboard is open and we want to disregard safeAreaPaddingBottom.
        const paddingBottom = getCombinedSpacing(styles.pb5.paddingBottom, safeAreaPaddingBottom, !isKeyboardOpen);
        // Forces scroll on modal when keyboard is open and the modal larger than remaining screen height.
        return {
            style: isMobileChrome()
                ? toViewStyle({
                      maxHeight: '100dvh',
                  })
                : {},
            containerStyle: {paddingBottom},
        };
    },

    /**
     * Returns a single crop view style by key. Use this from useAnimatedStyle to avoid building all 14 styles per frame.
     * @param params - Object containing dynamic crop values (same as getCropViewStyles)
     * @param key - Which style to return
     */
    getCropViewStyle: (
        key:
            | 'cornerVisual'
            | 'border'
            | 'cornerTopLeft'
            | 'cornerTopRight'
            | 'cornerBottomLeft'
            | 'cornerBottomRight'
            | 'edgeTop'
            | 'edgeBottom'
            | 'edgeLeft'
            | 'edgeRight'
            | 'overlayTop'
            | 'overlayBottom'
            | 'overlayLeft'
            | 'overlayRight',
        params?: {
            cropX?: number;
            cropY?: number;
            cropWidth?: number;
            cropHeight?: number;
            imageLeft?: number;
            imageTop?: number;
            imgDisplayWidth?: number;
            cropLeft?: number;
            cropRight?: number;
            cropTop?: number;
            cropBottom?: number;
            imageRight?: number;
            imageBottom?: number;
        },
    ) => {
        'worklet';

        const {
            cropX = 0,
            cropY = 0,
            cropWidth = 0,
            cropHeight = 0,
            imageLeft = 0,
            imageTop = 0,
            imgDisplayWidth = 0,
            cropLeft = 0,
            cropRight = 0,
            cropTop = 0,
            cropBottom = 0,
            imageRight = 0,
            imageBottom = 0,
        } = params ?? {};

        switch (key) {
            case 'cornerVisual':
                return {
                    position: 'absolute' as const,
                    left: (variables.cornerTapTargetSize - variables.cornerHandleSize) / 2,
                    top: (variables.cornerTapTargetSize - variables.cornerHandleSize) / 2,
                    width: variables.cornerHandleSize,
                    height: variables.cornerHandleSize,
                    borderRadius: variables.cornerHandleSize / 2,
                    backgroundColor: theme.success,
                };
            case 'border':
                return {
                    ...styles.pAbsolute,
                    left: cropX,
                    top: cropY,
                    width: cropWidth,
                    height: cropHeight,
                    borderWidth: variables.cropBorderWidth,
                    borderColor: theme.success,
                };
            case 'cornerTopLeft':
                return {
                    ...styles.pAbsolute,
                    left: cropX - variables.cornerTapTargetSize / 2,
                    top: cropY - variables.cornerTapTargetSize / 2,
                    width: variables.cornerTapTargetSize,
                    height: variables.cornerTapTargetSize,
                    ...styles.cursorNwseResize,
                };
            case 'cornerTopRight':
                return {
                    ...styles.pAbsolute,
                    left: cropX + cropWidth - variables.cornerTapTargetSize / 2,
                    top: cropY - variables.cornerTapTargetSize / 2,
                    width: variables.cornerTapTargetSize,
                    height: variables.cornerTapTargetSize,
                    ...styles.cursorNeswResize,
                };
            case 'cornerBottomLeft':
                return {
                    ...styles.pAbsolute,
                    left: cropX - variables.cornerTapTargetSize / 2,
                    top: cropY + cropHeight - variables.cornerTapTargetSize / 2,
                    width: variables.cornerTapTargetSize,
                    height: variables.cornerTapTargetSize,
                    ...styles.cursorNeswResize,
                };
            case 'cornerBottomRight':
                return {
                    ...styles.pAbsolute,
                    left: cropX + cropWidth - variables.cornerTapTargetSize / 2,
                    top: cropY + cropHeight - variables.cornerTapTargetSize / 2,
                    width: variables.cornerTapTargetSize,
                    height: variables.cornerTapTargetSize,
                    ...styles.cursorNwseResize,
                };
            case 'edgeTop':
                return {
                    ...styles.pAbsolute,
                    left: cropX,
                    top: cropY - variables.edgeHandleTapTargetThickness / 2,
                    width: cropWidth,
                    height: variables.edgeHandleTapTargetThickness,
                    ...styles.cursorNsResize,
                };
            case 'edgeBottom':
                return {
                    ...styles.pAbsolute,
                    left: cropX,
                    top: cropY + cropHeight - variables.edgeHandleTapTargetThickness / 2,
                    width: cropWidth,
                    height: variables.edgeHandleTapTargetThickness,
                    ...styles.cursorNsResize,
                };
            case 'edgeLeft':
                return {
                    ...styles.pAbsolute,
                    left: cropX - variables.edgeHandleTapTargetThickness / 2,
                    top: cropY,
                    width: variables.edgeHandleTapTargetThickness,
                    height: cropHeight,
                    ...styles.cursorEwResize,
                };
            case 'edgeRight':
                return {
                    ...styles.pAbsolute,
                    left: cropX + cropWidth - variables.edgeHandleTapTargetThickness / 2,
                    top: cropY,
                    width: variables.edgeHandleTapTargetThickness,
                    height: cropHeight,
                    ...styles.cursorEwResize,
                };
            case 'overlayTop':
                return {
                    ...styles.pAbsolute,
                    left: imageLeft,
                    top: imageTop,
                    width: imgDisplayWidth,
                    height: Math.max(0, cropTop - imageTop),
                    backgroundColor: theme.transparentWhite,
                };
            case 'overlayBottom':
                return {
                    ...styles.pAbsolute,
                    left: imageLeft,
                    top: cropBottom,
                    width: imgDisplayWidth,
                    height: Math.max(0, imageBottom - cropBottom),
                    backgroundColor: theme.transparentWhite,
                };
            case 'overlayLeft':
                return {
                    ...styles.pAbsolute,
                    left: imageLeft,
                    top: cropTop,
                    width: Math.max(0, cropLeft - imageLeft),
                    height: cropHeight,
                    backgroundColor: theme.transparentWhite,
                };
            case 'overlayRight':
                return {
                    ...styles.pAbsolute,
                    left: cropRight,
                    top: cropTop,
                    width: Math.max(0, imageRight - cropRight),
                    height: cropHeight,
                    backgroundColor: theme.transparentWhite,
                };
            default:
                return {};
        }
    },

    getTabBarNarrowStyle: (safeAreaPaddingBottom: number, isInLandscapeMode: boolean): ViewStyle => ({
        overflow: 'visible',
        marginTop: -(getFloatingTabBarHeight(isInLandscapeMode) + variables.floatingTabBarBottomInset + safeAreaPaddingBottom),
        paddingBottom: variables.floatingTabBarBottomInset + safeAreaPaddingBottom,
    }),

    getStyleWithEnvSafeAreaPadding: (style: ViewStyle): ViewStyle =>
        toViewStyle({
            ...style,
            paddingLeft: 'env(safe-area-inset-left)',
            paddingRight: 'env(safe-area-inset-right)',
        }),
});

type StyleUtilsType = ReturnType<typeof createStyleUtils>;

export default createStyleUtils;
export type {StyleUtilsType, AvatarShape, GetReportTableColumnStylesParams, AvatarSizeName, SearchColumnAlignment};
