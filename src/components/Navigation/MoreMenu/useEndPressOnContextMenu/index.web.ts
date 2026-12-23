/**
 * A long press on a link row opens the browser's context menu, which takes the touch over without the row ever getting
 * onPressOut, so the press is ended here instead.
 */
import {useEffect} from 'react';

import type UseEndPressOnContextMenu from './types';

const useEndPressOnContextMenu: UseEndPressOnContextMenu = (isActive, onContextMenu) => {
    useEffect(() => {
        if (!isActive) {
            return;
        }
        document.addEventListener('contextmenu', onContextMenu, true);
        return () => document.removeEventListener('contextmenu', onContextMenu, true);
    }, [isActive, onContextMenu]);
};

export default useEndPressOnContextMenu;
