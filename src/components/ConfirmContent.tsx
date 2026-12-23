import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import type {ButtonVariant} from '@styles/utils/types';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import type IconAsset from '@src/types/utils/IconAsset';

import type {ReactNode} from 'react';
import type {LayoutChangeEvent, StyleProp, TextStyle, ViewStyle} from 'react-native';

import React, {useContext, useState} from 'react';
import {PixelRatio, View} from 'react-native';

import ActivityIndicator from './ActivityIndicator';
import Button from './Button';
import HeaderTitle from './HeaderTitle';
import Icon from './Icon';
import ImageSVG from './ImageSVG';
import ModalContext from './Modal/ModalContext';
import {PressableWithoutFeedback} from './Pressable';
import ScrollView from './ScrollView';
import Text from './Text';
import Tooltip from './Tooltip';

type ConfirmContentProps = {
    /** Title of the modal */
    title: string;

    /** A callback to call when the form has been submitted */
    onConfirm: () => void | Promise<void>;

    /** A callback to call when the form has been closed */
    onCancel?: () => void;

    /** Confirm button text */
    confirmText?: string;

    /** Cancel button text */
    cancelText?: string;

    confirmButtonTestID?: string;
    cancelButtonTestID?: string;

    /** Modal content text/element */
    prompt?: string | ReactNode;

    /** Subtitle shown between the title and the prompt. Stays fixed above the prompt when the prompt is scrollable. */
    subtitle?: string | ReactNode;

    buttonVariant?: ButtonVariant;
    shouldDisableConfirmButtonWhenOffline?: boolean;
    shouldShowCancelButton?: boolean;

    /** Allow Enter to confirm even when the confirm button is not focused. Defaults to true. */
    shouldEnableConfirmShortcut?: boolean;

    /** Icon to display above the title */
    iconSource?: IconAsset;

    /** Fill color for the Icon */
    iconFill?: string | false;

    iconWidth?: number;
    iconHeight?: number;
    shouldCenterIcon?: boolean;

    /** Whether to center the icon / text content */
    shouldCenterContent?: boolean;

    shouldShowDismissIcon?: boolean;
    shouldStackButtons?: boolean;
    shouldReverseStackedButtons?: boolean;
    titleStyles?: StyleProp<TextStyle>;
    titleContainerStyles?: StyleProp<ViewStyle>;

    /** Maximum number of lines before the title truncates. 0 shows the full title */
    numberOfTitleLines?: number;

    promptStyles?: StyleProp<TextStyle>;
    subtitleStyles?: StyleProp<TextStyle>;
    contentStyles?: StyleProp<ViewStyle>;
    iconAdditionalStyles?: StyleProp<ViewStyle>;
    image?: IconAsset;
    imageStyles?: StyleProp<ViewStyle>;
    imageWidth?: number;
    imageHeight?: number;
    shouldFitImageToContainer?: boolean;

    /** Whether the modal is visible */
    isVisible: boolean;

    /** Whether the confirm button is loading */
    isConfirmLoading?: boolean;

    /** Whether the confirm button is disabled */
    isConfirmDisabled?: boolean;

    /** Whether to show a loading indicator next to the title */
    isTitleLoading?: boolean;

    /** Element shown on the right of the title and the subtitle, centered against both */
    titleRightElement?: ReactNode;

    /** Whether the prompt scrolls between the title and the buttons when the modal would be taller than the window (e.g. a long list of items) */
    shouldEnablePromptScroll?: boolean;

    /** Force the confirm button to use the success style even when no cancel button is shown */
    shouldUseSuccessStyleForConfirm?: boolean;
};

