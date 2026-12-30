import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import AddToWalletButton from '@components/AddToWalletButton';
import AddToWalletStatusText from '@components/AddToWalletButton/AddToWalletStatusText';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {createDigitalGoogleWallet} from '@libs/actions/Wallet';
import * as Wallet from '@libs/Wallet/index';
import {handleAddCardToWallet as handleAddCardToGoogleWallet, isCardInWallet as isCardInGoogleWallet} from '@libs/Wallet/index.android';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card} from '@src/types/onyx';

import type {AndroidCardData, CardStatus, IOSAddCardResult} from '@expensify/react-native-wallet';
import type {View as ViewType} from 'react-native';

import {
    addCardToAppleWallet,
    addCardToGoogleWallet,
    getCardStatusByIdentifier,
    getCardStatusBySuffix,
    getSecureWalletInfo,
    listTokens,
    resumeAddCardToGoogleWallet,
} from '@expensify/react-native-wallet';
import React from 'react';
import {AppState} from 'react-native';
import Onyx from 'react-native-onyx';

import {createRandomExpensifyCard} from '../utils/collections/card';
import createMock from '../utils/createMock';

jest.mock('@expensify/react-native-wallet', () => {
    const {View} = jest.requireActual<{View: typeof ViewType}>('react-native');
    return {
        AddToWalletButton: ({onPress}: {onPress: () => void}) => (
            <View
                testID="add-to-wallet-button"
                accessibilityRole="button"
                onTouchEnd={onPress}
            />
        ),
        checkWalletAvailability: jest.fn(() => Promise.resolve(true)),
        getCardStatusByIdentifier: jest.fn(),
        getCardStatusBySuffix: jest.fn(),
        addCardToAppleWallet: jest.fn(),
        addCardToGoogleWallet: jest.fn(),
        getSecureWalletInfo: jest.fn(),
        listTokens: jest.fn(),
        resumeAddCardToGoogleWallet: jest.fn(),
    };
});

jest.mock('@components/ActivityIndicator', () => {
    const {View} = jest.requireActual<{View: typeof ViewType}>('react-native');
    return () => <View testID="add-to-wallet-spinner" />;
});

jest.mock('@libs/actions/Wallet', () => ({issuerEncryptPayloadCallback: jest.fn(), createDigitalGoogleWallet: jest.fn()}));
jest.mock('@libs/actions/PaymentMethods', () => ({getPaymentMethods: jest.fn()}));
const mockExecuteScenario = jest.fn();
jest.mock('@components/MultifactorAuthentication/Context/MultifactorAuthenticationMainContext', () => ({useMultifactorAuthentication: () => ({executeScenario: mockExecuteScenario})}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));

// Render the raw translation keys so assertions don't depend on the copy.
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
    })),
);

const mockGetCardStatus = jest.mocked(getCardStatusByIdentifier);
const mockAddCardToAppleWallet = jest.mocked(addCardToAppleWallet);
const mockGetCardStatusBySuffix = jest.mocked(getCardStatusBySuffix);

const card: Card = {
    ...createRandomExpensifyCard(1234, {state: CONST.EXPENSIFY_CARD.STATE.OPEN}),
    lastFourPAN: '3845',
    token: 'token',
    // eslint-disable-next-line @typescript-eslint/naming-convention
    nameValuePairs: createMock<NonNullable<Card['nameValuePairs']>>({expensifyCard_panReferenceID: 'panReferenceID'}),
};

let addEventListenerSpy: jest.SpiedFunction<typeof AppState.addEventListener>;

function renderCardWalletSection() {
    return render(
        <OnyxListItemProvider>
            <AddToWalletButton
                card={card}
                cardHolderName="Card Holder"
                cardDescription="Expensify Card"
            />
            <AddToWalletStatusText card={card} />
        </OnyxListItemProvider>,
    );
}

/** Simulates the app returning to the foreground, e.g. after the native wallet sheet closes. */
function bringAppToForeground() {
    for (const [event, listener] of addEventListenerSpy.mock.calls) {
        if (event === 'change') {
            listener('active');
        }
    }
}

