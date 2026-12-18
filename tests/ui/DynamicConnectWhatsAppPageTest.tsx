import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import DelegateNoAccessModalProvider from '@components/DelegateNoAccessModalProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import LockedAccountModalProvider from '@components/LockedAccountModalProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as API from '@libs/API';
import {SIDE_EFFECT_REQUEST_COMMANDS} from '@libs/API/types';
import {translate} from '@libs/Localize';
import Navigation from '@libs/Navigation/Navigation';
import openExternalLink from '@libs/openExternalLink';

import DynamicConnectWhatsAppPage from '@pages/settings/Profile/Contacts/DynamicConnectWhatsAppPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type ReactNative from 'react-native';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const MOCK_LIST_PATH = 'settings/profile/contact-methods';

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => MOCK_LIST_PATH));

jest.mock('@libs/openExternalLink', () => jest.fn());

jest.mock('@components/QRCode', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    return ({url}: {url: string}) => ReactMock.createElement(Text, {testID: 'whatsapp-qr-code'}, url);
});

jest.mock('@components/RenderHTML', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    return ({html}: {html: string}) => ReactMock.createElement(Text, null, html.replaceAll(/<[^>]*>/g, ''));
});

jest.mock('@components/ConfirmationPage/primitives/ConfirmationPageIllustration', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {View} = jest.requireActual<typeof ReactNative>('react-native');
    return () => ReactMock.createElement(View, {testID: 'confirmation-illustration'});
});

