/**
 * Covers the web Apple sign-in button after Apple's script fires `load`, both when the SDK set itself up and when it did not.
 */
import {act, render, screen} from '@testing-library/react-native';

import AppleSignIn from '@components/SignInButtons/AppleSignIn/index.web';

import Log from '@libs/Log';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import {ErrorBoundary} from 'react-error-boundary';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useIsFocused: () => true,
}));

const EMAIL_FIELD = 'email-field';
const APPLE_BUTTON = {id: 'appleid-signin'};

const getAppleScripts = () => document.body.querySelectorAll('script[src*="appleid.auth.js"]');

/** Renders the Apple button next to another sign in method, under an error boundary that stands in for the root one */
function renderSignInForm(onError: (error: unknown) => void) {
    render(
        <ErrorBoundary
            fallback={null}
            onError={onError}
        >
            <View testID={EMAIL_FIELD} />
            <AppleSignIn />
        </ErrorBoundary>,
    );
}

function finishLoadingAppleScript() {
    act(() => {
        for (const script of getAppleScripts()) {
            script.dispatchEvent(new Event('load'));
        }
    });
}

describe('AppleSignIn web', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(() => {
        for (const script of getAppleScripts()) {
            script.remove();
        }
        Reflect.deleteProperty(window, 'AppleID');
        jest.restoreAllMocks();
    });

    it.each([
        ['leaves window.AppleID undefined, like an empty or stubbed response', undefined],
        ['leaves window.AppleID without auth, like a script that fails part way through', {}],
    ])('keeps the other sign in methods usable when the loaded script %s', (_, appleID) => {
        // Given a browser that fires `load` for Apple's script although the SDK did not finish setting itself up
        const onError = jest.fn();
        const logWarn = jest.spyOn(Log, 'warn');
        renderSignInForm(onError);
        Object.assign(window, {AppleID: appleID});

        // When the script reports that it loaded, because that is the only signal the component waits for before it shows the button
        finishLoadingAppleScript();

        // Then nothing reaches the error boundary, because one optional provider must not take down the whole sign in page
        expect(onError).not.toHaveBeenCalled();
        expect(screen.getByTestId(EMAIL_FIELD)).toBeOnTheScreen();

        // Then no Apple button is shown, because nothing would happen when pressing it, and we log how often this happens
        expect(screen.UNSAFE_queryByProps(APPLE_BUTTON)).toBeNull();
        expect(logWarn).toHaveBeenCalledWith(expect.stringContaining('Apple'));
    });

    it('initializes the Apple button once when the SDK is available', () => {
        // Given a healthy browser where Apple's SDK sets itself up, which is what most people have
        const onError = jest.fn();
        const init = jest.fn();
        renderSignInForm(onError);
        Object.assign(window, {AppleID: {auth: {init}}});

        // When the script reports that it loaded, which is the same signal that the broken cases send
        finishLoadingAppleScript();

        // Then the button is mounted and handed to the SDK, so the guard does not hide Apple sign in from healthy browsers
        expect(onError).not.toHaveBeenCalled();
        expect(init).toHaveBeenCalledTimes(1);
        expect(screen.UNSAFE_queryByProps(APPLE_BUTTON)).not.toBeNull();
    });
});