describe('AddToWalletButton', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        addEventListenerSpy = jest.spyOn(AppState, 'addEventListener');
        await Onyx.clear();

        // These tests cover provisioning and the wallet status, so the user already has the personal details the wallet needs.
        // Without them, tapping the button opens the personal details flow first instead of adding the card.
        await Onyx.set(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {
            legalFirstName: 'Card',
            legalLastName: 'Holder',
            dob: '1990-01-01',
            phoneNumber: '+15555555555',
            addresses: [{street: '123 Main St', city: 'San Francisco', state: 'CA', zip: '94105', country: 'US', current: true}],
        });
    });

    it.each<CardStatus>(['requireActivation', 'pending'])('hides the button and shows the added status when the wallet pass is "%s"', async (status) => {
        // Given a card whose pass is in the wallet but still waits for issuer verification (yellow path / "Verify later")
        mockGetCardStatus.mockResolvedValue(status);

        // When the card page renders
        renderCardWalletSection();

        // Then the user is not offered to add the card again, which would fail with "already in wallet"
        expect(await screen.findByText('cardPage.cardAddedToWallet')).toBeOnTheScreen();
        expect(screen.queryByTestId('add-to-wallet-button')).not.toBeOnTheScreen();
    });

    it('shows the button when the card is not in the wallet', async () => {
        // Given a card that has never been added to the wallet
        mockGetCardStatus.mockResolvedValue('not found');

        // When the card page renders
        renderCardWalletSection();

        // Then the user can add the card
        expect(await screen.findByTestId('add-to-wallet-button')).toBeOnTheScreen();
        expect(screen.queryByText('cardPage.cardAddedToWallet')).not.toBeOnTheScreen();
    });

    it('brings the button back instead of a spinner when the wallet does not report the added card yet', async () => {
        // Given a card that is not in the wallet yet
        mockGetCardStatus.mockResolvedValue('not found');
        let resolveAdd: (result: IOSAddCardResult) => void = () => {};
        mockAddCardToAppleWallet.mockReturnValue(
            new Promise((resolve) => {
                resolveAdd = resolve;
            }),
        );
        renderCardWalletSection();
        expect(await screen.findByTestId('add-to-wallet-button')).toBeOnTheScreen();

        // When the add succeeds but the wallet still reports the card as not found
        fireEvent(screen.getByTestId('add-to-wallet-button'), 'touchEnd');
        expect(screen.getByTestId('add-to-wallet-spinner')).toBeOnTheScreen();
        await act(async () => {
            resolveAdd({status: 'success'});
        });

        // Then the card page does not get stuck on a spinner until it remounts
        expect(screen.queryByTestId('add-to-wallet-spinner')).not.toBeOnTheScreen();
        expect(screen.getByTestId('add-to-wallet-button')).toBeOnTheScreen();
    });

    it.each([
        [[CONST.BETAS.US_GOOGLE_WALLET_UPP], true],
        [[], false],
    ])('passes the US Google Wallet UPP beta (betas %p) to provisioning', async (betas, isUnifiedPushProvisioningEnabled) => {
        // Given the beta that decides whether Google may ask our backend for the Google OPC
        await Onyx.set(ONYXKEYS.BETAS, betas);
        mockGetCardStatus.mockResolvedValue('not found');
        const handleAddCardToWalletSpy = jest.spyOn(Wallet, 'handleAddCardToWallet').mockResolvedValue('canceled');
        renderCardWalletSection();
        expect(await screen.findByTestId('add-to-wallet-button')).toBeOnTheScreen();

        // When the user taps the Add button
        fireEvent(screen.getByTestId('add-to-wallet-button'), 'touchEnd');

        // Then provisioning gets UPP only when the beta is on, so users without it stay on the legacy flow
        await waitFor(() => expect(handleAddCardToWalletSpy).toHaveBeenCalledWith(card, 'Card Holder', 'Expensify Card', {isUnifiedPushProvisioningEnabled}));
        handleAddCardToWalletSpy.mockRestore();
    });

    it.each([
        [[CONST.BETAS.UK_GOOGLE_WALLET_UPP], true],
        [[CONST.BETAS.US_GOOGLE_WALLET_UPP], false],
    ])('passes the UK Google Wallet UPP beta (betas %p) to the MFA scenario of a UK/EU card', async (betas, isUnifiedPushProvisioningEnabled) => {
        // Given a UK/EU card, which goes through MFA first, and the betas of the user
        await Onyx.set(ONYXKEYS.BETAS, betas);
        mockGetCardStatus.mockResolvedValue('not found');
        const ukCard = {...card, nameValuePairs: {...card.nameValuePairs, feedCountry: CONST.COUNTRY.GB}};
        render(
            <OnyxListItemProvider>
                <AddToWalletButton
                    card={ukCard}
                    cardHolderName="Card Holder"
                    cardDescription="Expensify Card"
                />
            </OnyxListItemProvider>,
        );
        expect(await screen.findByTestId('add-to-wallet-button')).toBeOnTheScreen();

        // When the user taps the Add button
        fireEvent(screen.getByTestId('add-to-wallet-button'), 'touchEnd');

        // Then only the UK beta turns on UPP for it, the US beta belongs to the other card program
        expect(mockExecuteScenario).toHaveBeenCalledWith(
            CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.ADD_TO_DIGITAL_WALLET,
            expect.objectContaining({card: ukCard, isUnifiedPushProvisioningEnabled}),
        );
    });

    it('does not flash the Add button after a successful add', async () => {
        // Given a card that is not in the wallet yet
        mockGetCardStatus.mockResolvedValue('not found');
        let resolveAdd: (result: IOSAddCardResult) => void = () => {};
        mockAddCardToAppleWallet.mockReturnValue(
            new Promise((resolve) => {
                resolveAdd = resolve;
            }),
        );
        renderCardWalletSection();
        expect(await screen.findByTestId('add-to-wallet-button')).toBeOnTheScreen();

        // When the add succeeds and the wallet already has the card, without the app returning to the foreground (Android has no screen change after an add)
        fireEvent(screen.getByTestId('add-to-wallet-button'), 'touchEnd');
        mockGetCardStatus.mockResolvedValue('active');
        await act(async () => {
            resolveAdd({status: 'success'});
        });

        // Then the button stays hidden, because the spinner is only cleared once the new wallet status is known
        expect(screen.queryByTestId('add-to-wallet-button')).not.toBeOnTheScreen();
        expect(screen.queryByTestId('add-to-wallet-spinner')).not.toBeOnTheScreen();
    });

    it('shows the added status after a successful add without a focus refresh', async () => {
        // Given a card that is not in the wallet yet
        mockGetCardStatus.mockResolvedValue('not found');
        let resolveAdd: (result: IOSAddCardResult) => void = () => {};
        mockAddCardToAppleWallet.mockReturnValue(
            new Promise((resolve) => {
                resolveAdd = resolve;
            }),
        );
        renderCardWalletSection();
        expect(await screen.findByTestId('add-to-wallet-button')).toBeOnTheScreen();

        // When the add succeeds and the wallet reports the card, with no focus refresh in between
        fireEvent(screen.getByTestId('add-to-wallet-button'), 'touchEnd');
        mockGetCardStatus.mockResolvedValue('active');
        await act(async () => {
            resolveAdd({status: 'success'});
        });

        // Then the status text shows and the button is hidden, without waiting for the app to come back to the foreground
        expect(screen.getByText('cardPage.cardAddedToWallet')).toBeOnTheScreen();
        expect(screen.queryByTestId('add-to-wallet-button')).not.toBeOnTheScreen();
    });

    it('keeps the newest wallet status when an older read resolves last', async () => {
        // Given the card page with a card that is not in the wallet yet
        mockGetCardStatus.mockResolvedValueOnce('not found');
        render(
            <AddToWalletButton
                card={card}
                cardHolderName="Card Holder"
                cardDescription="Expensify Card"
            />,
        );
        expect(await screen.findByTestId('add-to-wallet-button')).toBeOnTheScreen();

        // When a focus refresh starts before the card is added and only resolves after the post-add read
        let resolveStaleRead: (status: CardStatus) => void = () => {};
        mockGetCardStatus.mockReturnValueOnce(
            new Promise((resolve) => {
                resolveStaleRead = resolve;
            }),
        );
        act(() => {
            bringAppToForeground();
        });
        mockAddCardToAppleWallet.mockResolvedValueOnce({status: 'success'});
        mockGetCardStatus.mockResolvedValueOnce('active');
        fireEvent(screen.getByTestId('add-to-wallet-button'), 'touchEnd');
        await waitFor(() => expect(mockGetCardStatus).toHaveBeenCalledTimes(3));
        await act(async () => {
            resolveStaleRead('not found');
        });

        // Then the stale "not found" does not bring the Add button back for a card that is already in the wallet
        expect(screen.queryByTestId('add-to-wallet-button')).not.toBeOnTheScreen();
        expect(screen.queryByTestId('add-to-wallet-spinner')).not.toBeOnTheScreen();
    });

    it('does not leave a spinner on the card page after a successful add that still needs verification', async () => {
        // Given a card that is not in the wallet yet
        mockGetCardStatus.mockResolvedValue('not found');
        let resolveAdd: (result: IOSAddCardResult) => void = () => {};
        mockAddCardToAppleWallet.mockReturnValue(
            new Promise((resolve) => {
                resolveAdd = resolve;
            }),
        );
        renderCardWalletSection();
        expect(await screen.findByTestId('add-to-wallet-button')).toBeOnTheScreen();

        // When the user adds it and picks "Verify later", which the wallet library still reports as a success
        fireEvent(screen.getByTestId('add-to-wallet-button'), 'touchEnd');
        expect(screen.getByTestId('add-to-wallet-spinner')).toBeOnTheScreen();
        mockGetCardStatus.mockResolvedValue('requireActivation');
        await act(async () => {
            resolveAdd({status: 'success'});
        });

        // Then the spinner is gone and the card shows as added instead of offering to add it again
        expect(await screen.findByText('cardPage.cardAddedToWallet')).toBeOnTheScreen();
        expect(screen.queryByTestId('add-to-wallet-spinner')).not.toBeOnTheScreen();
        expect(screen.queryByTestId('add-to-wallet-button')).not.toBeOnTheScreen();
    });
});

