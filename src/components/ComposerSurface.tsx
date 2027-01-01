/** Draws the chat composer and the Home Concierge prompt in Liquid Glass where iOS supports it, and in the solid compose box everywhere else. */
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ComponentRef, Ref} from 'react';
import type {ViewProps} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import FloatingButtonGlass, {isFloatingButtonGlassAvailable} from './FloatingButtonGlass';

type ComposerSurfaceProps = ViewProps & {
    ref?: Ref<ComponentRef<typeof View>>;
};

function ComposerSurface({style, children, ...viewProps}: ComposerSurfaceProps) {
    const styles = useThemeStyles();
    const theme = useTheme();

    return (
        <View
            {...viewProps}
            style={[styles.chatItemComposeBoxColor, styles.flexRow, styles.chatItemComposeBox, isFloatingButtonGlassAvailable && styles.chatItemComposeBoxGlass, style]}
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
