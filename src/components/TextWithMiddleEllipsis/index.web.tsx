import Text from '@components/Text';

import useTextWithMiddleEllipsis from '@hooks/useTextWithMiddleEllipsis';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ComponentRef} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {Text as RNText, StyleProp, TextStyle, ViewStyle} from 'react-native';

import React, {useRef} from 'react';
import {View} from 'react-native';

type TextWithMiddleEllipsisProps = {
    text: string;
    style?: StyleProp<ViewStyle>;
    textStyle?: StyleProp<TextStyle>;

    /** Lets another element point at the text, for example to be described by it */
    nativeID?: string;
};

function TextWithMiddleEllipsis({text, style, textStyle, nativeID}: TextWithMiddleEllipsisProps) {
    const styles = useThemeStyles();

    const ref = useRef<ComponentRef<typeof RNText>>(null);

    const displayText = useTextWithMiddleEllipsis({
        text,
        ref,
    });

    return (
        <View
            style={[style, styles.flexShrink1, styles.textWithMiddleEllipsisContainer]}
            nativeID={nativeID}
        >
            <Text
                style={[textStyle, styles.textWithMiddleEllipsisText]}
                numberOfLines={1}
                ref={ref}
            >
                {displayText}
            </Text>
        </View>
    );
}

export default TextWithMiddleEllipsis;
