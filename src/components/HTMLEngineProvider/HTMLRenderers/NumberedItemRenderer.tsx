import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {TNode} from '@native-html/render';

import {TNodeChildrenRenderer} from '@native-html/render';
import React from 'react';
import {View} from 'react-native';

type NumberedItemRendererProps = {tnode: TNode; index: number};

function NumberedItemRenderer({tnode, index}: NumberedItemRendererProps) {
    const styles = useThemeStyles();

    return (
        <View
            style={[styles.flexRow, styles.w100]}
            dataSet={{[CONST.SELECTION_SCRAPER_LIST_ITEM_ELEMENT]: true}}
        >
            <Text
                style={styles.numberedListItemMarker}
                dataSet={{[CONST.SELECTION_SCRAPER_LIST_ITEM_MARKER_ELEMENT]: true}}
            >
                {`${index}.`}
            </Text>
            <View style={styles.flex1}>
                <TNodeChildrenRenderer tnode={tnode} />
            </View>
        </View>
    );
}

export default NumberedItemRenderer;
