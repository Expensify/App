/** Checks that the web 3DS challenge view reports the end of the challenge only once. */
import {render} from '@testing-library/react-native';

import type * as WebCardAuthenticationView from '@components/CardAuthenticationView';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';

import React from 'react';

const {default: CardAuthenticationView} = jest.requireActual<typeof WebCardAuthenticationView>('../../src/components/CardAuthenticationView/index.web.tsx');

jest.mock('@components/LoadingIndicator', () => () => null);
jest.mock('@hooks/useOnyx', () => () => ['https://hooks.stripe.com/3d_secure_2/hosted?payment_intent=pi_123', {status: 'loaded'}]);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useThemeStyles', () => () => ({flex1: {}}));

const SECURE_ORIGIN = new URL(CONFIG.EXPENSIFY.SECURE_EXPENSIFY_URL).origin;

function postChallengeCompleteMessage() {
    window.dispatchEvent(new MessageEvent('message', {data: CONST.SCA_AUTHENTICATION_COMPLETE, origin: SECURE_ORIGIN}));
}

describe('CardAuthenticationView on web', () => {
    it('reports the end of the challenge once, even when the callback page posts it twice', () => {
        // Given the 3DS challenge is open
        const onAuthenticationComplete = jest.fn();
        const onClose = jest.fn();
        render(
            <CardAuthenticationView
                onAuthenticationComplete={onAuthenticationComplete}
                onClose={onClose}
            />,
        );

        // When the Stripe callback page posts that the challenge ended, and posts it again after it redirects to itself
        postChallengeCompleteMessage();
        postChallengeCompleteMessage();

        // Then the challenge result is verified only once, since a second retry payment verify finds no amount owed and reports the paid bill as failed
        expect(onAuthenticationComplete).toHaveBeenCalledTimes(1);
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
