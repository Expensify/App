import MenuItem from '@components/MenuItem';

import type IconAsset from '@src/types/utils/IconAsset';

import React from 'react';

import FABMenuIconTile from './FABMenuIconTile';
import {useFABMenuItemTile} from './FABMenuItemTileContext';

type FABMenuItemIconProps = {
    /** Icon of the row, also drawn on the tile when the design gives the tile no icon of its own */
    src: IconAsset;
};

/** Icon of a create menu row: the colored tile when the menu shows tiles, otherwise the plain menu icon */
function FABMenuItemIcon({src}: FABMenuItemIconProps) {
    const tile = useFABMenuItemTile();

    if (!tile) {
        return <MenuItem.Icon src={src} />;
    }

    return (
        <FABMenuIconTile
            tile={tile}
            fallbackIcon={src}
        />
    );
}

export default FABMenuItemIcon;
