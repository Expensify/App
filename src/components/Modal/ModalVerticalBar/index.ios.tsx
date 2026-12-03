/**
 * Gives a modal a bar of its own in the vertical bar of a foldable iPhone. A modal covers the screen it is shown over and
 * that screen's bar items, so a back button in the modal's header can only move into the vertical bar through a bar that
 * belongs to the modal. UIKit lays out the items of a shown navigation bar in the vertical bar, so the modal gets a native
 * stack of one empty screen, whose bar has no title and no background and only shows the back button.
 *
 * The stack only covers the vertical bar, next to the content rather than around it. A screen mounted outside a React root
 * handles touches itself, which would take them away from the modal's own handler, and its native views take touches
 * wherever they lie, so the content would stop responding under it.
 */
import VerticalBarBackButton from '@components/VerticalBarBackButton';

import useHasVerticalBar from '@hooks/useHasVerticalBar';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import noop from 'lodash/noop';
import React, {useState} from 'react';
import {ScreenStack, ScreenStackHeaderLeftView, ScreenStackItem} from 'react-native-screens';

import type ModalVerticalBarProps from './types';

import ModalVerticalBarContext from './ModalVerticalBarContext';

/** A header in the modal that has a back button. */
type BackButtonOwner = {
    /** What a press on the button does */
    onPress: () => void;
};

function ModalVerticalBar({children, isClosing = false}: ModalVerticalBarProps) {
    const styles = useThemeStyles();
    const hasVerticalBar = useHasVerticalBar();
    const insets = useSafeAreaInsets();
    const [backButtonOwners, setBackButtonOwners] = useState<BackButtonOwner[]>([]);

    const addBackButton = (onPress: () => void) => {
        const owner = {onPress};
        setBackButtonOwners((owners) => [...owners, owner]);
        return () => setBackButtonOwners((owners) => owners.filter((currentOwner) => currentOwner !== owner));
    };
    const contextValue = {addBackButton};

    // The header that came last is the one on top, e.g. a page of a modal that shows one page after another.
    const currentOwner = backButtonOwners.at(-1);
    const [lastOwner, setLastOwner] = useState<BackButtonOwner | undefined>(currentOwner);
    if (currentOwner && currentOwner !== lastOwner) {
        setLastOwner(currentOwner);
    }
    // A closing modal drops its content, and with it the header, at once, but stays over the screen and its bar until the
    // transition ends. The button stays until then, so the vertical bar is never left without one, and a press does
    // nothing, as the header already went back.
    const shownOwner = currentOwner ?? (isClosing ? lastOwner : undefined);
    const onBackButtonPress = currentOwner?.onPress ?? noop;
    // The vertical bar takes the side safe area inset of its edge. The bar reaches a little past it, over the edge of the
    // content, so UIKit lays the button out as on a screen.
    const isOnLeftEdge = insets.left > insets.right;
    const sideInset = isOnLeftEdge ? insets.left : insets.right;
    const width = Math.max(sideInset, variables.iosVerticalBarNavigationBarMinWidth);
    const verticalBarStyle = isOnLeftEdge ? {left: 0, width} : {right: 0, width};
    // In Split View the window leaves the vertical bar out of its safe area, so the modal lays its content over the bar,
    // and its headers keep their own button.
    const hasBar = hasVerticalBar && sideInset > 0;

    return (
        <ModalVerticalBarContext.Provider value={hasBar ? contextValue : undefined}>
            {children}
            {hasBar && !!shownOwner && (
                <ScreenStack style={[styles.modalVerticalBar, verticalBarStyle]}>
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
            )}
        </ModalVerticalBarContext.Provider>
    );
}

export default ModalVerticalBar;
