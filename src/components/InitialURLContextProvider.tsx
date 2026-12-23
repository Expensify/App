import CONST from '@src/CONST';

import type {ReactNode} from 'react';

import React, {createContext, useContext, useEffect, useState} from 'react';
import {Linking} from 'react-native';

type InitialUrlStateContextType = {
    initialURL: string | null;
    isLoadingInitialURL: boolean;
    isAuthenticatedAtStartup: boolean;
};

type InitialUrlActionsContextType = {
    setIsAuthenticatedAtStartup: React.Dispatch<React.SetStateAction<boolean>>;
};

const defaultInitialURLActionsContext: InitialUrlActionsContextType = {
    setIsAuthenticatedAtStartup: () => {},
};

/** Initial url that will be opened when NewDot is embedded into Hybrid App. */
const InitialURLStateContext = createContext<InitialUrlStateContextType>({
    initialURL: null,
    isLoadingInitialURL: true,
    isAuthenticatedAtStartup: false,
});

const InitialURLActionsContext = createContext<InitialUrlActionsContextType>(defaultInitialURLActionsContext);

type InitialURLContextProviderProps = {
    /** Children passed to the context provider */
    children: ReactNode;
};

function InitialURLContextProvider({children}: InitialURLContextProviderProps) {
    const [initialURL, setInitialURL] = useState<string | null>(null);
    const [isLoadingInitialURL, setIsLoadingInitialURL] = useState<boolean>(true);
    const [isAuthenticatedAtStartup, setIsAuthenticatedAtStartup] = useState<boolean>(false);

    useEffect(() => {
        // Stop loading after a timeout so isLoadingInitialURL doesn't stay stuck if getInitialURL() never resolves.
        // A URL that resolves later is still saved, because the deep link handling can still open the route it names.
        const timeoutId = setTimeout(() => setIsLoadingInitialURL(false), CONST.TIMING.GET_INITIAL_URL_TIMEOUT);

        Linking.getInitialURL()
            .then((initURL) => {
                if (!initURL) {
                    return;
                }
                setInitialURL(initURL);
            })
            .finally(() => {
                clearTimeout(timeoutId);
                setIsLoadingInitialURL(false);
            });

        return () => clearTimeout(timeoutId);
    }, []);

    // Because of the React Compiler we don't need to memoize it manually
    // eslint-disable-next-line hosted/jsx-no-constructed-context-values
    const stateContextValue = {
        initialURL,
        isLoadingInitialURL,
        isAuthenticatedAtStartup,
    };

    // Because of the React Compiler we don't need to memoize it manually
    // eslint-disable-next-line hosted/jsx-no-constructed-context-values
    const actionsContextValue = {
        setIsAuthenticatedAtStartup,
    };

    return (
        <InitialURLActionsContext.Provider value={actionsContextValue}>
            <InitialURLStateContext.Provider value={stateContextValue}>{children}</InitialURLStateContext.Provider>
        </InitialURLActionsContext.Provider>
    );
}

export default InitialURLContextProvider;

function useInitialURLState() {
    return useContext(InitialURLStateContext);
}

function useInitialURLActions() {
    return useContext(InitialURLActionsContext);
}

export {useInitialURLState, useInitialURLActions};
