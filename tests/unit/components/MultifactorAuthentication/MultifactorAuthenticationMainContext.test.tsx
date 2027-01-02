/** The real provider and machine exercise signing, enrollment, and explicit wallet action cancellation. */
import {act, render, waitFor} from '@testing-library/react-native';

import type {MFARegistrationStateSnapshot} from '@components/MultifactorAuthentication/biometrics/captureRegistrationState';
import type {AuthorizeOperationResult, CreateCredentialResult} from '@components/MultifactorAuthentication/biometrics/shared/types';
import {MultifactorAuthenticationContextProviders, useMultifactorAuthentication} from '@components/MultifactorAuthentication/Context';
import {useMultifactorAuthenticationInternal} from '@components/MultifactorAuthentication/Context/MultifactorAuthenticationInternalApiContext';

import {getPaymentMethods} from '@libs/actions/PaymentMethods';
import {requestValidateCodeAction} from '@libs/actions/User';
import * as API from '@libs/API';
import {SIDE_EFFECT_REQUEST_COMMANDS} from '@libs/API/types';
import Navigation from '@libs/Navigation/Navigation';
import {setForceOffline} from '@libs/NetworkState';
import {handleAddCardToWallet} from '@libs/Wallet';
import {handleAddCardToWallet as addAndroid} from '@libs/Wallet/index.android';

import {authorizeTransaction, denyTransaction, registerAuthenticationKey} from '@userActions/MultifactorAuthentication';

import CONST from '@src/CONST';
import type {Card, ProvisioningCardData} from '@src/types/onyx';

import type {TokenizationStatus} from '@expensify/react-native-wallet';

import {addCardToGoogleWallet, getSecureWalletInfo} from '@expensify/react-native-wallet';
import {CONST as COMMON_CONST} from 'expensify-common';
import React, {useEffect} from 'react';

import createMock from '../../../utils/createMock';

const MFA_STATE = CONST.MULTIFACTOR_AUTHENTICATION.MFA_STATE;
const REASON = CONST.MULTIFACTOR_AUTHENTICATION.REASON;

const signedResult: AuthorizeOperationResult = {
    success: true,
    signedChallenge: {rawId: 'key', type: 'public-key', response: {authenticatorData: 'auth', clientDataJSON: 'client', signature: 'signature'}},
    authenticationMethod: {name: 'Face ID', marqetaValue: 'BIOMETRIC_FACE'},
};
const ENROLLED: MFARegistrationStateSnapshot = {hasServerCredentials: true, hasLocalCredentials: true, hasEverAcceptedSoftPrompt: true};
const FRESH_DEVICE: MFARegistrationStateSnapshot = {hasServerCredentials: false, hasLocalCredentials: false, hasEverAcceptedSoftPrompt: false};

let mockIsOffline = false;
let mockRegistrationState = ENROLLED;
let mockPrimaryLogin: string | undefined;
type MockOperations = {
    deviceVerificationType: string;
    deviceCheckFailureReason: string;
    doesDeviceSupportAuthenticationMethod: jest.Mock<Promise<boolean>, []>;
    authorize: jest.Mock<Promise<AuthorizeOperationResult>, [unknown]>;
    createCredential: jest.Mock<Promise<CreateCredentialResult>, [unknown]>;
    deleteLocalCredentials: jest.Mock<Promise<void>, []>;
};

