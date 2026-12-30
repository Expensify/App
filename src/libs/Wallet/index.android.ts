import {createDigitalGoogleWallet, createGoogleOpaquePaymentCard} from '@libs/actions/Wallet';
import {isUkEuExpensifyCard} from '@libs/CardUtils';
import {getErrorMessage} from '@libs/ErrorUtils';
import Log from '@libs/Log';

import CONST from '@src/CONST';
import type {Card} from '@src/types/onyx';

import type {AndroidPaymentCredentialsResponse, AndroidWalletData, CardStatus, onPaymentCredentialsRequestPayload, TokenizationStatus} from '@expensify/react-native-wallet';

import {addCardToGoogleWallet, checkWalletAvailability, getCardStatusBySuffix, getSecureWalletInfo, listTokens, resumeAddCardToGoogleWallet} from '@expensify/react-native-wallet';

import type {AddCardToWalletOptions} from './types';

import isCardStatusInWallet from './isCardStatusInWallet';

// The backend accepts a token requestor ID of up to 15 digits
const TOKEN_REQUESTOR_ID_REGEX = /^\d{1,15}$/;

// Google sends this value for every phone, so only other dropped IDs are worth logging
const PHONE_TOKEN_REQUESTOR_ID = 'androidpay';

/** Google only asks for the Google OPC when isGoogleOpaquePaymentCardSupported is set, so this guards the handler the library requires */
function rejectPaymentCredentials(): Promise<AndroidPaymentCredentialsResponse> {
    return Promise.reject(new Error('Google OPC is not supported for this card'));
}

/** Answers Google's request for the Google OPC with a second CreateDigitalWallet call tied to Google's server session */
function createPaymentCredentialsHandler(card: Card, walletData: AndroidWalletData, signal?: AbortSignal, walletProvisioningToken?: string) {
    // Hermes resolves the first await in an async arrow with destructured params as undefined, so destructure in the body
    return async (request: onPaymentCredentialsRequestPayload): Promise<AndroidPaymentCredentialsResponse> => {
        const {serverSessionId, walletId, stableHardwareId, tokenRequestorId} = request;
        try {
            if (signal?.aborted) {
                throw new Error('Wallet attempt canceled');
            }

            // A partial pair can mix IDs from different devices.
            if (!walletProvisioningToken && !!walletId !== !!stableHardwareId) {
                throw new Error('Google Wallet returned incomplete device IDs');
            }

            // Without target IDs, reuse the first pair. UK/EU tokens are bound to that pair.
            const targetDeviceIDs = !walletProvisioningToken && walletId && stableHardwareId ? {walletAccountID: walletId, deviceID: stableHardwareId} : walletData;
            const isTokenRequestorIDSupported = !!tokenRequestorId && TOKEN_REQUESTOR_ID_REGEX.test(tokenRequestorId);

            // The backend tracks token requestor IDs it can't accept through this log, the ID itself is left out
            if (tokenRequestorId && !isTokenRequestorIDSupported && tokenRequestorId !== PHONE_TOKEN_REQUESTOR_ID) {
                Log.info('[GoogleUPP] Dropped an unsupported tokenRequestorID', false, {length: tokenRequestorId.length});
            }
            const credentials = await createGoogleOpaquePaymentCard({
                cardID: card.cardID,
                serverSessionID: serverSessionId,
                ...(isTokenRequestorIDSupported ? {tokenRequestorID: tokenRequestorId} : {}),
                ...targetDeviceIDs,
                ...(walletProvisioningToken ? {walletProvisioningToken} : {}),
            });
            if (signal?.aborted) {
                throw new Error('Wallet attempt canceled');
            }
            return credentials;
        } catch (error) {
            Log.warn(`createPaymentCredentialsHandler error: ${getErrorMessage(error)}`);
            throw error;
        }
    };
}

function checkIfWalletIsAvailable(): Promise<boolean> {
    return checkWalletAvailability();
}

/** Returns the reference ID of the card's Google Wallet token when it still waits for identity verification (yellow path) */
async function getTokenReferenceIDAwaitingVerification(card: Card): Promise<string | undefined> {
    const lastFourPAN = card.lastFourPAN;
    if (!lastFourPAN) {
        return undefined;
    }
    try {
        const status = await getCardStatusBySuffix(lastFourPAN);
        if (status !== 'requireActivation') {
            return undefined;
        }

        // getCardStatusBySuffix reads the first token matching the suffix, so pick the same one here
        const tokens = await listTokens();
        const matchingTokens = tokens.filter((token) => token.lastDigits === lastFourPAN);

        // Two cards with the same last four digits on one device can't be told apart by suffix, rare enough to only log it
        if (matchingTokens.length > 1) {
            Log.warn(`getTokenReferenceIDAwaitingVerification found ${matchingTokens.length} tokens with the same suffix, resuming the first one`);
        }
        return matchingTokens.at(0)?.identifier;
    } catch (error) {
        Log.warn(`getTokenReferenceIDAwaitingVerification error: ${getErrorMessage(error)}`);
        return undefined;
    }
}

async function handleAddCardToWallet(card: Card, cardHolderName: string, _cardDescription: string, options: AddCardToWalletOptions = {}): Promise<TokenizationStatus> {
    const {authentication, signal, isUnifiedPushProvisioningEnabled = false} = options;
    if (signal?.aborted) {
        return 'canceled';
    }
    const tokenReferenceID = await getTokenReferenceIDAwaitingVerification(card);
    if (signal?.aborted) {
        return 'canceled';
    }

    // Resume verification of the existing token instead of provisioning the card again
    if (tokenReferenceID) {
        return resumeAddCardToGoogleWallet({network: CONST.COMPANY_CARDS.CARD_TYPE.VISA, tokenReferenceID, cardHolderName, lastDigits: card.lastFourPAN});
    }
    const walletData = await getSecureWalletInfo();
    if (signal?.aborted) {
        return 'canceled';
    }
    const isUkEuCard = isUkEuExpensifyCard(card);
    const {cardData, walletProvisioningToken} = await createDigitalGoogleWallet(
        {cardID: card.cardID, cardHolderName, ...walletData},
        authentication,
        isUkEuCard && isUnifiedPushProvisioningEnabled,
    );
    if (signal?.aborted) {
        return 'canceled';
    }

    // A UK/EU card can only answer Google with the token from the verified call, without one it stays on the legacy flow
    const isGoogleOpaquePaymentCardSupported = isUkEuCard ? !!walletProvisioningToken : isUnifiedPushProvisioningEnabled;
    return addCardToGoogleWallet(
        {...cardData, isGoogleOpaquePaymentCardSupported},
        isGoogleOpaquePaymentCardSupported ? createPaymentCredentialsHandler(card, walletData, signal, walletProvisioningToken) : rejectPaymentCredentials,
    );
}

function isCardInWallet(card: Card): Promise<boolean> {
    if (!card.lastFourPAN) {
        return Promise.resolve(false);
    }
    return getCardStatusBySuffix(card.lastFourPAN)
        .then((status: CardStatus) => {
            Log.info(`Card status: ${status}`);

            // A token awaiting identity verification keeps the Add button, which resumes the verification
            return status !== 'requireActivation' && isCardStatusInWallet(status);
        })
        .catch((error) => {
            Log.warn(`getCardTokenStatus error: ${error}`);
            return false;
        });
}

export {handleAddCardToWallet, isCardInWallet, checkIfWalletIsAvailable};
