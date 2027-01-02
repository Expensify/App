import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import type * as NativeOnfido from '@components/Onfido/index.native';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as API from '@libs/API';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import type * as NavigationModule from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import type * as PaymentUtils from '@libs/PaymentUtils';

import OnfidoStep from '@pages/EnablePayments/Pay/Onfido/OnfidoStep';
import EnablePaymentsPage from '@pages/EnablePayments/Wallet/EnablePayments';
import VerifyIdentity from '@pages/EnablePayments/Wallet/VerifyIdentity/VerifyIdentity';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {WalletOnfido} from '@src/types/onyx';

import type {OnyxKey, OnyxUpdate} from 'react-native-onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import {EntrustIdv} from '../../__mocks__/@entrust.corporation/idvsdk-reactnative';
import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/API');
jest.mock('@components/Onfido', () => jest.requireActual<typeof NativeOnfido>('@components/Onfido/index.native'));
jest.mock('@pages/EnablePayments/Wallet/AddBankAccount/AddBankAccount', () => () => null);
jest.mock('@pages/EnablePayments/Wallet/PersonalInfo/PersonalInfo', () => () => null);
jest.mock('@pages/EnablePayments/Wallet/FeesAndTerms/FeesAndTerms', () => () => null);
jest.mock('@libs/PaymentUtils', () => ({...jest.requireActual<typeof PaymentUtils>('@libs/PaymentUtils'), hasExpensifyPaymentMethod: () => true}));
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {...jest.requireActual<typeof NavigationModule>('@libs/Navigation/Navigation').default, navigate: jest.fn(), goBack: jest.fn()},
}));

const mockRead = jest.mocked(API.read);
const mockWrite = jest.mocked(API.write);

const NATIVE_RESULT = {
    document: {type: 'document', countryCode: 'USA', sides: [{type: 'front', id: 'front-id'}]},
    faceVideo: {type: 'faceVideo', id: 'face-video-id'},
};
const FIRST_SESSION: WalletOnfido = {sdkToken: 'first-token', applicantID: 'first-person', hasAcceptedPrivacyPolicy: true, isLoading: false};
const RETRY_SESSION: WalletOnfido = {sdkToken: 'retry-token', applicantID: 'retry-person', hasAcceptedPrivacyPolicy: true, isLoading: false};
const VERIFICATION_ERROR = 'Verification failed. Please try again.';
const ERROR_ID = '1';

async function applyUpdates(updates: Array<OnyxUpdate<OnyxKey>>) {
    await act(async () => {
        await Onyx.update(updates);
    });
    await waitForBatchedUpdatesWithAct();
}

async function applyVerificationData(dataType: 'optimisticData' | 'successData' | 'failureData') {
    const request = mockWrite.mock.calls.at(-1);
    expect(request?.[0]).toBe(WRITE_COMMANDS.VERIFY_IDENTITY);
    await applyUpdates(request?.[2]?.[dataType] ?? []);
}

async function setSession(session: WalletOnfido) {
    await applyUpdates([{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.RAM_ONLY_WALLET_ONFIDO, value: session}]);
}

function renderStep(Step: typeof VerifyIdentity) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <Step />
        </ComposeProviders>,
    );
}

async function startSession(session = FIRST_SESSION) {
    fireEvent.press(screen.getByText('Continue'));
    await waitForBatchedUpdatesWithAct();
    const request = mockRead.mock.calls.at(-1);
    expect(request?.[0]).toBe(READ_COMMANDS.OPEN_ONFIDO_FLOW);
    await applyUpdates(request?.[2]?.optimisticData ?? []);
    expect(await Onyx.get(ONYXKEYS.RAM_ONLY_WALLET_ONFIDO)).toEqual({isLoading: true});
    await setSession(session);
}

async function completeSession() {
    const instance = EntrustIdv.instances.at(-1);
    expect(instance).toBeDefined();
    act(() => instance?.callbacks.onComplete?.(NATIVE_RESULT));
    await applyVerificationData('optimisticData');
}

