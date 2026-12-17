import {act, fireEvent, render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Clipboard from '@libs/Clipboard';
import Navigation from '@libs/Navigation/Navigation';

import DynamicTwoFactorAuthPage from '@pages/settings/Security/TwoFactorAuth/DynamicTwoFactorAuthPage';

import {toggleTwoFactorAuth} from '@userActions/Session';
import {getEnteredSecurityCode, quitAndNavigateBack, setCodesAreCopied} from '@userActions/TwoFactorAuthActions';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Account} from '@src/types/onyx';

import type * as ReactNavigationNative from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const RECOVERY_CODES = 'aaaa1111, bbbb2222';

jest.mock('@libs/Clipboard', () => ({__esModule: true, default: {setString: jest.fn()}}));

let mockIsFocused = true;
let mockEnteredSecurityCode: string | undefined;
const mockSecurityCodeListeners = new Set<() => void>();

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native');
    return {
        ...actualNav,
        useIsFocused: () => mockIsFocused,
    };
});

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: jest.fn(),
        goBack: jest.fn(),
        isNavigationReady: jest.fn(() => Promise.resolve()),
        getActiveRoute: jest.fn(() => '/settings/security/two-factor-auth'),
    },
}));

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => 'settings/security'));

jest.mock('@userActions/Session', () => ({
    clearAccountMessages: jest.fn(),
    toggleTwoFactorAuth: jest.fn(),
}));

jest.mock('@userActions/TwoFactorAuthActions', () => ({
    getEnteredSecurityCode: jest.fn(() => mockEnteredSecurityCode),
    isEnteredSecurityCodeRejected: jest.fn(() => false),
    quitAndNavigateBack: jest.fn(),
    setCodesAreCopied: jest.fn(),
    subscribeToEnteredSecurityCode: jest.fn((listener: () => void) => {
        mockSecurityCodeListeners.add(listener);
        return () => mockSecurityCodeListeners.delete(listener);
    }),
}));

jest.mock('@pages/settings/Security/TwoFactorAuth/TwoFactorAuthWrapper', () => {
    function MockTwoFactorAuthWrapper({children}: {children: React.ReactNode}) {
        return children;
    }
    return MockTwoFactorAuthWrapper;
});

jest.mock('@components/RenderHTML', () => {
    function MockRenderHTML() {
        return null;
    }
    return MockRenderHTML;
});

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string) => key),
        numberFormat: jest.fn(),
    })),
);

jest.mock('@hooks/useThemeStyles', () => {
    // Some style entries, such as twoFactorAuthCodesBoxPadding, are functions of layout flags.
    const styleProxy: () => unknown = new Proxy(() => styleProxy, {
        get: () => styleProxy,
    });
    return jest.fn(() => styleProxy);
});

const SECURITY_CODE_ROUTE = 'settings/security/two-factor-auth/security-code';
const PAGE_ROUTE = {key: 'codes-page', name: SCREENS.TWO_FACTOR_AUTH.DYNAMIC_ROOT};
const VERIFY_ROUTE = {key: 'verify-page', name: SCREENS.TWO_FACTOR_AUTH.DYNAMIC_VERIFY};

type StackState = ReactNavigationNative.NavigationState;
type StateCallback = (state: StackState) => ReactNavigationNative.NavigationAction;

function buildStackState(routes: Array<{key: string; name: string}>): StackState {
    return {key: 'two-factor-auth-stack', index: routes.length - 1, routeNames: routes.map((stackRoute) => stackRoute.name), routes, stale: false, type: 'stack'};
}

const mockDispatch = jest.fn<void, [StateCallback]>();
const mockGetState = jest.fn<StackState, []>();

function Page() {
    return (
        <OnyxListItemProvider>
            <DynamicTwoFactorAuthPage
                // @ts-expect-error -- the page only uses `dispatch` and `getState`, so the test passes a partial navigation object
                navigation={{dispatch: mockDispatch, getState: mockGetState}}
                route={PAGE_ROUTE}
            />
        </OnyxListItemProvider>
    );
}