// The machine reads `deviceVerificationType` while its module loads, so the mock state has to live inside the factory.
jest.mock('@components/MultifactorAuthentication/biometrics/operations', () => {
    const mockState: MockOperations = {
        deviceVerificationType: 'BIOMETRICS_HSM',
        deviceCheckFailureReason: 'Local: No authentication methods enrolled',
        doesDeviceSupportAuthenticationMethod: jest.fn<Promise<boolean>, []>().mockResolvedValue(true),
        authorize: jest.fn<Promise<AuthorizeOperationResult>, [unknown]>(),
        createCredential: jest.fn<Promise<CreateCredentialResult>, [unknown]>(),
        deleteLocalCredentials: jest.fn<Promise<void>, []>().mockResolvedValue(undefined),
    };
    return {
        __esModule: true,
        mockState,
        get deviceVerificationType() {
            return mockState.deviceVerificationType;
        },
        get deviceCheckFailureReason() {
            return mockState.deviceCheckFailureReason;
        },
        doesDeviceSupportAuthenticationMethod: () => mockState.doesDeviceSupportAuthenticationMethod(),
        authorize: (params: unknown) => mockState.authorize(params),
        createCredential: (params: unknown) => mockState.createCredential(params),
        deleteLocalCredentials: () => mockState.deleteLocalCredentials(),
    };
});
const mockOperations = jest.requireMock<{mockState: MockOperations}>('@components/MultifactorAuthentication/biometrics/operations').mockState;
jest.mock('@components/MultifactorAuthentication/biometrics/captureRegistrationState', () => ({__esModule: true, default: () => Promise.resolve(mockRegistrationState)}));
jest.mock('@libs/MultifactorAuthentication/shared/readOnyxValueOnce', () => ({
    __esModule: true,
    default: (key: string) => Promise.resolve(key === 'account' ? {primaryLogin: mockPrimaryLogin} : {accountID: 123}),
}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({__esModule: true, default: () => ({accountID: 123})}));
jest.mock('@hooks/useNetwork', () => ({__esModule: true, default: () => ({isOffline: mockIsOffline})}));
jest.mock('@libs/Wallet', () => ({handleAddCardToWallet: jest.fn(), isCardInWallet: jest.fn(() => Promise.resolve(true))}));
jest.mock('@libs/API');
jest.mock('@expensify/react-native-wallet', () => ({addCardToGoogleWallet: jest.fn(), getSecureWalletInfo: jest.fn()}));
jest.mock('@libs/actions/PaymentMethods', () => ({getPaymentMethods: jest.fn()}));
jest.mock('@libs/actions/refreshCardWalletStatus', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/actions/User', () => ({requestValidateCodeAction: jest.fn()}));
jest.mock('@libs/getPlatform', () => ({__esModule: true, default: () => 'ios'}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {navigate: jest.fn(), runAfterTransition: jest.fn()}}));
jest.mock('@components/MultifactorAuthentication/mfaNavigation', () => ({navigate: jest.fn(), resetMfaNavigation: jest.fn()}));
jest.mock('@components/MultifactorAuthentication/useSyncMfaModalNavigatorWithHistory', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@components/MultifactorAuthentication/observability/breadcrumbs', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@components/MultifactorAuthentication/observability/trackMFAFlowStart', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@components/MultifactorAuthentication/observability/trackMFAFlowOutcome', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@userActions/MultifactorAuthentication', () => ({
    getDeviceBiometricsOnyxKey: () => 'deviceBiometrics_123',
    requestAuthorizationChallenge: jest.fn().mockResolvedValue({httpStatusCode: 200, challenge: {allowCredentials: [], rpId: 'test', challenge: 'challenge'}}),
    requestRegistrationChallenge: jest.fn().mockResolvedValue({httpStatusCode: 200, challenge: {rp: {}, user: {}, challenge: 'registration'}}),
    registerAuthenticationKey: jest.fn().mockResolvedValue({httpStatusCode: 200}),
    clearLocalMFAPublicKeyList: jest.fn(),
    markHasAcceptedSoftPrompt: jest.fn(),
    authorizeTransaction: jest.fn(),
    denyTransaction: jest.fn(),
    fireAndForgetDenyTransaction: jest.fn(),
    confirmRecognizedTransaction: jest.fn(),
}));

let external: ReturnType<typeof useMultifactorAuthentication>;
let internal: ReturnType<typeof useMultifactorAuthenticationInternal>;
function Probe() {
    const currentExternal = useMultifactorAuthentication();
    const currentInternal = useMultifactorAuthenticationInternal();
    useEffect(() => {
        external = currentExternal;
        internal = currentInternal;
    }, [currentExternal, currentInternal]);
    return null;
}
function renderTree() {
    return (
        <MultifactorAuthenticationContextProviders>
            <Probe />
        </MultifactorAuthenticationContextProviders>
    );
}
const payload = {card: createMock<Card>({cardID: 123}), cardHolderName: 'Jane', cardDescription: 'Card'};
const mockRequest = jest.mocked(API.makeRequestWithSideEffects);
type WalletResolver = (status: TokenizationStatus) => void;

/** Parks the next wallet call and returns a getter for the function that finishes it. */
function holdNextWalletCall() {
    let finishWallet: WalletResolver | undefined;
    jest.mocked(handleAddCardToWallet).mockImplementationOnce(
        () =>
            new Promise<TokenizationStatus>((resolve) => {
                finishWallet = resolve;
            }),
    );
    return (status: TokenizationStatus) => finishWallet?.(status);
}
function getWalletSignal(callIndex = 0) {
    return jest.mocked(handleAddCardToWallet).mock.calls.at(callIndex)?.[3]?.signal;
}
/** The cancellation signal a scenario action was called with. */
function getActionSignal(call: unknown[]): AbortSignal | undefined {
    const context = call.at(1);
    return typeof context === 'object' && context !== null && 'signal' in context && context.signal instanceof AbortSignal ? context.signal : undefined;
}
async function startWalletScenario() {
    await act(async () => {
        await external.executeScenario(CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.ADD_TO_DIGITAL_WALLET, payload);
    });
}
async function startTransactionScenario() {
    await act(async () => {
        await external.executeScenario(CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.AUTHORIZE_TRANSACTION, {transactionID: 'transaction'});
    });
}
async function confirmCancel() {
    await act(async () => internal.requestCancel());
    expect(internal.state.isCancelConfirmVisible).toBe(true);
    await act(async () => internal.confirmCancel());
}
/** Ends the open flow the way the navigator does once its close animation finishes. */
async function closeModal() {
    await act(async () => internal.closeModal());
    await act(async () => internal.notifyModalClosed());
    expect(internal.state.modalState).toBe(MFA_STATE.CLOSED);
}
/** Flips the network for the provider's hook and for the machine's own watcher. */
async function setOffline(view: ReturnType<typeof render>, isOffline: boolean) {
    mockIsOffline = isOffline;
    await act(async () => setForceOffline(isOffline));
    view.rerender(renderTree());
}
async function waitForFlowEnd() {
    await waitFor(() => expect(internal.state.modalState).toBe(MFA_STATE.CLOSING));
}

describe('Wallet MFA provider', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockIsOffline = false;
        setForceOffline(false);
        mockRegistrationState = ENROLLED;
        mockPrimaryLogin = undefined;
        mockOperations.deviceVerificationType = 'BIOMETRICS_HSM';
        mockOperations.doesDeviceSupportAuthenticationMethod.mockResolvedValue(true);
        mockOperations.authorize.mockReset().mockResolvedValue(signedResult);
        mockOperations.createCredential.mockReset().mockResolvedValue({
            success: true,
            keyInfo: {rawId: 'key', type: 'public-key', response: {clientDataJSON: 'client', attestationObject: 'attestation'}},
        });
        jest.mocked(handleAddCardToWallet).mockReset().mockResolvedValue('success');
        jest.mocked(authorizeTransaction).mockReset().mockResolvedValue({httpStatusCode: 200, reason: undefined, message: undefined});
        jest.mocked(denyTransaction).mockReset().mockResolvedValue({httpStatusCode: 200, reason: REASON.FLOW_OUTCOMES.TRANSACTION_DENIED, message: undefined});
        jest.mocked(Navigation.runAfterTransition).mockImplementation((callback) => {
            callback();
            return {cancel: () => {}};
        });
    });

    it('does not launch a wallet until authorization signs, then completes through the scenario callback', async () => {
        // Given the real provider and authorization waiting for user authentication.
        let finishAuthorization: ((result: AuthorizeOperationResult) => void) | undefined;
        mockOperations.authorize.mockImplementation(
            () =>
                new Promise<AuthorizeOperationResult>((resolve) => {
                    finishAuthorization = resolve;
                }),
        );
        render(renderTree());

        // When scenario initialization resolves but signing is still pending.
        await startWalletScenario();
        await waitFor(() => expect(mockOperations.authorize).toHaveBeenCalled());
        expect(handleAddCardToWallet).not.toHaveBeenCalled();
        await act(async () => finishAuthorization?.(signedResult));

        // Then native success alone triggers refresh and the MFA modal closes without its success screen.
        await waitFor(() => expect(getPaymentMethods).toHaveBeenCalledTimes(1));
        expect(handleAddCardToWallet).toHaveBeenCalledTimes(1);
        await waitForFlowEnd();
        expect(internal.state.scenarioResponse?.body).toBeUndefined();
    });

    it('hides the modal on wallet success before the sheet dismisses', async () => {
        // Given the real provider and a wallet sheet that is still presented over the modal.
        const finishWallet = holdNextWalletCall();
        render(renderTree());
        await startWalletScenario();
        await waitFor(() => expect(handleAddCardToWallet).toHaveBeenCalled());
        expect(internal.state.isModalHiddenOnSuccess).toBe(false);

        // When the wallet reports success, which is when the native sheet starts dismissing.
        await act(async () => finishWallet('success'));

        // Then the modal is hidden as soon as the action succeeds, and nothing aborts it.
        await waitFor(() => expect(internal.state.isModalHiddenOnSuccess).toBe(true));
        expect(internal.state.error).toBeUndefined();
    });

    it('finishes the flow when wallet succeeds while offline', async () => {
        // Given the wallet sheet is presented over the modal.
        const finishWallet = holdNextWalletCall();
        const view = render(renderTree());
        await startWalletScenario();
        await waitFor(() => expect(handleAddCardToWallet).toHaveBeenCalled());

        // When the connection drops before the wallet reports success.
        await setOffline(view, true);
        await act(async () => finishWallet('success'));

        // Then the flow finishes once without waiting for the network, so a later MFA attempt is not blocked by the old scenario.
        await waitForFlowEnd();
        await setOffline(view, false);
        expect(getPaymentMethods).toHaveBeenCalledTimes(1);
        expect(mockOperations.authorize).toHaveBeenCalledTimes(1);
        expect(handleAddCardToWallet).toHaveBeenCalledTimes(1);
    });

    it('holds a flow started offline before signing and runs it once the device is back online', async () => {
        // Given the device is offline.
        const view = render(renderTree());
        await setOffline(view, true);

        // When the user starts the wallet scenario offline.
        await startWalletScenario();

        // Then the modal opens and waits, with nothing signed or sent.
        expect(internal.state.modalState).toBe(MFA_STATE.OPEN);
        expect(mockOperations.authorize).not.toHaveBeenCalled();
        expect(handleAddCardToWallet).not.toHaveBeenCalled();

        // When the device reconnects.
        await setOffline(view, false);

        // Then the same flow signs and runs the action once.
        await waitFor(() => expect(handleAddCardToWallet).toHaveBeenCalledTimes(1));
        expect(mockOperations.authorize).toHaveBeenCalledTimes(1);
        await waitForFlowEnd();
    });

    it('runs the scenario callback once when the connection flaps while the flow is finalizing', async () => {
        // Given a flow whose scenario callback has just run.
        const view = render(renderTree());
        await startWalletScenario();
        await waitFor(() => expect(getPaymentMethods).toHaveBeenCalledTimes(1));

        // When the connection drops and returns.
        await setOffline(view, true);
        await setOffline(view, false);

        // Then nothing finalizes again, so the callback runs exactly once.
        await waitForFlowEnd();
        expect(getPaymentMethods).toHaveBeenCalledTimes(1);
    });

    it('closes the flow when the scenario callback throws so the hidden modal is not stuck', async () => {
        // Given a scenario callback that throws during finalization.
        jest.mocked(getPaymentMethods).mockImplementationOnce(() => {
            throw new Error('callback failed');
        });
        render(renderTree());

        // When the flow reaches finalization.
        await startWalletScenario();
        await waitFor(() => expect(getPaymentMethods).toHaveBeenCalledTimes(1));

        // Then the modal closes instead of showing an outcome screen behind an invisible modal.
        await waitForFlowEnd();
    });

    it('keeps the modal visible when the wallet sheet is dismissed', async () => {
        // Given the wallet sheet is presented over the modal.
        const finishWallet = holdNextWalletCall();
        render(renderTree());
        await startWalletScenario();
        await waitFor(() => expect(handleAddCardToWallet).toHaveBeenCalled());

        // When the user cancels in the wallet sheet.
        await act(async () => finishWallet('canceled'));

        // Then the action never succeeded, so the modal is not hidden while the flow ends.
        await waitForFlowEnd();
        expect(internal.state.isModalHiddenOnSuccess).toBe(false);
        expect(internal.state.error?.reason).toBe(REASON.LOCAL_ERRORS.WALLET_PROVISIONING_CANCELED);
    });

    it('requests the enrollment code at the primary contact before wallet provisioning', async () => {
        // Given an unenrolled device and an account whose primary contact is a phone login.
        const deviceCheck = Promise.withResolvers<boolean>();
        const workEmail = 'user@example.com';
        mockRegistrationState = FRESH_DEVICE;
        mockPrimaryLogin = `+12025550123${CONST.SMS.DOMAIN}`;
        mockOperations.doesDeviceSupportAuthenticationMethod.mockReturnValueOnce(deviceCheck.promise);
        render(renderTree());

        // When the work email becomes primary during the device check.
        await startWalletScenario();
        await waitFor(() => expect(mockOperations.doesDeviceSupportAuthenticationMethod).toHaveBeenCalledTimes(1));
        mockPrimaryLogin = workEmail;
        await act(async () => deviceCheck.resolve(true));

        // Then the app requests the enrollment code at the work email before it authorizes the wallet.
        await waitFor(() => expect(requestValidateCodeAction).toHaveBeenCalledWith({email: workEmail, reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.REGISTER_AUTHENTICATION_KEY}));
        expect(handleAddCardToWallet).not.toHaveBeenCalled();
        expect(mockOperations.authorize).not.toHaveBeenCalled();
    });

    it('continues existing enrollment into signing and wallet provisioning', async () => {
        // Given the cardholder starts without an enrolled device credential.
        mockRegistrationState = FRESH_DEVICE;
        render(renderTree());
        await startWalletScenario();
        await waitFor(() => expect(requestValidateCodeAction).toHaveBeenCalled());
        expect(handleAddCardToWallet).not.toHaveBeenCalled();

        // When the existing enrollment flow receives its validate code and the user accepts the soft prompt.
        await act(async () => internal.submitValidateCode('123456'));
        await waitFor(() => expect(internal.state.promptPresentationPhase).toBe(MFA_STATE.AWAITING_SOFT_PROMPT));
        await act(async () => internal.approveSoftPrompt());

        // Then registration and authorization finish before the wallet action and successful refresh.
        await waitFor(() => expect(getPaymentMethods).toHaveBeenCalledTimes(1));
        expect(mockOperations.createCredential).toHaveBeenCalledTimes(1);
        expect(registerAuthenticationKey).toHaveBeenCalledTimes(1);
        expect(mockOperations.authorize).toHaveBeenCalledTimes(1);
        expect(internal.state.isRegistrationComplete).toBe(true);
    });

    it('rejects unsupported authentication methods before native wallet work', async () => {
        // Given this native-only scenario is offered a passkey authenticator.
        mockOperations.deviceVerificationType = 'PASSKEYS';
        render(renderTree());

        // When the real machine checks the scenario allowlist.
        await startWalletScenario();

        // Then existing failure UX is used without invoking native wallet provisioning.
        await waitFor(() => expect(internal.state.error?.reason).toBe(REASON.LOCAL_ERRORS.AUTHENTICATION_TYPE_NOT_SUPPORTED));
        expect(handleAddCardToWallet).not.toHaveBeenCalled();
    });

    it('never provisions after authentication cancellation', async () => {
        // Given the native authenticator returns the existing canceled result.
        mockOperations.authorize.mockResolvedValue({success: false, error: {reason: REASON.LOCAL_ERRORS.CANCELED, message: undefined}});
        render(renderTree());

        // When the real machine completes authorization.
        await startWalletScenario();

        // Then no wallet launches and existing failure handling completes the flow.
        await waitFor(() => expect(internal.state.error?.reason).toBe(REASON.LOCAL_ERRORS.CANCELED));
        expect(handleAddCardToWallet).not.toHaveBeenCalled();
        expect(getPaymentMethods).not.toHaveBeenCalled();
    });

    it.each(['confirmed cancel', 'modal close'] as const)('does not launch Google Wallet after %s while signed provisioning is pending', async (ending) => {
        // Given the real provider has signed and the real Android helper is awaiting CreateDigitalWallet.
        type APIResponse = NonNullable<Awaited<ReturnType<typeof API.makeRequestWithSideEffects>>>;
        let finishRequest: ((response: APIResponse) => void) | undefined;
        jest.mocked(handleAddCardToWallet).mockImplementation(addAndroid);
        jest.mocked(getSecureWalletInfo).mockResolvedValue({deviceID: 'device', walletAccountID: 'wallet'});
        mockRequest.mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    finishRequest = resolve;
                }),
        );
        render(renderTree());
        await startWalletScenario();
        await waitFor(() => expect(mockRequest).toHaveBeenCalledTimes(1));
        expect(mockRequest).toHaveBeenCalledWith(
            SIDE_EFFECT_REQUEST_COMMANDS.CREATE_DIGITAL_WALLET,
            expect.objectContaining({signedChallenge: JSON.stringify(signedResult.success ? signedResult.signedChallenge : undefined), authenticationMethod: 'BIOMETRIC_FACE'}),
        );
        const signal = getWalletSignal();

        // When the flow is cancelled or closed before the already-sent server request succeeds.
        if (ending === 'confirmed cancel') {
            await act(async () => internal.requestCancel());
            expect(internal.state.isCancelConfirmVisible).toBe(true);
            expect(signal?.aborted).toBe(false);
            await act(async () => internal.confirmCancel());
        } else {
            await act(async () => internal.closeModal());
        }
        expect(signal?.aborted).toBe(true);
        const provisioningData: Pick<ProvisioningCardData, 'network' | 'opaquePaymentCard' | 'lastDigits' | 'userAddress'> = {
            network: 'VISA',
            opaquePaymentCard: 'opaque',
            lastDigits: '1234',
            userAddress: {
                name: 'Jane',
                address1: 'Street',
                state: '',
                city: 'London',
                country: 'GB',
                // eslint-disable-next-line hosted/naming-convention -- Match the provisioning API response field.
                postal_code: 'SW1A',
                phone: '+441234',
            },
        };
        await act(async () => {
            finishRequest?.(createMock<APIResponse>({jsonCode: 200, ...provisioningData}));
        });

        // Then cancellation blocks native continuation and success side effects, without undoing the server request.
        expect(addCardToGoogleWallet).not.toHaveBeenCalled();
        expect(mockRequest).toHaveBeenCalledTimes(1);
        expect(getPaymentMethods).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(internal.state.scenarioResponse).toBeUndefined();
        expect(internal.state.isModalHiddenOnSuccess).toBe(false);
        if (ending === 'confirmed cancel') {
            await waitFor(() => expect(internal.state.error?.reason).toBe(REASON.LOCAL_ERRORS.CANCELED));
        } else {
            expect(internal.state.modalState).toBe(MFA_STATE.CLOSING);
        }
    });

    it.each(['canceled', 'success'] as const)('keeps explicit cancellation unsuccessful when the wallet later returns %s', async (status) => {
        // Given the signed wallet action is pending.
        const finishWallet = holdNextWalletCall();
        render(renderTree());
        await startWalletScenario();
        await waitFor(() => expect(handleAddCardToWallet).toHaveBeenCalledTimes(1));
        const signal = getWalletSignal();

        // When explicit cancellation precedes a native canceled or late-success status.
        await confirmCancel();
        await act(async () => finishWallet(status));

        // Then the wallet scenario normalizes the aborted result without a successful action or refresh.
        expect(signal?.aborted).toBe(true);
        await waitFor(() => expect(internal.state.error?.reason).toBe(REASON.LOCAL_ERRORS.CANCELED));
        expect(internal.state.scenarioResponse).toBeUndefined();
        expect(internal.state.isModalHiddenOnSuccess).toBe(false);
        expect(getPaymentMethods).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('ignores an old wallet result after the modal closes and a replacement attempt starts', async () => {
        // Given the first wallet attempt is still waiting for native provisioning.
        const finishFirstWallet = holdNextWalletCall();
        render(renderTree());
        await startWalletScenario();
        await waitFor(() => expect(handleAddCardToWallet).toHaveBeenCalledTimes(1));
        const firstSignal = getWalletSignal(0);

        // When that flow ends and a replacement starts before the old wallet result arrives.
        await closeModal();
        const finishSecondWallet = holdNextWalletCall();
        await startWalletScenario();
        await waitFor(() => expect(handleAddCardToWallet).toHaveBeenCalledTimes(2));
        const secondSignal = getWalletSignal(1);
        await act(async () => finishFirstWallet('success'));

        // Then the old result leaves the replacement untouched, including ownership of its cancellation signal.
        expect(firstSignal?.aborted).toBe(true);
        expect(secondSignal?.aborted).toBe(false);
        expect(internal.state.modalState).toBe(MFA_STATE.OPEN);
        expect(internal.state.scenarioResponse).toBeUndefined();
        expect(getPaymentMethods).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
        await confirmCancel();
        expect(secondSignal?.aborted).toBe(true);
        await act(async () => finishSecondWallet('canceled'));
        await waitFor(() => expect(internal.state.error?.reason).toBe(REASON.LOCAL_ERRORS.CANCELED));
    });

    it('ignores an old scenario rejection after the modal closes and a replacement starts', async () => {
        // Given a transaction action can reject after its flow has already ended.
        let rejectTransaction: ((error: Error) => void) | undefined;
        jest.mocked(authorizeTransaction).mockImplementationOnce(
            () =>
                new Promise((_resolve, reject) => {
                    rejectTransaction = reject;
                }),
        );
        const finishWallet = holdNextWalletCall();
        render(renderTree());
        await startTransactionScenario();
        await waitFor(() => expect(authorizeTransaction).toHaveBeenCalledTimes(1));
        await closeModal();
        await startWalletScenario();
        await waitFor(() => expect(handleAddCardToWallet).toHaveBeenCalledTimes(1));

        // When the old action rejects while the replacement wallet is pending.
        await act(async () => rejectTransaction?.(new Error('Transaction request failed')));

        // Then the rejection cannot fail the replacement, which can still complete successfully.
        expect(internal.state.error).toBeUndefined();
        expect(internal.state.modalState).toBe(MFA_STATE.OPEN);
        await act(async () => finishWallet('success'));
        await waitFor(() => expect(getPaymentMethods).toHaveBeenCalledTimes(1));
        expect(internal.state.error).toBeUndefined();
        expect(internal.state.scenarioResponse?.httpStatusCode).toBe(200);
    });

    it('still reports an action rejection for the current flow', async () => {
        // Given an existing scenario action rejects without being canceled or replaced.
        jest.mocked(authorizeTransaction).mockRejectedValueOnce(new Error('Transaction request failed'));
        render(renderTree());

        // When the active scenario reaches its action.
        await startTransactionScenario();

        // Then normal failure handling still completes the current flow.
        await waitFor(() => expect(internal.state.error?.reason).toBe(REASON.LOCAL_ERRORS.UNHANDLED_EXCEPTION));
        expect(internal.state.error?.message).toContain('Transaction request failed');
        expect(internal.state.scenarioResponse).toBeUndefined();
    });

    it('aborts a pending wallet action when the provider unmounts', async () => {
        // Given native wallet work is still pending when its provider goes away.
        const finishWallet = holdNextWalletCall();
        const view = render(renderTree());
        await startWalletScenario();
        await waitFor(() => expect(handleAddCardToWallet).toHaveBeenCalledTimes(1));
        const signal = getWalletSignal();

        // When the provider unmounts before native completion.
        view.unmount();

        // Then the helper sees cancellation and late success cannot refresh or navigate.
        await waitFor(() => expect(signal?.aborted).toBe(true));
        await act(async () => finishWallet('success'));
        expect(getPaymentMethods).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('preserves an existing scenario-specific cancellation outcome', async () => {
        // Given an existing transaction scenario is waiting for authentication.
        mockOperations.authorize.mockImplementation(() => new Promise<AuthorizeOperationResult>(() => {}));
        render(renderTree());
        await startTransactionScenario();
        await waitFor(() => expect(mockOperations.authorize).toHaveBeenCalledTimes(1));

        // When the user confirms cancellation through the existing onCancel hook.
        await confirmCancel();

        // Then its denial request and established failure outcome are unchanged.
        await waitFor(() => expect(internal.state.error?.reason).toBe(REASON.FLOW_OUTCOMES.TRANSACTION_DENIED));
        expect(denyTransaction).toHaveBeenCalledWith({transactionID: 'transaction'});
        expect(internal.state.scenarioResponse).toBeUndefined();
    });

    it('re-enrolls and signs again when an existing scenario requires registration', async () => {
        // Given a signed non-wallet action reports that the server no longer recognizes the credential.
        jest.mocked(authorizeTransaction).mockResolvedValueOnce({httpStatusCode: 400, reason: REASON.CLIENT_ERRORS.REGISTRATION_REQUIRED, message: undefined});
        render(renderTree());
        await startTransactionScenario();
        await waitFor(() => expect(requestValidateCodeAction).toHaveBeenCalled());

        // When the user completes the existing validate-code and soft-prompt enrollment steps.
        await act(async () => internal.submitValidateCode('123456'));
        await waitFor(() => expect(internal.state.promptPresentationPhase).toBe(MFA_STATE.AWAITING_SOFT_PROMPT));
        await act(async () => internal.approveSoftPrompt());

        // Then the existing flow registers, re-signs and completes successfully.
        await waitFor(() => expect(internal.state.scenarioResponse?.httpStatusCode).toBe(200));
        expect(registerAuthenticationKey).toHaveBeenCalledTimes(1);
        expect(mockOperations.authorize).toHaveBeenCalledTimes(2);
        expect(authorizeTransaction).toHaveBeenCalledTimes(2);
        expect(internal.state.error).toBeUndefined();

        // And the second run of the action gets its own live signal rather than the first run's.
        const actionCalls: unknown[][] = jest.mocked(authorizeTransaction).mock.calls;
        const [firstSignal, secondSignal] = actionCalls.map(getActionSignal);
        expect(secondSignal).toBeDefined();
        expect(secondSignal).not.toBe(firstSignal);
        expect(secondSignal?.aborted).toBe(false);
    });
});
