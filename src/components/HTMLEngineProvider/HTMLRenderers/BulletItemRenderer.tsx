import Text from '@components/Text';

import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {fontScale, lineHeightScale} from '@styles/typography';

import CONST from '@src/CONST';

import type {TNode} from '@native-html/render';

import {TNodeChildrenRenderer} from '@native-html/render';
import React from 'react';
import {View} from 'react-native';

function BulletItemRenderer({tnode}: {tnode: TNode}) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const ariaLabel = tnode.attributes?.['aria-label'];

    return (
        <View
            style={[styles.flexRow, styles.w100]}
            dataSet={{[CONST.SELECTION_SCRAPER_LIST_ITEM_ELEMENT]: true}}
        >
            <Text
                style={{color: theme.text, fontSize: fontScale.text, lineHeight: lineHeightScale.text, paddingHorizontal: 8}}
                dataSet={{[CONST.SELECTION_SCRAPER_LIST_ITEM_MARKER_ELEMENT]: true}}
            >
                {CONST.DOT_SEPARATOR}
            </Text>
            <View
                style={styles.flex1}
                accessible={!!ariaLabel}
                accessibilityLabel={ariaLabel}
            >
                <TNodeChildrenRenderer tnode={tnode} />
            </View>
        </View>
    );
}

export default BulletItemRenderer;