function expectSDKStarts(count: number) {
    expect(EntrustIdv.instances).toHaveLength(count);
    expect(EntrustIdv.instances.reduce((total, instance) => total + instance.start.mock.calls.length, 0)).toBe(count);
}

describe.each([
    ['Wallet', VerifyIdentity],
    ['Pay', OnfidoStep],
] as const)('%s verification session', (_flow, Step) => {
    beforeEach(async () => {
        jest.clearAllMocks();
        EntrustIdv.instances = [];
        await Onyx.clear();
        await setSession({isLoading: false});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('clears a successful session without reopening the SDK while the same step remains mounted', async () => {
        // Given an intentional verification attempt, including Pay's initial Continue and token request
        renderStep(Step);
        await waitForBatchedUpdatesWithAct();
        await startSession();
        expectSDKStarts(1);

        // When verification succeeds before navigation or wallet progress has updated
        await completeSession();
        expect(await Onyx.get(ONYXKEYS.RAM_ONLY_WALLET_ONFIDO)).toMatchObject({...FIRST_SESSION, isLoading: true});
        await applyVerificationData('successData');

        // Then the completed session cannot be reused, even with Pay's request-start flag still set
        expect(await Onyx.get(ONYXKEYS.RAM_ONLY_WALLET_ONFIDO)).toEqual({isLoading: false});
        expectSDKStarts(1);
        expect(mockRead).toHaveBeenCalledTimes(1);
        expect(mockWrite).toHaveBeenCalledWith(
            WRITE_COMMANDS.VERIFY_IDENTITY,
            {
                onfidoData: JSON.stringify({
                    document: {front: {id: 'front-id'}},
                    face: {id: 'face-video-id', variant: CONST.ONFIDO.NATIVE_FACE_VARIANT.VIDEO},
                    applicantID: FIRST_SESSION.applicantID,
                }),
            },
            expect.anything(),
        );
    });

    it('does not reuse a completed session when the user returns to verification', async () => {
        // Given a completed verification that has left the identity page
        const view = renderStep(Step);
        await waitForBatchedUpdatesWithAct();
        await startSession();
        await completeSession();
        await applyVerificationData('successData');
        view.unmount();

        // When the user returns to the identity page without requesting another token
        renderStep(Step);
        await waitForBatchedUpdatesWithAct();

        // Then returning alone cannot start the completed SDK session
        expectSDKStarts(1);
        expect(screen.getByText('Continue')).toBeOnTheScreen();
        expect(mockRead).toHaveBeenCalledTimes(1);
    });

    it('preserves verification errors and starts a fresh session only after an explicit retry', async () => {
        // Given a submitted verification whose API response includes a recoverable error
        renderStep(Step);
        await waitForBatchedUpdatesWithAct();
        await startSession();
        await completeSession();
        await applyUpdates([
            {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.RAM_ONLY_WALLET_ONFIDO, value: {errors: {[ERROR_ID]: VERIFICATION_ERROR}, fixableErrors: ['Please record another video.']}},
        ]);

        // When the request fails, the user can inspect the error without another SDK launch
        await applyVerificationData('failureData');
        expect(await Onyx.get(ONYXKEYS.RAM_ONLY_WALLET_ONFIDO)).toMatchObject({
            sdkToken: FIRST_SESSION.sdkToken,
            applicantID: FIRST_SESSION.applicantID,
            isLoading: false,
            hasAcceptedPrivacyPolicy: false,
            errors: {[ERROR_ID]: VERIFICATION_ERROR},
            fixableErrors: ['Please record another video.'],
        });
        expect(screen.getByText(VERIFICATION_ERROR)).toBeOnTheScreen();
        expectSDKStarts(1);
        expect(mockRead).toHaveBeenCalledTimes(1);

        // When they retry, the request clears the failed session before fresh credentials arrive
        fireEvent.press(screen.getByText('Try again'));
        await waitForBatchedUpdatesWithAct();
        const retryRequest = mockRead.mock.calls.at(-1);
        await applyUpdates(retryRequest?.[2]?.optimisticData ?? []);
        expect(await Onyx.get(ONYXKEYS.RAM_ONLY_WALLET_ONFIDO)).toEqual({isLoading: true});
        expectSDKStarts(1);
        await setSession(RETRY_SESSION);

        // Then the new token starts once, is submitted with its own applicant, and is cleared on success
        expectSDKStarts(2);
        expect(EntrustIdv.instances.at(-1)?.start).toHaveBeenCalledWith(expect.objectContaining({sdkToken: RETRY_SESSION.sdkToken}));
        await completeSession();
        expect(mockWrite.mock.calls.at(-1)?.[1]).toEqual({
            onfidoData: JSON.stringify({
                document: {front: {id: 'front-id'}},
                face: {id: 'face-video-id', variant: CONST.ONFIDO.NATIVE_FACE_VARIANT.VIDEO},
                applicantID: RETRY_SESSION.applicantID,
            }),
        });
        await applyVerificationData('successData');
        expect(await Onyx.get(ONYXKEYS.RAM_ONLY_WALLET_ONFIDO)).toEqual({isLoading: false});
        expectSDKStarts(2);
    });
});

describe('Wallet verification navigation timing', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        EntrustIdv.instances = [];
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.USER_WALLET, {currentStep: CONST.WALLET.STEP.ONFIDO, isLoading: false});
        await Onyx.set(ONYXKEYS.RAM_ONLY_HAS_FRESH_WALLET_DATA, true);
        await setSession(FIRST_SESSION);
    });

    it.each(['cleanup first', 'wallet first', 'navigation first', 'together'] as const)('never restarts a successful session when updates arrive %s', async (order) => {
        // Given the real Wallet parent still showing the identity route
        let props = createMock<PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.WALLET.ENABLE_PAYMENTS>>({
            route: {key: 'wallet', name: SCREENS.SETTINGS.WALLET.ENABLE_PAYMENTS, params: {page: CONST.ENABLE_PAYMENTS.PAGE_NAMES.VERIFY_IDENTITY}},
        });
        const renderPage = () => (
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <EnablePaymentsPage {...props} />
            </ComposeProviders>
        );
        const view = render(renderPage());
        await waitForBatchedUpdatesWithAct();
        expectSDKStarts(1);
        await completeSession();
        const successData: Array<OnyxUpdate<OnyxKey>> = mockWrite.mock.calls.at(-1)?.[2]?.successData ?? [];
        const walletUpdate: OnyxUpdate<typeof ONYXKEYS.USER_WALLET> = {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.USER_WALLET, value: {currentStep: CONST.WALLET.STEP.TERMS}};

        // When the API cleanup and wallet advancement have separate renders, or arrive in one batch
        if (order === 'together') {
            const combinedUpdates = successData.slice();
            combinedUpdates.unshift(walletUpdate);
            await applyUpdates(combinedUpdates);
        } else {
            await applyUpdates(order === 'cleanup first' ? successData : [walletUpdate]);
            expectSDKStarts(1);
            if (order === 'navigation first') {
                props = {...props, route: {...props.route, params: {page: CONST.ENABLE_PAYMENTS.PAGE_NAMES.FEES_AND_TERMS}}};
                view.rerender(renderPage());
                await waitForBatchedUpdatesWithAct();
            }
            await applyUpdates(order === 'cleanup first' ? [walletUpdate] : successData);
        }
        expectSDKStarts(1);
        props = {...props, route: {...props.route, params: {page: CONST.ENABLE_PAYMENTS.PAGE_NAMES.FEES_AND_TERMS}}};
        view.rerender(renderPage());
        await waitForBatchedUpdatesWithAct();

        // Then returning to identity with the completed state does not launch a session or fetch a token
        await applyUpdates([{...walletUpdate, value: {currentStep: CONST.WALLET.STEP.ONFIDO}}]);
        props = {...props, route: {...props.route, params: {page: CONST.ENABLE_PAYMENTS.PAGE_NAMES.VERIFY_IDENTITY}}};
        view.rerender(renderPage());
        await waitForBatchedUpdatesWithAct();
        expectSDKStarts(1);
        expect(mockRead).not.toHaveBeenCalled();
        expect(screen.getByText('Continue')).toBeOnTheScreen();
    });
});
