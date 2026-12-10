import FloatingCameraButton from '@components/FloatingCameraButton';

import useKeyboardState from '@hooks/useKeyboardState';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import useNativeTabBarCreateMenuState from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeTabBarCreateMenuState';
import {setVerticalBarActionItems} from '@libs/Navigation/verticalBarHost';

import FABButtons from '@pages/inbox/sidebar/FABPopoverContent/FABButtons';

import variables from '@styles/variables';

import type {ParamListBase} from '@react-navigation/native';
import type {NativeStackHeaderItem, NativeStackNavigationProp} from '@react-navigation/native-stack';

import {useNavigation} from '@react-navigation/native';
import React, {useEffect, useEffectEvent, useLayoutEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import type VerticalBarActionItemsProps from './types';

type VerticalBarCreateButtonProps = {
    /** Gets the button, which the create menu gives focus back to when it closes */
    buttonRef: VerticalBarActionItemsProps['createButtonRef'];

    /** Opens the create menu, or closes it while it is open */
    onPress: () => void;
};

/**
 * The create button as an item of the vertical bar. UIKit draws the item outside of the tabs, where the state of the
 * create menu can't be passed down to it, so the button reads it from where the tab bar keeps it.
 */
function VerticalBarCreateButton({buttonRef, onPress}: VerticalBarCreateButtonProps) {
    const styles = useThemeStyles();
    const [isCreateMenuActive] = useNativeTabBarCreateMenuState();

    return (
        <View style={[styles.verticalBarItem, styles.justifyContentCenter]}>
            <FABButtons
                isActive={isCreateMenuActive}
                fabRef={buttonRef}
                onPress={onPress}
                fabStyle={styles.verticalBarItemButton}
            />
        </View>
    );
}

/**
 * The create and scan buttons as bar items of the screen that holds the tabs. On a foldable iPhone UIKit lays the items of
 * a navigation bar out in the vertical bar, next to the status items and the tab bar. The floating buttons would cover
 * the content instead, so this component moves them there while the tab bar is a column.
 */
function VerticalBarActionItems({createButtonRef, onCreateButtonPress}: VerticalBarActionItemsProps) {
    // This renders inside the tab navigator, so it gets the navigation of the root stack screen that holds the tabs.
    // The bar items go on that screen's native bar, the one UIKit moves into the vertical bar.
    const navigation = useNavigation<NativeStackNavigationProp<ParamListBase>>();
    const styles = useThemeStyles();
    const {windowWidth, windowHeight} = useWindowDimensions();
    // UIKit never drops an item, so in a bar too short for all of them it draws the last over the tab bar. The bar of a
    // phone folded in landscape has room for one item above the tab bar. The create button is the one that stays.
    const hasRoomForScanItem = windowHeight >= variables.iosVerticalBarSeveralItemsMinHeight;
    const {isKeyboardActive} = useKeyboardState();
    // A keyboard takes the lower part of the bar. When the buttons no longer fit above it, UIKit puts a "more" button in
    // their place, which does nothing on a press, as its menu has no entry for a custom view. Only the bar of a phone folded
    // in portrait, the one tall window with a vertical bar, is short enough for that, and the create button alone still
    // fits there, so the scan button leaves the bar while a keyboard is open.
    const isBarShortOfRoomForKeyboard = windowHeight > windowWidth;
    const shouldShowScanItem = hasRoomForScanItem && !(isBarShortOfRoomForKeyboard && isKeyboardActive);
    // Whether the screen with the tabs is on top and no screen moves over it or away from it.
    const [isSettledOnTop, setIsSettledOnTop] = useState(() => navigation.isFocused());
    // Whether a screen pushed over the tabs covers them, so they settle only once it has animated away. A transparent
    // modal is presented over the tabs without a transition of their screen, so they settle as soon as it closes.
    const isCoveredByPushedScreenRef = useRef(false);
    useEffect(() => {
        const removeTransitionStartListener = navigation.addListener('transitionStart', (event) => {
            if (!event.data.closing) {
                return;
            }
            isCoveredByPushedScreenRef.current = true;
            setIsSettledOnTop(false);
        });
        const removeTransitionEndListener = navigation.addListener('transitionEnd', (event) => {
            if (event.data.closing) {
                return;
            }
            isCoveredByPushedScreenRef.current = false;
            setIsSettledOnTop(true);
        });
        const removeFocusListener = navigation.addListener('focus', () => {
            if (isCoveredByPushedScreenRef.current) {
                return;
            }
            setIsSettledOnTop(true);
        });
        return () => {
            removeTransitionStartListener();
            removeTransitionEndListener();
            removeFocusListener();
        };
    }, [navigation]);
    // The handler gets a new identity on every render. Read through an effect event, a press runs the latest one without
    // the items being set again, which would make UIKit lay them out again.
    const pressCreateButton = useEffectEvent(onCreateButtonPress);

    useLayoutEffect(() => {
        // The items are the floating buttons themselves, so they look and react to a press as they do over the content.
        // The buttons bring their own glass. When a screen over the tabs opens or closes, UIKit morphs the bar's items
        // with their glass only if one of them has glass UIKit draws. Otherwise it fades them, and the buttons' own glass
        // shows only once the fade ends, over bare icons. So UIKit draws its glass behind the create button while the
        // tabs are covered or moving. Once the tabs settle on top, UIKit's glass is hidden again. Otherwise it would darken
        // the button's edge and bulge when a press on the open create menu lands over the button.
        const createItem: NativeStackHeaderItem = {
            type: 'custom',
            element: (
                <VerticalBarCreateButton
                    buttonRef={createButtonRef}
                    onPress={() => pressCreateButton()}
                />
            ),
            hidesSharedBackground: isSettledOnTop,
        };
        const scanItem: NativeStackHeaderItem = {
            type: 'custom',
            element: (
                <FloatingCameraButton
                    style={styles.verticalBarItem}
                    buttonStyle={styles.verticalBarItemButton}
                />
            ),
            hidesSharedBackground: true,
        };
        // UIKit stacks the items from the top of the bar, so scan goes over create as it does when they float.
        setVerticalBarActionItems(navigation, shouldShowScanItem ? [scanItem, createItem] : [createItem]);
        // This unmounts when the tab bar stops being a column or hides, and the floating buttons take over then.
        return () => setVerticalBarActionItems(navigation, undefined);
    }, [navigation, createButtonRef, styles.verticalBarItem, styles.verticalBarItemButton, shouldShowScanItem, isSettledOnTop]);

    return null;
}

export default VerticalBarActionItems;