describe('Google Wallet on Android', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it.each<[CardStatus, boolean]>([
        ['active', true],
        ['pending', true],
        ['suspended', true],
        ['requireActivation', false],
        ['not found', false],
    ])('isCardInWallet returns %s -> %s', async (status, expected) => {
        // Given a Google Wallet token in the given state
        mockGetCardStatusBySuffix.mockResolvedValue(status);

        // When checking whether the card is in the wallet
        const result = await isCardInGoogleWallet(card);

        // Then a token awaiting identity verification ("requireActivation") keeps the Add button so the user can resume verification
        expect(result).toBe(expected);
    });

    it('resumes verification of the existing token instead of adding the card again', async () => {
        // Given a card whose token is waiting for identity verification after the user backed out of the yellow path
        mockGetCardStatusBySuffix.mockResolvedValue('requireActivation');
        jest.mocked(listTokens).mockResolvedValue([
            {identifier: 'otherToken', lastDigits: '1111', tokenState: 5},
            {identifier: 'pendingToken', lastDigits: '3845', tokenState: 3},
        ]);
        jest.mocked(resumeAddCardToGoogleWallet).mockResolvedValue('success');

        // When the user taps the Add button
        const status = await handleAddCardToGoogleWallet(card, 'Card Holder', 'Expensify Card');

        // Then the existing token is resumed, so no second token gets provisioned for the same card
        expect(status).toBe('success');
        expect(resumeAddCardToGoogleWallet).toHaveBeenCalledWith(expect.objectContaining({tokenReferenceID: 'pendingToken', lastDigits: '3845'}));
        expect(createDigitalGoogleWallet).not.toHaveBeenCalled();
        expect(addCardToGoogleWallet).not.toHaveBeenCalled();
    });

    it('provisions the card when it has no token awaiting verification', async () => {
        // Given a card that is not in Google Wallet
        mockGetCardStatusBySuffix.mockResolvedValue('not found');
        jest.mocked(getSecureWalletInfo).mockResolvedValue({deviceID: 'device', walletAccountID: 'account'});
        jest.mocked(createDigitalGoogleWallet).mockResolvedValue({cardData: createMock<AndroidCardData>({})});
        jest.mocked(addCardToGoogleWallet).mockResolvedValue('success');

        // When the user taps the Add button
        const status = await handleAddCardToGoogleWallet(card, 'Card Holder', 'Expensify Card');

        // Then the regular provisioning flow runs
        expect(status).toBe('success');
        expect(addCardToGoogleWallet).toHaveBeenCalled();
        expect(resumeAddCardToGoogleWallet).not.toHaveBeenCalled();
    });
});
