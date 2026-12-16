import Text from '@components/Text';
import TextWithTooltip from '@components/TextWithTooltip';

import useThemeStyles from '@hooks/useThemeStyles';

import type {CustomRendererProps, TPhrasing, TText} from '@native-html/render';

import {TNodeChildrenRenderer} from '@native-html/render';
import React from 'react';
import {StyleSheet} from 'react-native';

import {getTextContent} from './TableRowLink';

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
                const textStyle = [styles.textLabelError, styles.badgeDangerText, flattenStyle, isSmall ? styles.textMicro : {}];
                if (!shouldShowEllipsis) {
                    return (
                        <Text
                            numberOfLines={0}
                            ellipsizeMode="tail"
                            key={props.key}
                            style={textStyle}
                        >
                            {props.childElement}
                        </Text>
                    );
                }

                // The tooltip shows plain text because it can't hold a link. The link in the line stays clickable.
                return (
                    <TextWithTooltip
                        key={props.key}
                        text={getTextContent(props.childTnode)}
                        shouldShowTooltip
                        style={textStyle}
                    >
                        {props.childElement}
                    </TextWithTooltip>
                );
            }}
        />
    );
}

export default RBRRenderer;
