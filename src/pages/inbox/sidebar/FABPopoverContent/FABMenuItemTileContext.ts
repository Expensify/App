/** The colored tile a create menu row draws in place of its icon, or undefined when the row keeps its plain icon. */
import {createContext, useContext} from 'react';

import type {FABMenuIconTile} from './getFABMenuIconTile';

const FABMenuItemTileContext = createContext<FABMenuIconTile | undefined>(undefined);

function useFABMenuItemTile() {
    return useContext(FABMenuItemTileContext);
}

export default FABMenuItemTileContext;
export {useFABMenuItemTile};
