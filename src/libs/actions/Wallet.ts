import * as API from '@libs/API';
import type {AcceptWalletTermsParams, AnswerQuestionsForWalletParams, CreateDigitalWalletParams, UpdatePersonalDetailsForWalletParams, VerifyIdentityParams} from '@libs/API/parameters';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import Log from '@libs/Log';
import {isHttpSuccess, parseHttpResponse} from '@libs/MultifactorAuthentication/shared/helpers';
import type {WalletAuthentication} from '@libs/Wallet/types';
import WalletProvisioningError from '@libs/Wallet/WalletProvisioningError';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ProvisioningCardData, WalletAdditionalQuestionDetails} from '@src/types/onyx';

import type {AndroidCardData, AndroidPaymentCredentialsResponse, IOSEncryptPayload} from '@expensify/react-native-wallet';
import type {OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

import pkg from '../../../package.json';

type WalletQuestionAnswer = {
    question: string;
    answer: string;
};

/**
 * Fetch and save locally the Onfido SDK token and applicantID
 * - The sdkToken is used to initialize the Onfido SDK client
 * - The applicantID is combined with the data returned from the Onfido SDK as we need both to create an
 *   identity check. Note: This happens in Web-Secure when we call Activate_Wallet during the OnfidoStep.
 */
function openOnfidoFlow() {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.RAM_ONLY_WALLET_ONFIDO>> = [
        {
            // Use Onyx.set() since we are resetting the Onfido flow completely.
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.RAM_ONLY_WALLET_ONFIDO,
            value: {
                isLoading: true,
            },
        },
    ];

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.RAM_ONLY_WALLET_ONFIDO>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.RAM_ONLY_WALLET_ONFIDO,
            value: {
                isLoading: false,
            },
        },
    ];

    API.read(READ_COMMANDS.OPEN_ONFIDO_FLOW, null, {optimisticData, finallyData});
}

function setAdditionalDetailsQuestions(questions: WalletAdditionalQuestionDetails[] | null, idNumber?: string) {
    Onyx.merge(ONYXKEYS.WALLET_ADDITIONAL_DETAILS, {questions, idNumber});
}

/**
 * Save the source that triggered the KYC wall and optionally the chat report ID associated with the IOU
 */
function setKYCWallSource(source?: ValueOf<typeof CONST.KYC_WALL_SOURCE>, chatReportID = '') {
    Onyx.merge(ONYXKEYS.WALLET_TERMS, {source, chatReportID});
}

/**
 * Validates a user's provided details against a series of checks
 */
function updatePersonalDetails(personalDetails: UpdatePersonalDetailsForWalletParams) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.WALLET_ADDITIONAL_DETAILS | typeof ONYXKEYS.WALLET_ADDITIONAL_DETAILS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.WALLET_ADDITIONAL_DETAILS,
            value: {
                isLoading: true,
                errors: null,
                errorFields: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.WALLET_ADDITIONAL_DETAILS,
            value: {
                errorCode: null,
                errors: null,
            },
        },
    ];

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.WALLET_ADDITIONAL_DETAILS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.WALLET_ADDITIONAL_DETAILS,
            value: {
                isLoading: false,
            },
        },
    ];

    API.write(WRITE_COMMANDS.UPDATE_PERSONAL_DETAILS_FOR_WALLET, personalDetails, {
        optimisticData,
        finallyData,
    });
}

/**
 * Creates an identity check by calling Onfido's API with data returned from the SDK
 *
 * The API will always return the updated userWallet in the response as a convenience so we can avoid an additional
 * API request to fetch the userWallet after we call VerifyIdentity
 */
