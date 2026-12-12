/** Centered, muted subtitle for MFA outcome screens that renders HTML (e.g. links) at its natural text height */
import RenderHTML from '@components/RenderHTML';
import Text from '@components/Text';

import {useMentionedAccountIDToNameMap} from '@hooks/useAccountIDToNameMap';
import useThemeStyles from '@hooks/useThemeStyles';

import Parser from '@libs/Parser';

import type {ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

type HTMLSubtitleProps = {
    /** Subtitle markup, may contain links */
    htmlString?: string;

    style?: ViewStyle;
};

function HTMLSubtitle({htmlString = '', style}: HTMLSubtitleProps) {
    const styles = useThemeStyles();
    const accountIDToName = useMentionedAccountIDToNameMap(htmlString);

    // RenderHTML expands vertically beyond its content height. We render
    // invisible Text to establish natural height, then overlay RenderHTML
    // absolutely positioned to support HTML features (links, formatting).
    return (
        <View>
            <View style={[styles.opacity0, style]}>
                <Text style={[styles.textAlignCenter]}>{Parser.htmlToText(htmlString, {accountIDToName})}</Text>
            </View>
            <View style={[styles.pAbsolute, style]}>
                <RenderHTML html={`<centered-text><muted-text>${htmlString}</muted-text></centered-text>`} />
            </View>
        </View>
    );
}

export default HTMLSubtitle;
