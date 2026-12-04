import useThemeStyles from '@hooks/useThemeStyles';

import type {TNode} from 'react-native-render-html';

import React from 'react';
import {View} from 'react-native';
import {TNodeChildrenRenderer} from 'react-native-render-html';

function BulletItemRenderer({tnode}: {tnode: TNode}) {
    const styles = useThemeStyles();

    return (
        <View style={[styles.flexRow, styles.w100]}>
            {/* The bullet is drawn rather than typed, so it is not selected or copied with the item text */}
            <View style={styles.bulletListItemMarker}>
                <View style={styles.bulletListItemDot} />
            </View>
            <View style={styles.flex1}>
                <TNodeChildrenRenderer tnode={tnode} />
            </View>
        </View>
    );
}

export default BulletItemRenderer;
