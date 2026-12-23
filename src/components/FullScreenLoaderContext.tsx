import type {ReactNode} from 'react';

import React, {createContext, useContext, useState} from 'react';

import FullScreenLoadingIndicator from './FullscreenLoadingIndicator';

type FullScreenLoaderStateContextType = {
    isLoaderVisible: boolean;
};

type FullScreenLoaderActionsContextType = {
    /**
     * Set the full screen loader visibility.
     */
    setIsLoaderVisible: React.Dispatch<React.SetStateAction<boolean>>;
};

type FullScreenLoaderContextProviderProps = {
    /**
     * The children of the full screen loader context provider.
     */
    children: ReactNode;
};

const defaultActionsContextValue: FullScreenLoaderActionsContextType = {
    setIsLoaderVisible: () => {},
};

const FullScreenLoaderStateContext = createContext<FullScreenLoaderStateContextType>({
    isLoaderVisible: false,
});

const FullScreenLoaderActionsContext = createContext<FullScreenLoaderActionsContextType>(defaultActionsContextValue);

function FullScreenLoaderContextProvider({children}: FullScreenLoaderContextProviderProps) {
    const [isLoaderVisible, setIsLoaderVisible] = useState(false);

    // Because of the React Compiler we don't need to memoize it manually
    // eslint-disable-next-line hosted/jsx-no-constructed-context-values
    const actionsContextValue = {
        setIsLoaderVisible,
    };

    // Because of the React Compiler we don't need to memoize it manually
    // eslint-disable-next-line hosted/jsx-no-constructed-context-values
    const stateContextValue = {isLoaderVisible};

    return (
        <FullScreenLoaderActionsContext.Provider value={actionsContextValue}>
            <FullScreenLoaderStateContext.Provider value={stateContextValue}>
                {children}
                {/* No "Go Back" button: this overlay sits above the current screen, so going back would navigate underneath it without clearing isLoaderVisible. */}
                {isLoaderVisible && <FullScreenLoadingIndicator shouldUseGoBackButton={false} />}
            </FullScreenLoaderStateContext.Provider>
        </FullScreenLoaderActionsContext.Provider>
    );
}

function useFullScreenLoaderState(): FullScreenLoaderStateContextType {
    return useContext(FullScreenLoaderStateContext);
}

function useFullScreenLoaderActions(): FullScreenLoaderActionsContextType {
    return useContext(FullScreenLoaderActionsContext);
}

export default FullScreenLoaderContextProvider;
export {useFullScreenLoaderState, useFullScreenLoaderActions};
