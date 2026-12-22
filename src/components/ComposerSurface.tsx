import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ComponentRef, Ref} from 'react';
import type {ViewProps} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import FloatingButtonGlass, {isFloatingButtonGlassAvailable} from './FloatingButtonGlass';

type ComposerSurfaceProps = ViewProps & {
    ref?: Ref<ComponentRef<typeof View>>;
    isFocused?: boolean;
    isExceedingMaxLength?: boolean;
};

function ComposerSurface({isFocused = false, isExceedingMaxLength = false, style, children, ...viewProps}: ComposerSurfaceProps) {
    const styles = useThemeStyles();
    const theme = useTheme();

    return (
        <View
            {...viewProps}
            style={[
                isFocused ? styles.chatItemComposeBoxFocusedColor : styles.chatItemComposeBoxColor,
                styles.flexRow,
                styles.chatItemComposeBox,
                isFloatingButtonGlassAvailable && styles.chatItemComposeBoxGlass,
                style,
                isExceedingMaxLength && styles.borderColorDanger,
            ]}
        >
            <FloatingButtonGlass
                tintColor={theme.componentBG}
                style={styles.chatItemComposeBoxGlass}
                isInteractive={false}
            />
            {children}
        </View>
    );
}

export default ComposerSurface;