function verifyIdentity(parameters: VerifyIdentityParams) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.RAM_ONLY_WALLET_ONFIDO | typeof ONYXKEYS.USER_WALLET>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.RAM_ONLY_WALLET_ONFIDO,
            value: {
                isLoading: true,
                errors: null,
                fixableErrors: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.USER_WALLET,
            value: {
                shouldShowFailedKYC: false,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.RAM_ONLY_WALLET_ONFIDO>> = [
        {
            // A completed session must not start again while either verification page waits for navigation.
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.RAM_ONLY_WALLET_ONFIDO,
            value: {
                isLoading: false,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.RAM_ONLY_WALLET_ONFIDO>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.RAM_ONLY_WALLET_ONFIDO,
            value: {
                isLoading: false,
                hasAcceptedPrivacyPolicy: false,
            },
        },
    ];
    API.write(WRITE_COMMANDS.VERIFY_IDENTITY, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

/**
 * Complete the "Accept Terms" step of the wallet activation flow.
 *
 * @param parameters.chatReportID When accepting the terms of wallet to pay an IOU, indicates the parent chat ID of the IOU
 */
function acceptWalletTerms(parameters: AcceptWalletTermsParams) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.WALLET_TERMS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.WALLET_TERMS,
            value: {
                isLoading: true,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.WALLET_TERMS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.WALLET_TERMS,
            value: {
                errors: null,
                isLoading: false,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.USER_WALLET | typeof ONYXKEYS.WALLET_TERMS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.USER_WALLET,
            value: {
                isPendingOnfidoResult: null,
                shouldShowFailedKYC: true,
                hasFailedOnfido: true,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.WALLET_TERMS,
            value: {
                isLoading: false,
            },
        },
    ];

    const requestParams: AcceptWalletTermsParams = {hasAcceptedTerms: parameters.hasAcceptedTerms, reportID: parameters.reportID};

    API.write(WRITE_COMMANDS.ACCEPT_WALLET_TERMS, requestParams, {optimisticData, successData, failureData});
}

/**
 * Fetches data when the user opens the InitialSettingsPage
 */
function openInitialSettingsPage() {
    API.read(READ_COMMANDS.OPEN_INITIAL_SETTINGS_PAGE, null);
}

/**
 * Fetches data when the user opens the EnablePaymentsPage
 */
function openEnablePaymentsPage() {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.USER_WALLET>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.USER_WALLET,
            value: {
                isLoading: true,
            },
        },
    ];

    // Only mark wallet data as fresh when the read succeeds, otherwise a transient API failure
    // would suppress refetching for the rest of the session.
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.RAM_ONLY_HAS_FRESH_WALLET_DATA>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.RAM_ONLY_HAS_FRESH_WALLET_DATA,
            value: true,
        },
    ];

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.USER_WALLET>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.USER_WALLET,
            value: {
                isLoading: false,
            },
        },
    ];

    API.read(READ_COMMANDS.OPEN_ENABLE_PAYMENTS_PAGE, null, {optimisticData, successData, finallyData});
}

function updateCurrentStep(currentStep: ValueOf<typeof CONST.WALLET.STEP> | null) {
    Onyx.merge(ONYXKEYS.USER_WALLET, {currentStep});
}

function answerQuestionsForWallet(answers: WalletQuestionAnswer[], idNumber: string) {
    const idologyAnswers = JSON.stringify(answers);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.WALLET_ADDITIONAL_DETAILS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.WALLET_ADDITIONAL_DETAILS,
            value: {
                isLoading: true,
            },
        },
    ];

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.FORMS.WALLET_ADDITIONAL_DETAILS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.WALLET_ADDITIONAL_DETAILS,
            value: {
                isLoading: false,
            },
        },
    ];

    const requestParams: AnswerQuestionsForWalletParams = {
        idologyAnswers,
        idNumber,
    };

    API.write(WRITE_COMMANDS.ANSWER_QUESTIONS_FOR_WALLET, requestParams, {
        optimisticData,
        finallyData,
    });
}

function resetWalletAdditionalDetailsDraft() {
    Onyx.set(ONYXKEYS.FORMS.WALLET_ADDITIONAL_DETAILS_DRAFT, null);
}

/**
 * Clears wallet additional-details errors, preserving a pending SSN errorCode across navigation.
 */
function clearWalletAdditionalDetailsErrors(currentErrorCode?: string | null) {
    Onyx.merge(ONYXKEYS.WALLET_ADDITIONAL_DETAILS, {
        errors: null,
        errorCode: currentErrorCode === CONST.WALLET.ERROR.SSN ? currentErrorCode : null,
    });
}

