import MenuItemRoot from '@components/MenuItem/layout/MenuItemRoot';
import type {MenuItemRootProps} from '@components/MenuItem/layout/MenuItemRoot';

import useLayoutSpacing from '@hooks/useLayoutSpacing';

import type {ComponentRef, RefObject} from 'react';

import React from 'react';
import {View} from 'react-native';

type MenuItemSectionRootProps = MenuItemRootProps & {
    /** Ref to the bleed wrapper. Use it when a popover needs to anchor on the row. */
    ref?: RefObject<ComponentRef<typeof View> | null>;
};

/** A `MenuItem.Root` that spans the full width of a `Section`, ignoring the section's own horizontal padding */
function MenuItemSectionRoot({children, onPress, linkRoute, isDisabled = false, sentryLabel, testID, accessibilityLabel, shouldBeAccessible, style, ref}: MenuItemSectionRootProps) {
    const {cardEdgeToEdge, cardMenuItemInset} = useLayoutSpacing();
    // Built in one object so TypeScript keeps sentryLabel tied to onPress, which MenuItemRoot requires together.
    const pressProps = onPress ? {onPress, sentryLabel} : {sentryLabel};

    return (
        <View
            ref={ref}
            style={cardEdgeToEdge}
        >
            <MenuItemRoot
                {...pressProps}
                linkRoute={linkRoute}
                isDisabled={isDisabled}
                testID={testID}
                accessibilityLabel={accessibilityLabel}
                shouldBeAccessible={shouldBeAccessible}
                style={style}
            >
                <View style={cardMenuItemInset}>{children}</View>
            </MenuItemRoot>
        </View>
    );
}

export default MenuItemSectionRoot;
