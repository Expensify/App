/**
 * A modal's bar in the vertical bar: a native stack of one empty screen whose navigation bar shows only the back button,
 * since UIKit puts a shown navigation bar's items in the vertical bar. It covers only the vertical bar, not the content,
 * because its native views would take the content's touches.
 */
import VerticalBarBackButton from '@components/VerticalBarBackButton';

import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useThemeStyles from '@hooks/useThemeStyles';
import useVerticalBarEdge from '@hooks/useVerticalBarEdge';

import variables from '@styles/variables';

import {VERTICAL_BAR_EDGE} from '@expensify/nitro-utils';
import React from 'react';
import {ScreenStack, ScreenStackHeaderLeftView, ScreenStackItem} from 'react-native-screens';

type ModalVerticalBarStripProps = {
    /** Goes back in the header shown on top; does nothing while the modal closes */
    onBackButtonPress: () => void;
};

function ModalVerticalBarStrip({onBackButtonPress}: ModalVerticalBarStripProps) {
    const styles = useThemeStyles();
    const verticalBarEdge = useVerticalBarEdge();
    const insets = useSafeAreaInsets();

    const isOnLeftEdge = verticalBarEdge === VERTICAL_BAR_EDGE.LEADING;
    const sideInset = isOnLeftEdge ? insets.left : insets.right;
    // Without a vertical bar the modal stops offering its bar, but headers only show their own button again in an effect.
    if (verticalBarEdge === VERTICAL_BAR_EDGE.UNSPECIFIED || sideInset <= 0) {
        return null;
    }
    // The bar is a bit wider than the side inset, so UIKit sizes the button as on a screen.
    const width = Math.max(sideInset, variables.iosVerticalBarNavigationBarMinWidth);
    const verticalBarStyle = isOnLeftEdge ? {left: 0, width} : {right: 0, width};
    // Negative hit slop keeps the part over the content from taking its touches.
    const contentOverlap = width - sideInset;
    const hitSlop = isOnLeftEdge ? {right: -contentOverlap} : {left: -contentOverlap};

    return (
        <ScreenStack
            style={[styles.modalVerticalBar, verticalBarStyle]}
            hitSlop={hitSlop}
        >
            <ScreenStackItem
                screenId="modalVerticalBar"
                // On top: UIKit only shows a visible navigation bar's items.
                activityState={2}
                style={styles.flex1}
                headerConfig={{
                    // Untitled and transparent, so it takes no room along the top.
                    translucent: true,
                    title: '',
                    hideBackButton: true,
                    hideShadow: true,
                    backgroundColor: 'transparent',
                    children: (
                        // The button has its own glass.
                        <ScreenStackHeaderLeftView hidesSharedBackground>
                            <VerticalBarBackButton onPress={onBackButtonPress} />
                        </ScreenStackHeaderLeftView>
                    ),
                }}
            >
                {null}
            </ScreenStackItem>
        </ScreenStack>
    );
}

export default ModalVerticalBarStrip;