function issuerEncryptPayloadCallback(nonce: string, nonceSignature: string, certificates: string[], cardID: number, authentication?: WalletAuthentication): Promise<IOSEncryptPayload> {
    const params: CreateDigitalWalletParams = {
        platform: 'ios',
        appVersion: pkg.version,
        certificates: JSON.stringify({certificates}),
        nonce,
        nonceSignature,
        cardID,
    };
    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    return API.makeRequestWithSideEffects(
        SIDE_EFFECT_REQUEST_COMMANDS.CREATE_DIGITAL_WALLET,
        authentication ? {...params, signedChallenge: JSON.stringify(authentication.signedChallenge), authenticationMethod: authentication.authenticationMethod} : params,
    )
        .then((response) => {
            // The server response has no type for the pass data, and only the authenticated flow checks the fields below.
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const data = response as unknown as IOSEncryptPayload;
            if (authentication) {
                const parsed = parseHttpResponse(response?.jsonCode, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.CREATE_DIGITAL_WALLET, response?.message);
                if (!isHttpSuccess(parsed.httpStatusCode)) {
                    throw new WalletProvisioningError(parsed);
                }
                if (![data?.encryptedPassData, data?.activationData, data?.ephemeralPublicKey].every((value) => typeof value === 'string' && value.length > 0)) {
                    throw new WalletProvisioningError({httpStatusCode: undefined, reason: CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.UNRECOGNIZED, message: undefined});
                }
            }
            return {
                encryptedPassData: data.encryptedPassData,
                activationData: data.activationData,
                ephemeralPublicKey: data.ephemeralPublicKey,
            };
        })
        .catch((error) => {
            if (authentication) {
                throw error instanceof WalletProvisioningError
                    ? error
                    : new WalletProvisioningError(parseHttpResponse(undefined, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.CREATE_DIGITAL_WALLET, undefined));
            }
            Log.warn(`issuerEncryptPayloadCallback error: ${error}`);
            // On failure the native wallet has always received an empty object; a typed value would change what it gets.
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            return {} as IOSEncryptPayload;
        });
}

// The backend returns the wallet provisioning token as 64 hex characters
const WALLET_PROVISIONING_TOKEN_REGEX = /^[0-9a-f]{64}$/i;

type GoogleWalletProvisioningResult = {
    cardData: AndroidCardData;

    /** Set only when a verified UK/EU call asked for it and the backend returned one */
    walletProvisioningToken?: string;
};

/**
 * Add card to digital wallet
 *
 * @param walletAccountID ID of the wallet on user's phone
 * @param deviceID ID of user's phone
 */

function createDigitalGoogleWallet(
    {
        walletAccountID,
        deviceID,
        cardID,
        cardHolderName,
    }: {
        deviceID: string;
        walletAccountID: string;
        cardID: number;
        cardHolderName: string;
    },
    authentication?: WalletAuthentication,
    shouldRequestWalletProvisioningToken = false,
): Promise<GoogleWalletProvisioningResult> {
    const params: CreateDigitalWalletParams = {
        platform: 'android',
        appVersion: pkg.version,
        walletAccountID,
        deviceID,
        cardID,
        ...(authentication && shouldRequestWalletProvisioningToken ? {requestWalletProvisioningToken: true} : {}),
    };
    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    return API.makeRequestWithSideEffects(
        SIDE_EFFECT_REQUEST_COMMANDS.CREATE_DIGITAL_WALLET,
        authentication ? {...params, signedChallenge: JSON.stringify(authentication.signedChallenge), authenticationMethod: authentication.authenticationMethod} : params,
    )
        .then((response) => {
            // The server response has no type for the card data, and only the authenticated flow checks the fields below.
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const data = response as unknown as ProvisioningCardData;
            if (authentication) {
                const parsed = parseHttpResponse(response?.jsonCode, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.CREATE_DIGITAL_WALLET, response?.message);
                if (!isHttpSuccess(parsed.httpStatusCode)) {
                    throw new WalletProvisioningError(parsed);
                }
                const address = data?.userAddress;
                const requiredFields = [
                    data?.network,
                    data?.opaquePaymentCard,
                    data?.lastDigits,
                    address?.name,
                    address?.address1,
                    address?.city,
                    address?.country,
                    address?.postal_code,
                    address?.phone,
                ];
                // UK addresses can have an empty province, but the native bridge still requires a string.
                if (
                    !requiredFields.every((value) => typeof value === 'string' && value.length > 0) ||
                    typeof address?.state !== 'string' ||
                    (address?.address2 !== undefined && typeof address.address2 !== 'string')
                ) {
                    throw new WalletProvisioningError({httpStatusCode: undefined, reason: CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.UNRECOGNIZED, message: undefined});
                }
            }
            const cardData: AndroidCardData = {
                network: data.network,
                opaquePaymentCard: data.opaquePaymentCard,
                cardHolderName,
                lastDigits: data.lastDigits,
                userAddress: {
                    name: data.userAddress.name,
                    addressOne: data.userAddress.address1,
                    addressTwo: data.userAddress.address2,
                    administrativeArea: data.userAddress.state,
                    locality: data.userAddress.city,
                    countryCode: data.userAddress.country,
                    postalCode: data.userAddress.postal_code,
                    phoneNumber: data.userAddress.phone,
                },
            };
            const walletProvisioningToken = data?.walletProvisioningToken;
            if (shouldRequestWalletProvisioningToken && typeof walletProvisioningToken === 'string' && WALLET_PROVISIONING_TOKEN_REGEX.test(walletProvisioningToken)) {
                return {cardData, walletProvisioningToken};
            }
            return {cardData};
        })
        .catch((error) => {
            if (authentication) {
                throw error instanceof WalletProvisioningError
                    ? error
                    : new WalletProvisioningError(parseHttpResponse(undefined, CONST.MULTIFACTOR_AUTHENTICATION.API_RESPONSE_MAP.CREATE_DIGITAL_WALLET, undefined));
            }
            Log.warn(`createDigitalGoogleWallet error: ${error}`);
            // On failure the native wallet has always received an empty object; a typed value would change what it gets.
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            return {cardData: {} as AndroidCardData};
        });
}

