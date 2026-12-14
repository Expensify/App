import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import type {TranslationPaths} from '@src/languages/types';

import type {StyleProp, TextStyle, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import BlockingView from './BlockingView';
import ForceFullScreenView from './ForceFullScreenView';

/**
 * Illustrations this view can show. All are requested up front, because the lazy illustrations hook
 * only seeds its asset map once per mount, so a name it wasn't given at mount resolves to PlaceholderIcon.
 */
type FullPageErrorViewIllustration = 'BrokenMagnifyingGlass' | 'FolderSync' | 'ChartSync';

type FullPageErrorViewProps = {
    testID?: string;
    children?: React.ReactNode;

    /** If true, child components are replaced with a blocking "error page" view */
    shouldShow?: boolean;

    /** The title text to be displayed */
    title?: string;

    /** The subtitle text to be displayed */
    subtitle?: string;

    shouldForceFullScreen?: boolean;

    /** The style of the subtitle message */
    subtitleStyle?: StyleProp<TextStyle>;

    containerStyle?: StyleProp<ViewStyle>;

    /** Style of the view around the error, which by default leaves room at the bottom to center it below a page header */
    style?: StyleProp<ViewStyle>;

    /** Translation key for an optional CTA button rendered below the subtitle */
    buttonTranslationKey?: TranslationPaths;

    /** Function to call when pressing the CTA button. The button only renders when this and `buttonTranslationKey` are both provided */
    onButtonPress?: () => void;

    /** Translation key for an optional link rendered below the subtitle */
    linkTranslationKey?: TranslationPaths;

    /** Function to call when pressing the link. Without it the link dismisses the modal */
    onLinkPress?: () => void;

    /** Illustration shown above the title */
    illustration?: FullPageErrorViewIllustration;

    /** Width of the illustration */
    illustrationWidth?: number;

    /** Height of the illustration */
    illustrationHeight?: number;
};

function FullPageErrorView({
    testID,
    children = null,
    shouldShow = false,
    title = '',
    subtitle = '',
    shouldForceFullScreen = false,
    subtitleStyle,
    containerStyle,
    style,
    buttonTranslationKey,
    onButtonPress,
    linkTranslationKey,
    onLinkPress,
    illustration = 'BrokenMagnifyingGlass',
    illustrationWidth = variables.errorPageIconWidth,
    illustrationHeight = variables.errorPageIconHeight,
}: FullPageErrorViewProps) {
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['BrokenMagnifyingGlass', 'FolderSync', 'ChartSync']);

    if (shouldShow) {
        return (
            <ForceFullScreenView shouldForceFullScreen={shouldForceFullScreen}>
                <View
                    style={[styles.flex1, styles.searchBlockingErrorViewContainer, style]}
                    testID={testID}
                >
                    <BlockingView
                        icon={illustrations[illustration]}
                        iconWidth={illustrationWidth}
                        iconHeight={illustrationHeight}
                        title={title}
                        titleStyles={[styles.mt0, styles.mb2]}
                        subtitle={subtitle}
                        subtitleStyle={subtitleStyle}
                        containerStyle={[styles.gap5, containerStyle]}
                        buttonTranslationKey={buttonTranslationKey}
                        onButtonPress={onButtonPress}
                        linkTranslationKey={linkTranslationKey}
                        onLinkPress={onLinkPress}
                    />
                </View>
            </ForceFullScreenView>
        );
    }

    return children;
}

export default FullPageErrorView;