function isStackState(value: unknown): value is StackState {
    return typeof value === 'object' && value !== null && 'routes' in value;
}

/** Applies the state callback the page dispatched to a 2FA stack with this page under the verify page. */
function getStateAfterDispatch(): StackState | undefined {
    const callback = mockDispatch.mock.calls.at(0)?.at(0);
    const payload = callback?.(buildStackState([PAGE_ROUTE, VERIFY_ROUTE])).payload;
    return isStackState(payload) ? payload : undefined;
}

const mockToggleTwoFactorAuth = jest.mocked(toggleTwoFactorAuth);
const mockGoBack = jest.mocked(Navigation.goBack);
const mockNavigate = jest.mocked(Navigation.navigate);

const renderPage = async () => {
    const view = render(<Page />);
    await act(async () => {
        await waitForBatchedUpdates();
    });
    return view;
};

const setFocused = async (view: ReturnType<typeof render>, isFocused: boolean) => {
    mockIsFocused = isFocused;
    view.rerender(<Page />);
    await act(async () => {
        await waitForBatchedUpdates();
    });
};

const updateAccount = async (values: Partial<Account>, shouldReplace = false) => {
    await act(async () => {
        await (shouldReplace ? Onyx.set(ONYXKEYS.ACCOUNT, values) : Onyx.merge(ONYXKEYS.ACCOUNT, values));
        await waitForBatchedUpdates();
    });
};

describe('DynamicTwoFactorAuthPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsFocused = true;
        mockEnteredSecurityCode = undefined;
        mockSecurityCodeListeners.clear();
        mockGetState.mockReturnValue(buildStackState([PAGE_ROUTE, VERIFY_ROUTE]));
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('withholds copied feedback while pending, allows failure retry, and acknowledges only success', async () => {
        // Given a clipboard write whose result is not yet known, after the user entered the security code
        mockEnteredSecurityCode = '123456';
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, recoveryCodes: RECOVERY_CODES});
        const {promise, resolve} = Promise.withResolvers<boolean>();
        jest.mocked(Clipboard.setString).mockReturnValueOnce(promise).mockResolvedValueOnce(true);
        await renderPage();
        const copyLabel = 'twoFactorAuth.copy, twoFactorAuth.stepCodes';

        // When duplicate presses occur during the pending write
        fireEvent.press(screen.getByLabelText(copyLabel));
        fireEvent.press(screen.getByLabelText(copyLabel));

        // Then neither checked feedback nor acknowledgement is shown prematurely
        expect(Clipboard.setString).toHaveBeenCalledTimes(1);
        expect(screen.queryByLabelText('common.copied')).toBeNull();
        expect(setCodesAreCopied).not.toHaveBeenCalled();

        // When the write fails, an immediate retry remains possible
        await act(async () => resolve(false));
        expect(screen.queryByRole('alert')).toBeNull();
        expect(screen.queryByLabelText('common.copied')).toBeNull();
        expect(setCodesAreCopied).not.toHaveBeenCalled();
        fireEvent.press(screen.getByLabelText(copyLabel));
        await act(async () => {
            await waitForBatchedUpdates();
        });

        // Then only the successful retry records acknowledgement and checked feedback
        expect(setCodesAreCopied).toHaveBeenCalledTimes(1);
        expect(screen.getByLabelText('common.copied')).toBeTruthy();
    });

    it('ignores a successful write that completes after leaving and returning to the page', async () => {
        // Given a pending clipboard write for this visit, after the user entered the security code
        mockEnteredSecurityCode = '123456';
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, recoveryCodes: RECOVERY_CODES});
        const {promise, resolve} = Promise.withResolvers<boolean>();
        jest.mocked(Clipboard.setString).mockReturnValueOnce(promise);
        const view = await renderPage();
        fireEvent.press(screen.getByLabelText('twoFactorAuth.copy, twoFactorAuth.stepCodes'));

        // When navigation invalidates that visit before the write completes
        await setFocused(view, false);
        await setFocused(view, true);
        await act(async () => resolve(true));

        // Then old recovery-code writes cannot acknowledge the new visit
        expect(setCodesAreCopied).not.toHaveBeenCalled();
        expect(screen.queryByLabelText('common.copied')).toBeNull();
    });

    it('does not call Toggle again when an unfinished setup already has recovery codes', async () => {
        // Given the user already started setup and scanned the QR code
        await Onyx.merge(ONYXKEYS.ACCOUNT, {
            validated: true,
            requiresTwoFactorAuth: false,
            recoveryCodes: RECOVERY_CODES,
            twoFactorAuthSecretKey: 'ABCDEFGHIJKLMNOP',
        });

        // When they reopen the codes page
        await renderPage();

        // Then the existing codes are reused and EnableTwoFactorAuth is not called
        expect(mockToggleTwoFactorAuth).not.toHaveBeenCalled();
    });

    it('opens the security code step before creating and showing the recovery codes', async () => {
        // Given a validated account starting a fresh 2FA setup, which has not entered the emailed security code
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, requiresTwoFactorAuth: false});
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1});

        // When the setup opens
        const view = await renderPage();

        // Then it opens the security code step in its place, so the URL names the step on screen, and it does not create the
        // secret and recovery codes yet, so the user proves they can read their email first. It only looks for a code the
        // signed-in account entered.
        expect(jest.mocked(getEnteredSecurityCode)).toHaveBeenCalledWith(1);
        expect(mockNavigate).toHaveBeenCalledWith(SECURITY_CODE_ROUTE, {forceReplace: true});
        expect(mockToggleTwoFactorAuth).not.toHaveBeenCalled();
        expect(screen.queryByText('aaaa1111')).toBeNull();

        // When the user enters the code on that step, which opens this page again, and the recovery codes come back
        view.unmount();
        mockNavigate.mockClear();
        mockEnteredSecurityCode = '123456';
        await renderPage();
        await updateAccount({recoveryCodes: RECOVERY_CODES});

        // Then the recovery codes are created and shown
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockToggleTwoFactorAuth).toHaveBeenCalledTimes(1);
        expect(screen.getByText('aaaa1111')).toBeTruthy();
    });

    it('opens the security code step only once it is on top when an unfinished setup has no code', async () => {
        // Given an unfinished setup with recovery codes, whose security code is gone, as after a rejected code, and another
        // 2FA step covers this page
        mockIsFocused = false;
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, requiresTwoFactorAuth: false, recoveryCodes: RECOVERY_CODES});
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1});
        const view = await renderPage();

        // Then it stays where it is, because the step on top decides where the user goes next, and it doesn't show the codes
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(screen.queryByText('aaaa1111')).toBeNull();

        // When the user comes back to it without a code
        await setFocused(view, true);

        // Then it opens the security code step in its place, and reuses the existing recovery codes instead of creating new ones
        expect(mockNavigate).toHaveBeenCalledWith(SECURITY_CODE_ROUTE, {forceReplace: true});
        expect(mockToggleTwoFactorAuth).not.toHaveBeenCalled();
    });

    it('shows the recovery codes when it comes back on top after the security code was entered on another step', async () => {
        // Given an unfinished setup with recovery codes and no security code, as after a reload on the verify step, with the
        // security code step covering this page
        mockIsFocused = false;
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, requiresTwoFactorAuth: false, recoveryCodes: RECOVERY_CODES});
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1});
        const view = await renderPage();

        // When the user enters the code on that step, then goes Back from the verify step to this page
        act(() => {
            mockEnteredSecurityCode = '123456';
            for (const listener of mockSecurityCodeListeners) {
                listener();
            }
        });
        await setFocused(view, true);

        // Then it shows the recovery codes it already has, instead of asking for the security code again
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockToggleTwoFactorAuth).not.toHaveBeenCalled();
        expect(screen.getByText('aaaa1111')).toBeTruthy();
    });

    it('leaves setup when the user comes back to it after the server rejected the security code', async () => {
        // Given the recovery codes were shown after the user entered a security code, and the verify step was opened on top
        mockEnteredSecurityCode = '123456';
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, requiresTwoFactorAuth: false, recoveryCodes: RECOVERY_CODES});
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1});
        const view = await renderPage();
        expect(screen.getByText('aaaa1111')).toBeTruthy();
        await setFocused(view, false);

        // When the server rejects the code, so the security code step replaces the verify step, and browser Back returns here
        act(() => {
            mockEnteredSecurityCode = undefined;
            for (const listener of mockSecurityCodeListeners) {
                listener();
            }
        });
        await setFocused(view, true);

        // Then it leaves setup to the page that opened it, like Back on the security code step, instead of opening that step
        // again and emailing another code
        expect(jest.mocked(quitAndNavigateBack)).toHaveBeenCalledTimes(1);
        expect(jest.mocked(quitAndNavigateBack)).toHaveBeenCalledWith(false, 'settings/security');
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('calls Toggle once for a fresh setup', async () => {
        // Given a validated account with no setup in progress, which has entered the emailed security code
        mockEnteredSecurityCode = '123456';
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, requiresTwoFactorAuth: false});

        // When the codes page opens
        await renderPage();

        // Then EnableTwoFactorAuth is requested exactly once
        expect(mockToggleTwoFactorAuth).toHaveBeenCalledTimes(1);
        expect(mockToggleTwoFactorAuth).toHaveBeenCalledWith(true);
    });

    it('does not call Toggle again when focus flickers before the response arrives', async () => {
        // Given a fresh setup past the security code step, whose EnableTwoFactorAuth request has not returned codes yet
        mockEnteredSecurityCode = '123456';
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, requiresTwoFactorAuth: false});
        const view = await renderPage();
        expect(mockToggleTwoFactorAuth).toHaveBeenCalledTimes(1);

        // When the page loses and regains focus
        await setFocused(view, false);
        await setFocused(view, true);

        // Then a second EnableTwoFactorAuth request is not sent
        expect(mockToggleTwoFactorAuth).toHaveBeenCalledTimes(1);
    });

    it('retries Toggle after a failed request once the page is focused again', async () => {
        // Given a fresh setup past the security code step, whose first EnableTwoFactorAuth request has not returned codes
        mockEnteredSecurityCode = '123456';
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, requiresTwoFactorAuth: false});
        const view = await renderPage();
        expect(mockToggleTwoFactorAuth).toHaveBeenCalledTimes(1);

        // When that request fails, then the page loses and regains focus
        await updateAccount({isLoading: true});
        await updateAccount({isLoading: false});
        await setFocused(view, false);
        await setFocused(view, true);

        // Then the failed request is retried, because the guard resets once loading ends without codes
        expect(mockToggleTwoFactorAuth).toHaveBeenCalledTimes(2);
    });

    it('opens the enabled page when it is opened with 2FA already on', async () => {
        // Given an account that already has 2FA and no setup in progress
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, requiresTwoFactorAuth: true});

        // When the recovery codes page is opened directly
        await renderPage();

        // Then it shows the enabled page in its place, as on main, because there is nothing to set up
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SETTINGS_2FA_ENABLED, {forceReplace: true});
        expect(mockGoBack).not.toHaveBeenCalled();
        expect(mockToggleTwoFactorAuth).not.toHaveBeenCalled();
    });

    it('opens the enabled page when 2FA turns on elsewhere while it is on top and no setup is in progress', async () => {
        // Given the page is open and on top with 2FA off, and the user has not started the download or copy step
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, requiresTwoFactorAuth: false, recoveryCodes: RECOVERY_CODES});
        await renderPage();

        // When 2FA turns on from another device
        await updateAccount({requiresTwoFactorAuth: true});

        // Then it shows the enabled page in its place, as on main, so native and stale local data keep the old behaviour
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SETTINGS_2FA_ENABLED, {forceReplace: true});
        expect(mockGoBack).not.toHaveBeenCalled();
        expect(mockDispatch).not.toHaveBeenCalled();
    });

    it('removes itself from the stack when 2FA gets enabled while it is under the verify page', async () => {
        // Given the page was opened during setup and is now covered by the verify page, as on web where Download codes pushes it
        mockEnteredSecurityCode = '123456';
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, requiresTwoFactorAuth: false, recoveryCodes: RECOVERY_CODES});
        const view = await renderPage();
        await setFocused(view, false);

        // When the user finishes the verify step and 2FA turns on
        await updateAccount({requiresTwoFactorAuth: true, twoFactorAuthSetupInProgress: true});

        // Then it removes only itself from the stack, because the success page reads its back path from the URL that the stack builds
        expect(mockDispatch).toHaveBeenCalledTimes(1);
        expect(getStateAfterDispatch()?.routes).toEqual([VERIFY_ROUTE]);
        expect(getStateAfterDispatch()?.index).toBe(0);
        expect(mockGoBack).not.toHaveBeenCalled();
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockToggleTwoFactorAuth).not.toHaveBeenCalled();
    });

    it('removes itself without other steps when the forced onboarding handoff resets the account', async () => {
        // Given the page was opened during setup and is now covered by the verify page
        mockEnteredSecurityCode = '123456';
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, requiresTwoFactorAuth: false, recoveryCodes: RECOVERY_CODES});
        const view = await renderPage();
        await setFocused(view, false);

        // When the forced onboarding handoff replaces the account data, which drops `validated` and the recovery codes
        await updateAccount({requiresTwoFactorAuth: true, twoFactorAuthSetupInProgress: true, needsTwoFactorAuthSetup: false, isLoading: false}, true);

        // Then it only removes itself, because opening the verify-account step or enabling 2FA again would break the success page
        expect(mockDispatch).toHaveBeenCalledTimes(1);
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockGoBack).not.toHaveBeenCalled();
        expect(mockToggleTwoFactorAuth).not.toHaveBeenCalled();
    });

    it('does nothing while another screen covers it and it is the only page in the 2FA stack', async () => {
        // Given the page is the only page in its stack, and another modal covers it
        mockEnteredSecurityCode = '123456';
        mockGetState.mockReturnValue(buildStackState([PAGE_ROUTE]));
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, requiresTwoFactorAuth: false, recoveryCodes: RECOVERY_CODES});
        const view = await renderPage();
        await setFocused(view, false);

        // When 2FA turns on from another device
        await updateAccount({requiresTwoFactorAuth: true, twoFactorAuthSetupInProgress: true});

        // Then it does not try to remove itself, because a stack without routes is not a valid state, and it does not navigate
        // while it is hidden
        expect(mockDispatch).not.toHaveBeenCalled();
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockGoBack).not.toHaveBeenCalled();
    });

    it('leaves the flow without enabling 2FA again when it is on top with 2FA on and setup still in progress', async () => {
        // Given 2FA is on, the setup is not closed yet, and the recovery codes are gone
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, requiresTwoFactorAuth: true, twoFactorAuthSetupInProgress: true});

        // When the recovery codes page is on top
        await renderPage();

        // Then it leaves the flow and does not send the enable request, because that request would replace the user's recovery codes
        expect(mockGoBack).toHaveBeenCalledTimes(1);
        expect(mockToggleTwoFactorAuth).not.toHaveBeenCalled();
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockDispatch).not.toHaveBeenCalled();
    });
});