/** Second call of Unified Push Provisioning, rejects without a Google OPC so the TSP OPC never goes to Google alone */
async function createGoogleOpaquePaymentCard({
    walletAccountID,
    deviceID,
    cardID,
    serverSessionID,
    tokenRequestorID,
    walletProvisioningToken,
}: {
    deviceID: string;
    walletAccountID: string;
    cardID: number;
    serverSessionID: string;
    tokenRequestorID?: string;
    walletProvisioningToken?: string;
}): Promise<AndroidPaymentCredentialsResponse> {
    const params: CreateDigitalWalletParams = {
        platform: 'android',
        appVersion: pkg.version,
        walletAccountID,
        deviceID,
        cardID,
        serverSessionID,
        ...(tokenRequestorID ? {tokenRequestorID} : {}),
        ...(walletProvisioningToken ? {walletProvisioningToken} : {}),
    };
    // eslint-disable-next-line rulesdir/no-api-side-effects-method -- the OPCs in the response go straight to Google Wallet, they are not stored in Onyx
    const request = () => API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.CREATE_DIGITAL_WALLET, params);

    // Side-effect requests resolve any thrown error as UNABLE_TO_RETRY, a 503 or a network error alike.
    // The backend keeps the token on a 503, so one retry with it can still succeed.
    let response = await request();
    if (walletProvisioningToken && response?.jsonCode === CONST.JSON_CODE.UNABLE_TO_RETRY) {
        response = await request();
    }
    const googleOpaquePaymentCard: unknown = response && 'googleOpaquePaymentCard' in response ? response.googleOpaquePaymentCard : undefined;
    const opaquePaymentCard: unknown = response && 'opaquePaymentCard' in response ? response.opaquePaymentCard : undefined;
    if (
        response?.jsonCode !== CONST.JSON_CODE.SUCCESS ||
        typeof googleOpaquePaymentCard !== 'string' ||
        !googleOpaquePaymentCard ||
        typeof opaquePaymentCard !== 'string' ||
        !opaquePaymentCard
    ) {
        throw new Error(`createGoogleOpaquePaymentCard failed, jsonCode: ${response?.jsonCode}`);
    }
    return {opaquePaymentCard, googleOpaquePaymentCard};
}

export {
    openOnfidoFlow,
    openInitialSettingsPage,
    openEnablePaymentsPage,
    setAdditionalDetailsQuestions,
    updateCurrentStep,
    answerQuestionsForWallet,
    updatePersonalDetails,
    verifyIdentity,
    acceptWalletTerms,
    setKYCWallSource,
    resetWalletAdditionalDetailsDraft,
    clearWalletAdditionalDetailsErrors,
    issuerEncryptPayloadCallback,
    createDigitalGoogleWallet,
    createGoogleOpaquePaymentCard,
};
