import {act, render, screen} from '@testing-library/react-native';

import {openClassicSignIn} from '@libs/ClassicSignIn';
import {setHasRadio} from '@libs/NetworkState';

import {SignInPage} from '@pages/signin/SignInPage';

import ONYXKEYS from '@src/ONYXKEYS';

import type {useSyncExternalStore} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

const LOADING_INDICATOR_TEST_ID = 'ClassicSignInLoadingIndicator';

// The state lives in a store, so the screen re-renders when a test changes it
let mockShouldSignInThroughClassic = true;
const mockShouldSignInThroughClassicListeners = new Set<() => void>();
jest.mock('@hooks/useShouldSignInThroughClassic', () => {
    const {useSyncExternalStore: useStore} = jest.requireActual<{useSyncExternalStore: typeof useSyncExternalStore}>('react');
    const subscribe = (listener: () => void) => {
        mockShouldSignInThroughClassicListeners.add(listener);
        return () => mockShouldSignInThroughClassicListeners.delete(listener);
    };
    function useMockShouldSignInThroughClassic() {
        return useStore(subscribe, () => mockShouldSignInThroughClassic);
    }
    return {__esModule: true, default: useMockShouldSignInThroughClassic};
});

function setShouldSignInThroughClassic(shouldSignInThroughClassic: boolean) {
    act(() => {
        mockShouldSignInThroughClassic = shouldSignInThroughClassic;
        for (const listener of mockShouldSignInThroughClassicListeners) {
            listener();
        }
    });
}

function setIsOffline(isOffline: boolean) {
    act(() => setHasRadio(!isOffline));
}

let mockIsSharedProductHost = true;
jest.mock('@libs/ExperienceCookie', () => ({
    isSharedProductHost: () => mockIsSharedProductHost,
}));

const mockWithdrawClassicSignIn = jest.fn();
jest.mock('@libs/ClassicSignIn', () => ({
    openClassicSignIn: jest.fn(() => mockWithdrawClassicSignIn),
}));

// The sign-in form and its layout don't take part in handing the sign-in over to Classic
jest.mock('@pages/signin/SignInPageLayout', () => 'SignInPageLayout');
jest.mock('@pages/signin/LoginForm', () => 'LoginForm');
jest.mock('@components/ColorSchemeWrapper', () => 'ColorSchemeWrapper');
jest.mock('@components/CustomStatusBarAndBackground', () => 'CustomStatusBarAndBackground');

describe('SignInPage on the shared product host', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockShouldSignInThroughClassic = true;
        mockIsSharedProductHost = true;
        setIsOffline(false);
        return Onyx.clear();
    });

    it('opens the Classic sign-in page and shows a loading indicator instead of the form', () => {
        // Given a signed-out user who has to sign in through Classic

        // When the sign-in screen renders
        render(<SignInPage />);

        // Then the Classic sign-in page is requested, and the form the user can't use stays hidden while the browser loads it
        expect(openClassicSignIn).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId(LOADING_INDICATOR_TEST_ID)).toBeOnTheScreen();
    });

    it('waits for the connection before opening the Classic sign-in page', () => {
        // Given an offline browser, which would replace the screen with its own error page
        setIsOffline(true);

        // When the sign-in screen renders
        render(<SignInPage />);

        // Then the screen stays and the Classic sign-in page isn't requested
        expect(openClassicSignIn).not.toHaveBeenCalled();
        expect(screen.queryByTestId(LOADING_INDICATOR_TEST_ID)).toBeNull();

        // When the connection is back
        setIsOffline(false);

        // Then the Classic sign-in page is requested
        expect(openClassicSignIn).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId(LOADING_INDICATOR_TEST_ID)).toBeOnTheScreen();
    });

    it('withdraws the request when a sign-in starts in New Expensify', () => {
        // Given a sign-in screen that requested the Classic sign-in page, which hasn't opened yet
        render(<SignInPage />);
        expect(mockWithdrawClassicSignIn).not.toHaveBeenCalled();

        // When a sign-in starts on this screen
        setShouldSignInThroughClassic(false);

        // Then the request is withdrawn, so the Classic page can't interrupt it later
        expect(mockWithdrawClassicSignIn).toHaveBeenCalledTimes(1);
        expect(screen.queryByTestId(LOADING_INDICATOR_TEST_ID)).toBeNull();
    });

    it('keeps the New Expensify form when signing in happens on this screen', () => {
        // Given a host or a sign-in step that New Expensify handles itself
        mockShouldSignInThroughClassic = false;

        // When the sign-in screen renders
        render(<SignInPage />);

        // Then nothing is requested from Classic
        expect(openClassicSignIn).not.toHaveBeenCalled();
        expect(screen.queryByTestId(LOADING_INDICATOR_TEST_ID)).toBeNull();
    });

    it('keeps the form hidden while a short-lived token finishes the sign-in done on the Classic page', async () => {
        // Given a user who came back from the Classic sign-in page, so the Classic page isn't requested again
        mockShouldSignInThroughClassic = false;
        render(<SignInPage />);
        expect(screen.queryByTestId(LOADING_INDICATOR_TEST_ID)).toBeNull();

        // When the token sign-in is in progress
        await act(async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN, true);
        });

        // Then the loading indicator shows instead of the form
        expect(screen.getByTestId(LOADING_INDICATOR_TEST_ID)).toBeOnTheScreen();
        expect(openClassicSignIn).not.toHaveBeenCalled();
    });

    it('keeps the form hidden while a short-lived token finishes a SAML sign-in started in New Expensify', async () => {
        // Given an account that requires SAML and came back from its identity provider, so its sign-in doesn't go through the Classic page
        mockShouldSignInThroughClassic = false;
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.CREDENTIALS]: {login: 'user@saml.example.com'},
                [ONYXKEYS.ACCOUNT]: {isSAMLRequired: true, isLoading: true, validated: true},
                [ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN]: true,
            });
        });

        // When the screen shows while the token sign-in is in progress
        render(<SignInPage />);

        // Then the loading indicator shows instead of the form
        expect(screen.getByTestId(LOADING_INDICATOR_TEST_ID)).toBeOnTheScreen();
        expect(openClassicSignIn).not.toHaveBeenCalled();
    });

    it('keeps the New Expensify form during a short-lived token sign-in on other hosts', async () => {
        // Given a host where signing in happens in New Expensify
        mockShouldSignInThroughClassic = false;
        mockIsSharedProductHost = false;
        render(<SignInPage />);

        // When a token sign-in is in progress
        await act(async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN, true);
        });

        // Then the screen is the same as before
        expect(screen.queryByTestId(LOADING_INDICATOR_TEST_ID)).toBeNull();
    });
});
