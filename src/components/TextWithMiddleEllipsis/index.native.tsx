import Text from '@components/Text';

import type {StyleProp, TextStyle} from 'react-native';

import React from 'react';

type TextWithMiddleEllipsisProps = {
    text: string;
    style?: StyleProp<TextStyle>;
    textStyle?: StyleProp<TextStyle>;

    /** Lets another element point at the text, for example to be described by it */
    nativeID?: string;
};

function TextWithMiddleEllipsis({text, style, textStyle, nativeID}: TextWithMiddleEllipsisProps) {
    return (
        <Text
            style={[style, textStyle]}
            ellipsizeMode="middle"
            numberOfLines={1}
            nativeID={nativeID}
        >
            {text}
        </Text>
    );
}

export default TextWithMiddleEllipsis;
