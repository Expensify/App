import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ComponentRef, ReactNode, Ref} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import Text from './Text';

type WidgetContainerProps = {
    ref?: Ref<ComponentRef<typeof View>>;

    /** The text to display in the title of the widget */
    title?: string;

    /** A custom node rendered in place of the title text. Takes precedence over the `title` prop */
    titleContent?: ReactNode;

    /** The content to display inside the widget container */
    children: ReactNode;

    containerStyles?: StyleProp<ViewStyle>;
    titleRightContent?: ReactNode;
};

function WidgetContainer({ref, children, title, titleContent, containerStyles, titleRightContent}: WidgetContainerProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {values} = useLayoutSpacing();

    return (
        <View
            ref={ref}
            style={[styles.widgetContainer, containerStyles]}
        >
            <View style={styles.getWidgetContainerHeaderStyle(values.cardPadding)}>
                <View style={[styles.flexShrink1, styles.flexGrow1, styles.gap2]}>
                    {titleContent ?? (!!title && <Text style={styles.getWidgetContainerTitleStyle(theme.text)}>{title}</Text>)}
                </View>
                {titleRightContent}
            </View>
            {children}
        </View>
    );
}

export default WidgetContainer;