describe('DynamicConnectWhatsAppPage', () => {
    const makeRequestWithSideEffectsSpy = jest.spyOn(API, 'makeRequestWithSideEffects');

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.SMS_CARD_ALERTS]);
        await Onyx.merge(ONYXKEYS.PENDING_CONTACT_ACTION, {
            validateActionCode: '123456',
            isVerifiedValidateActionCode: true,
        });
        await waitForBatchedUpdates();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    function renderPage() {
        return render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, LockedAccountModalProvider, DelegateNoAccessModalProvider]}>
                <DynamicConnectWhatsAppPage />
            </ComposeProviders>,
        );
    }

    it('walks through disclosure, QR code handoff, and real-time connected confirmation while ignoring stale connections', async () => {
        // Given a stale connected status from an earlier session and a server that returns a fresh WhatsApp connect link
        const staleConnectedAt = 1700000000;
        const freshConnectedAt = 1700000500;
        const futureExpiresAt = Math.floor(Date.now() / 1000) + 600;
        const whatsAppURL = 'https://wa.me/14157797842?text=CONNECT%20ABC123';

        await Onyx.merge(ONYXKEYS.NVP_PRIVATE_WHATSAPP_CONNECT_STATUS, {
            status: CONST.WHATSAPP_CONNECT_STATUS.CONNECTED,
            connectedAt: staleConnectedAt,
        });
        await waitForBatchedUpdates();

        makeRequestWithSideEffectsSpy.mockResolvedValue({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            expiresAt: futureExpiresAt,
            whatsAppURL,
        });

        // When the page renders Step 1 (Disclosure) and the user taps Accept & continue
        renderPage();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.disclosureHeading'))).toBeOnTheScreen();

        fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.acceptAndContinue')));

        // Then CreateWhatsAppConnectCode is called and Step 2 renders the QR code and short link without jumping to success for the stale connection
        await waitFor(() => {
            expect(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.continueHeading'))).toBeOnTheScreen();
        });
        expect(makeRequestWithSideEffectsSpy).toHaveBeenCalledTimes(1);
        expect(makeRequestWithSideEffectsSpy.mock.calls.at(0)?.[0]).toBe(SIDE_EFFECT_REQUEST_COMMANDS.CREATE_WHATSAPP_CONNECT_CODE);
        expect(makeRequestWithSideEffectsSpy.mock.calls.at(0)?.[1]).toEqual({validateCode: '123456'});
        expect(screen.getByTestId('whatsapp-qr-code')).toHaveTextContent(whatsAppURL);
        expect(screen.getByText('wa.me/14157797842')).toBeOnTheScreen();
        expect(screen.queryByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.connectedHeading'))).toBeNull();

        // When the user taps Open WhatsApp
        fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.openWhatsApp')));

        // Then the full pre-filled WhatsApp link is opened externally
        expect(openExternalLink).toHaveBeenCalledWith(whatsAppURL);

        // When Auth pushes a new connected status over Pusher via Onyx
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_PRIVATE_WHATSAPP_CONNECT_STATUS, {
                status: CONST.WHATSAPP_CONNECT_STATUS.CONNECTED,
                connectedAt: freshConnectedAt,
            });
        });
        await waitForBatchedUpdatesWithAct();

        // Then Step 3 (Success) appears and All set! navigates back to Contact methods
        expect(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.connectedHeading'))).toBeOnTheScreen();

        fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.allSet')));
        expect(Navigation.goBack).toHaveBeenCalledWith(MOCK_LIST_PATH);

        // When the user taps Create new code from Step 3
        fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.createNewCode')));

        // Then it restarts the validate-code flow targeting WhatsApp
        expect(Navigation.navigate).toHaveBeenCalledWith(`${MOCK_LIST_PATH}/new/confirm-validate-code?shouldConnectWhatsApp=true`, {forceReplace: true});
    });

    it('shows the expired state and restarts code verification when the connect code expires', async () => {
        // Given fake timers and a connect code that expires in 5 seconds
        jest.useFakeTimers();
        const expiresAt = Math.floor(Date.now() / 1000) + 5;
        makeRequestWithSideEffectsSpy.mockResolvedValue({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            expiresAt,
            whatsAppURL: 'https://wa.me/14157797842?text=CONNECT%20EXP123',
        });

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user mints a code and the expiry time elapses
        fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.acceptAndContinue')));

        await waitFor(() => {
            expect(screen.getByTestId('whatsapp-qr-code')).toBeOnTheScreen();
        });

        act(() => {
            jest.advanceTimersByTime(6000);
        });

        // Then the QR code is replaced with the expired message and a Create new code button
        expect(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.codeExpiredDescription'))).toBeOnTheScreen();
        expect(screen.queryByTestId('whatsapp-qr-code')).toBeNull();

        fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.createNewCode')));
        expect(Navigation.navigate).toHaveBeenCalledWith(`${MOCK_LIST_PATH}/new/confirm-validate-code?shouldConnectWhatsApp=true`, {forceReplace: true});
    });

    it('handles retryable errors, invalid validate codes, and deep-links without a validate code', async () => {
        // Given a retryable server error from CreateWhatsAppConnectCode
        makeRequestWithSideEffectsSpy.mockResolvedValueOnce({
            jsonCode: CONST.JSON_CODE.EXP_ERROR,
            message: 'Unable to mint code right now',
        });

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user taps Accept & continue
        fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.acceptAndContinue')));

        // Then the server error is displayed inline and Accept & continue remains available to retry
        await waitFor(() => {
            expect(screen.getByText('Unable to mint code right now')).toBeOnTheScreen();
        });
        expect(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.acceptAndContinue'))).toBeOnTheScreen();

        // When the server rejects the magic code with INCORRECT_VALIDATE_CODE (451)
        makeRequestWithSideEffectsSpy.mockResolvedValueOnce({
            jsonCode: CONST.JSON_CODE.INCORRECT_VALIDATE_CODE,
        });
        fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.acceptAndContinue')));

        // Then the expired-code error is displayed and the footer switches to Create new code
        await waitFor(() => {
            expect(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.missingValidateCodeError'))).toBeOnTheScreen();
        });
        expect(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.createNewCode'))).toBeOnTheScreen();
    });

    it('renders a neutral Create new code action without an error when deep-linked without a validate code', async () => {
        // Given a user who opens the WhatsApp connect route directly with no stored validateActionCode
        await Onyx.set(ONYXKEYS.PENDING_CONTACT_ACTION, null);
        await waitForBatchedUpdates();

        // When the page renders
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then Create new code is shown without a premature expired-code error message
        expect(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.createNewCode'))).toBeOnTheScreen();
        expect(screen.queryByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.missingValidateCodeError'))).toBeNull();
    });

    it('shows the not-found view when the smsCardAlerts beta is disabled', async () => {
        // Given a user who is not on the smsCardAlerts beta
        await Onyx.set(ONYXKEYS.BETAS, []);
        await waitForBatchedUpdates();

        // When the WhatsApp connect page is rendered
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the disclosure heading is hidden and the back-to-contact-methods fallback is shown
        expect(screen.queryByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.disclosureHeading'))).toBeNull();
        expect(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.goBackContactMethods'))).toBeOnTheScreen();
    });
});
