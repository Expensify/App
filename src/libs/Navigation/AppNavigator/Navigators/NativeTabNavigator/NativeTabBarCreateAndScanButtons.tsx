/**
 * The create and scan buttons of the native tab bar, with the menu the create button opens. The buttons float over the
 * content, or sit in the vertical bar of a foldable iPhone. The menu is not a part of either set of buttons, so it stays
 * open when a turn or a fold of the phone swaps one set for the other.
 */
import FloatingCameraButton from '@components/FloatingCameraButton';

import useHasVerticalBar from '@hooks/useHasVerticalBar';
import useThemeStyles from '@hooks/useThemeStyles';

import CreateMenuPopover from '@pages/inbox/sidebar/FABPopoverContent/CreateMenuPopover';
import FABButtons from '@pages/inbox/sidebar/FABPopoverContent/FABButtons';
import useCreateMenuVisibility from '@pages/inbox/sidebar/FABPopoverContent/useCreateMenuVisibility';

import React, {useRef} from 'react';
import {View} from 'react-native';

import useNativeTabBarCreateMenuState from './useNativeTabBarCreateMenuState';
import VerticalBarActionItems from './VerticalBarActionItems';

function NativeTabBarCreateAndScanButtons() {
    const styles = useThemeStyles();
    const isTabBarVertical = useHasVerticalBar();
    const createButtonRef = useRef<HTMLDivElement>(null);
    const {isCreateMenuActive, isCreateMenuVisible, hideCreateMenu, toggleCreateMenu} = useCreateMenuVisibility(useNativeTabBarCreateMenuState());

    return (
        <>
            <CreateMenuPopover
                isVisible={isCreateMenuVisible}
                onClose={hideCreateMenu}
                anchorRef={createButtonRef}
            />
            {/* UIKit draws the create and scan buttons in the vertical bar, where they cover none of the content. */}
            {isTabBarVertical ? (
                <VerticalBarActionItems
                    createButtonRef={createButtonRef}
                    onCreateButtonPress={toggleCreateMenu}
                />
            ) : (
                <>
                    <View style={[styles.navigationTabBarFABItem, styles.ph0, styles.floatingActionButtonPosition]}>
                        <FABButtons
                            isActive={isCreateMenuActive}
                            fabRef={createButtonRef}
                            onPress={toggleCreateMenu}
                        />
                    </View>
                    <FloatingCameraButton />
                </>
            )}
        </>
    );
}

export default NativeTabBarCreateAndScanButtons;
