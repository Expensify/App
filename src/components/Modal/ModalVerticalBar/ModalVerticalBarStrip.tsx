/**
 * The bar of a modal in the vertical bar of a foldable iPhone. UIKit lays out the items of a shown navigation bar in the
 * vertical bar, so this is a native stack of one empty screen, whose bar has no title and no background and only shows the
 * back button.
 *
 * The stack only covers the vertical bar, next to the content rather than around it. A screen mounted outside a React root
 * handles touches itself, which would take them away from the modal's own handler, and its native views take touches
 * wherever they lie, so the content would stop responding under it.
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
    /** What a press on the back button does */
    onBackButtonPress: () => void;
};

function ModalVerticalBarStrip({onBackButtonPress}: ModalVerticalBarStripProps) {
    const styles = useThemeStyles();
    const verticalBarEdge = useVerticalBarEdge();
    const insets = useSafeAreaInsets();

    // The vertical bar takes the side safe area inset of its edge. The bar reaches a little past it, over the edge of the
    // content, so UIKit lays the button out as on a screen.
    const isOnLeftEdge = verticalBarEdge === VERTICAL_BAR_EDGE.LEADING;
    const sideInset = isOnLeftEdge ? insets.left : insets.right;
    // The header takes its button back once the window has no vertical bar, but it does so in an effect, after this render.
    if (verticalBarEdge === VERTICAL_BAR_EDGE.UNSPECIFIED || sideInset <= 0) {
        return null;
    }
    const width = Math.max(sideInset, variables.iosVerticalBarNavigationBarMinWidth);
    const verticalBarStyle = isOnLeftEdge ? {left: 0, width} : {right: 0, width};
    // The native views of the stack take every touch inside it, so the part over the content would stop the content
    // under it from responding. A negative hit slop leaves that part out of the stack's touch area.
    const contentOverlap = width - sideInset;
    const hitSlop = isOnLeftEdge ? {right: -contentOverlap} : {left: -contentOverlap};

    return (
        <ScreenStack
            style={[styles.modalVerticalBar, verticalBarStyle]}
            hitSlop={hitSlop}
        >
            <ScreenStackItem
                screenId="modalVerticalBar"
                // Fully active, i.e. the screen on top: UIKit only lays out the items of a shown navigation bar in the vertical bar.
                activityState={2}
                style={styles.flex1}
                headerConfig={{
                    // With no title the bar has nothing to draw along the top, and a transparent one takes no room.
                    translucent: true,
                    title: '',
                    hideBackButton: true,
                    hideShadow: true,
                    backgroundColor: 'transparent',
                    children: (
                        // The button brings its own glass, so UIKit adds none behind it.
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
