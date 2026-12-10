import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import type {CustomRendererProps, TPhrasing, TText} from '@native-html/render';

import {TNodeChildrenRenderer} from '@native-html/render';
import React from 'react';
import {StyleSheet} from 'react-native';

function RBRRenderer({tnode, style}: CustomRendererProps<TText | TPhrasing>) {
    const styles = useThemeStyles();
    const htmlAttribs = tnode.attributes;
    const isSmall = htmlAttribs?.issmall !== undefined;
    const shouldShowEllipsis = htmlAttribs?.shouldshowellipsis !== undefined;
    const flattenStyle = StyleSheet.flatten(style);

    return (
        <TNodeChildrenRenderer
            tnode={tnode}
            renderChild={(props) => {
                return (
                    <Text
                        numberOfLines={shouldShowEllipsis ? 1 : 0}
                        ellipsizeMode="tail"
                        key={props.key}
                        style={[styles.textLabelError, styles.badgeDangerText, flattenStyle, isSmall ? styles.textMicro : {}]}
                    >
                        {props.childElement}
                    </Text>
                );
            }}
        />
    );
}

export default RBRRenderer;
