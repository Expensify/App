/** This provider gives the components of a screen its visibility, as a store they can wait on and as a value for the current render. */
import type {ReactNode} from 'react';

import React, {useEffect, useLayoutEffect, useState} from 'react';

import type {ScreenVisibilityStore} from './ScreenVisibilityContext';

import ScreenVisibilityContext, {ScreenVisibleInRenderContext} from './ScreenVisibilityContext';

type ScreenVisibilityProviderProps = {
    isVisible: boolean;
    children: ReactNode;
};

function createScreenVisibilityStore(isInitiallyVisible: boolean): ScreenVisibilityStore & {setIsVisible: (isVisible: boolean) => void} {
    let isVisible = isInitiallyVisible;
    const listeners = new Set<() => void>();
    return {
        getIsVisible: () => isVisible,
        subscribe: (onChange) => {
            listeners.add(onChange);
            return () => {
                listeners.delete(onChange);
            };
        },
        setIsVisible: (nextIsVisible) => {
            if (nextIsVisible === isVisible) {
                return;
            }
            isVisible = nextIsVisible;
            // Listeners can change subscriptions during notification, so capture the current listeners first.
            for (const listener of Array.from(listeners)) {
                listener();
            }
        },
    };
}

function ScreenVisibilityProvider({isVisible, children}: ScreenVisibilityProviderProps) {
    const [store] = useState(() => createScreenVisibilityStore(isVisible));

    // Hidden is published before the rows' effects run and visible after them, so a row asked to highlight as the screen is covered waits, and one reused as it is uncovered drops its wait first.
    useLayoutEffect(() => {
        if (isVisible) {
            return;
        }
        store.setIsVisible(false);
    }, [store, isVisible]);
    useEffect(() => {
        if (!isVisible) {
            return;
        }
        store.setIsVisible(true);
    }, [store, isVisible]);

    return (
        <ScreenVisibilityContext.Provider value={store}>
            <ScreenVisibleInRenderContext.Provider value={isVisible}>{children}</ScreenVisibleInRenderContext.Provider>
        </ScreenVisibilityContext.Provider>
    );
}

export default ScreenVisibilityProvider;
