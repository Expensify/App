/** Transient authorization for one native wallet provisioning attempt. */
import type {SignedChallenge} from '@libs/MultifactorAuthentication/shared/challengeTypes';
import type {AuthTypeInfo} from '@libs/MultifactorAuthentication/shared/types';

type WalletAuthentication = {
    signedChallenge: SignedChallenge;
    authenticationMethod: AuthTypeInfo['marqetaValue'];
};

type AddCardToWalletOptions = {
    authentication?: WalletAuthentication;
    signal?: AbortSignal;

    /** Lets Google Wallet ask our backend for the Google OPC (Unified Push Provisioning), only used on Android */
    isUnifiedPushProvisioningEnabled?: boolean;
};

export type {AddCardToWalletOptions, WalletAuthentication};