function ConfirmContent({
    title,
    onConfirm,
    onCancel = () => {},
    confirmText = '',
    cancelText = '',
    confirmButtonTestID,
    cancelButtonTestID,
    prompt = '',
    subtitle,
    subtitleStyles,
    buttonVariant = CONST.BUTTON_VARIANT.SUCCESS,
    shouldDisableConfirmButtonWhenOffline = false,
    shouldShowCancelButton = false,
    shouldEnableConfirmShortcut = true,
    iconSource,
    iconFill,
    shouldCenterContent = false,
    shouldStackButtons = true,
    titleStyles,
    numberOfTitleLines,
    promptStyles,
    contentStyles,
    iconAdditionalStyles,
    iconWidth = variables.appModalAppIconSize,
    iconHeight = variables.appModalAppIconSize,
    shouldCenterIcon = false,
    shouldShowDismissIcon = false,
    image,
    imageStyles,
    imageWidth,
    imageHeight,
    shouldFitImageToContainer = false,
    titleContainerStyles,
    shouldReverseStackedButtons = false,
    isVisible,
    isConfirmLoading,
    isConfirmDisabled = false,
    isTitleLoading = false,
    titleRightElement,
    shouldEnablePromptScroll = false,
    shouldUseSuccessStyleForConfirm = false,
}: ConfirmContentProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const theme = useTheme();
    const {isOffline} = useNetwork();
    const icons = useMemoizedLazyExpensifyIcons(['Close']);
    const bottomSafeAreaPaddingStyle = useBottomSafeSafeAreaPaddingStyle({addBottomSafeAreaPadding: true});
    const {isContentWrappedInScrollView} = useContext(ModalContext);
    const StyleUtils = useStyleUtils();
    const {windowHeight} = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const [contentHeight, setContentHeight] = useState(0);
    const [promptHeight, setPromptHeight] = useState(0);

    // Nested vertical ScrollViews can't share a drag: iOS keeps it in the inner one, Android gives it to the outer one.
    const shouldScrollPrompt = shouldEnablePromptScroll && !isContentWrappedInScrollView;

    const storeHeight = (event: LayoutChangeEvent, storedHeight: number, setHeight: (height: number) => void) => {
        const measuredHeight = event.nativeEvent.layout.height;
        // For the same content Yoga reports one of two adjacent pixel heights, so a one-pixel change is not a real change
        if (Math.abs(PixelRatio.getPixelSizeForLayoutSize(measuredHeight) - PixelRatio.getPixelSizeForLayoutSize(storedHeight)) <= 1) {
            return;
        }
        setHeight(measuredHeight);
    };

    // The title, the buttons and the margins around them take the same height whatever the prompt's height is, and the prompt gets the rest of the window
    const heightAroundPrompt = contentHeight - promptHeight + 2 * styles.m5.margin;
    const promptMaxHeight = contentHeight ? Math.max(windowHeight - insets.top - heightAroundPrompt, CONST.CONFIRM_CONTENT_MIN_PROMPT_HEIGHT) : undefined;

    const isCentered = shouldCenterContent;

    let confirmButtonVariant: ButtonVariant | undefined;
    if (buttonVariant === CONST.BUTTON_VARIANT.DANGER) {
        confirmButtonVariant = CONST.BUTTON_VARIANT.DANGER;
    } else if ((shouldUseSuccessStyleForConfirm || shouldShowCancelButton) && buttonVariant === CONST.BUTTON_VARIANT.SUCCESS) {
        confirmButtonVariant = CONST.BUTTON_VARIANT.SUCCESS;
    }

    const promptContent = typeof prompt === 'string' ? <Text style={[promptStyles, isCentered ? styles.textAlignCenter : {}]}>{prompt}</Text> : prompt;
    // Rendered outside the (optionally scrollable) prompt so it stays fixed above the prompt.
    let subtitleContent: ReactNode = subtitle;
    if (typeof subtitle === 'string') {
        subtitleContent = <Text style={[styles.mb4, subtitleStyles, isCentered ? styles.textAlignCenter : {}]}>{subtitle}</Text>;
    }

    const titleContent = (
        <View style={[styles.flexRow, isTitleLoading ? styles.justifyContentBetween : {}, styles.alignItemsCenter, isCentered ? {} : styles.mb4, titleContainerStyles]}>
            <HeaderTitle>
                <HeaderTitle.Text
                    style={titleStyles}
                    numberOfLines={numberOfTitleLines}
                >
                    {title}
                </HeaderTitle.Text>
            </HeaderTitle>
            {isTitleLoading && <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.SMALL} />}
        </View>
    );

    return (
        <>
            {!!image && (
                <View style={imageStyles}>
                    <ImageSVG
                        contentFit={shouldFitImageToContainer ? 'cover' : 'contain'}
                        src={image}
                        height={imageHeight ?? CONST.CONFIRM_CONTENT_SVG_SIZE.HEIGHT}
                        width={imageWidth ?? (shouldFitImageToContainer ? '100%' : CONST.CONFIRM_CONTENT_SVG_SIZE.WIDTH)}
                        preserveAspectRatio={shouldFitImageToContainer ? 'xMidYMid slice' : undefined}
                        style={styles.alignSelfCenter}
                    />
                </View>
            )}

            <View
                style={[styles.m5, contentStyles, bottomSafeAreaPaddingStyle]}
                onLayout={shouldScrollPrompt ? (event) => storeHeight(event, contentHeight, setContentHeight) : undefined}
            >
                {shouldShowDismissIcon && (
                    <View style={styles.alignItemsEnd}>
                        <Tooltip text={translate('common.close')}>
                            <PressableWithoutFeedback
                                onPress={onCancel}
                                role={CONST.ROLE.BUTTON}
                                accessibilityLabel={translate('common.close')}
                                sentryLabel={CONST.SENTRY_LABEL.CONFIRM_CONTENT.DISMISS_BUTTON}
                            >
                                <Icon
                                    fill={theme.icon}
                                    src={icons.Close}
                                />
                            </PressableWithoutFeedback>
                        </Tooltip>
                    </View>
                )}
                <View style={isCentered ? [styles.alignItemsCenter, styles.mb6] : []}>
                    {!!iconSource && (
                        <View style={[shouldCenterIcon ? styles.justifyContentCenter : null, styles.flexRow, styles.mb3]}>
                            <Icon
                                src={iconSource}
                                fill={iconFill === false ? undefined : (iconFill ?? theme.icon)}
                                width={iconWidth}
                                height={iconHeight}
                                additionalStyles={iconAdditionalStyles}
                            />
                        </View>
                    )}
                    {titleRightElement ? (
                        <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween, styles.gap3]}>
                            <View style={styles.flex1}>
                                {titleContent}
                                {subtitleContent}
                            </View>
                            {titleRightElement}
                        </View>
                    ) : (
                        <>
                            {titleContent}
                            {subtitleContent}
                        </>
                    )}
                    {shouldScrollPrompt ? (
                        // The ScrollView spans the modal's margins, so the scrollbar sits at the modal's edge and content that reaches the edge isn't clipped
                        <ScrollView
                            style={[!!promptMaxHeight && StyleUtils.getMaximumHeight(promptMaxHeight), styles.mhn5, styles.alignSelfStretch]}
                            contentContainerStyle={styles.ph5}
                            onLayout={(event) => storeHeight(event, promptHeight, setPromptHeight)}
                        >
                            {promptContent}
                        </ScrollView>
                    ) : (
                        promptContent
                    )}
                </View>

                {shouldStackButtons ? (
                    <>
                        {shouldShowCancelButton && shouldReverseStackedButtons && (
                            <Button
                                sentryLabel={CONST.SENTRY_LABEL.CONFIRM_CONTENT.CANCEL_BUTTON}
                                style={[styles.mt4, styles.noSelect]}
                                onPress={onCancel}
                                testID={cancelButtonTestID}
                                size={CONST.BUTTON_SIZE.LARGE}
                            >
                                <Button.Text>{cancelText || translate('common.no')}</Button.Text>
                            </Button>
                        )}
                        <Button
                            variant={confirmButtonVariant}
                            style={shouldReverseStackedButtons ? styles.mt3 : styles.mt4}
                            onPress={onConfirm}
                            testID={confirmButtonTestID}
                            size={CONST.BUTTON_SIZE.LARGE}
                            accessibilityLabel={confirmText || translate('common.yes')}
                            accessibilityState={{busy: !!isConfirmLoading}}
                            isDisabled={(isOffline && shouldDisableConfirmButtonWhenOffline) || isConfirmDisabled}
                            isLoading={isConfirmLoading}
                            sentryLabel={CONST.SENTRY_LABEL.CONFIRM_CONTENT.CONFIRM_BUTTON}
                        >
                            {shouldEnableConfirmShortcut && <Button.KeyboardShortcut isPressOnEnterActive={isVisible} />}
                            <Button.Text>{confirmText || translate('common.yes')}</Button.Text>
                        </Button>
                        {shouldShowCancelButton && !shouldReverseStackedButtons && (
                            <Button
                                sentryLabel={CONST.SENTRY_LABEL.CONFIRM_CONTENT.CANCEL_BUTTON}
                                style={[styles.mt3, styles.noSelect]}
                                onPress={onCancel}
                                testID={cancelButtonTestID}
                                size={CONST.BUTTON_SIZE.LARGE}
                            >
                                <Button.Text>{cancelText || translate('common.no')}</Button.Text>
                            </Button>
                        )}
                    </>
                ) : (
                    <View style={[styles.flexRow, styles.gap4]}>
                        {shouldShowCancelButton && (
                            <Button
                                sentryLabel={CONST.SENTRY_LABEL.CONFIRM_CONTENT.CANCEL_BUTTON}
                                style={[styles.noSelect, styles.flex1]}
                                onPress={onCancel}
                                testID={cancelButtonTestID}
                            >
                                <Button.Text>{cancelText || translate('common.no')}</Button.Text>
                            </Button>
                        )}
                        <Button
                            variant={confirmButtonVariant}
                            style={[styles.flex1]}
                            onPress={onConfirm}
                            testID={confirmButtonTestID}
                            accessibilityState={{busy: !!isConfirmLoading}}
                            isDisabled={(isOffline && shouldDisableConfirmButtonWhenOffline) || isConfirmDisabled}
                            isLoading={isConfirmLoading}
                            sentryLabel={CONST.SENTRY_LABEL.CONFIRM_CONTENT.CONFIRM_BUTTON}
                        >
                            {shouldEnableConfirmShortcut && <Button.KeyboardShortcut isPressOnEnterActive={isVisible} />}
                            <Button.Text>{confirmText || translate('common.yes')}</Button.Text>
                        </Button>
                    </View>
                )}
            </View>
        </>
    );
}

export default ConfirmContent;
