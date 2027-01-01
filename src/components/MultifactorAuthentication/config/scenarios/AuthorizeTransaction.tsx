import {AuthorizeTransactionCancelConfirmModal} from '@components/MultifactorAuthentication/components/Modals';
import createScreenWithDefaults from '@components/MultifactorAuthentication/components/OutcomeScreen/createScreenWithDefaults';
import {
    DefaultClientFailureScreen,
    DefaultServerFailureScreen,
    NoEligibleMethodsFailureScreen,
    OutOfTimeFailureScreen,
} from '@components/MultifactorAuthentication/components/OutcomeScreen/FailureScreen/defaultScreens';
import UnsupportedDeviceFailureScreen from '@components/MultifactorAuthentication/components/OutcomeScreen/FailureScreen/UnsupportedDeviceFailureScreen';
import DefaultSuccessScreen from '@components/MultifactorAuthentication/components/OutcomeScreen/SuccessScreen/defaultScreens';
import type {
    MultifactorAuthenticationScenario,
    MultifactorAuthenticationScenarioAdditionalParams,
    MultifactorAuthenticationScenarioCustomConfig,
} from '@components/MultifactorAuthentication/config/types';

import {createLocalMFAError, createMFAErrorFromApiResponse} from '@libs/MultifactorAuthentication/shared/MFAResult';

import variables from '@styles/variables';

import {authorizeTransaction, denyTransaction, fireAndForgetDenyTransaction, forgetLocallyProcessed3DSTransactionReview} from '@userActions/MultifactorAuthentication';

import CONST from '@src/CONST';

import React from 'react';

type Payload = {
    transactionID: string;
};

/** Type guard for AuthorizeTransaction scenario. We only check transactionID because Payload for this scenario has no other fields. */
function isAuthorizeTransactionPayload(payload: MultifactorAuthenticationScenarioAdditionalParams<MultifactorAuthenticationScenario> | undefined): payload is Payload {
    return !!payload && 'transactionID' in payload;
}

const ApprovedTransactionSuccessScreen = createScreenWithDefaults(
    DefaultSuccessScreen,
    {
        headerTitle: 'multifactorAuthentication.reviewTransaction.transactionApproved',
        illustration: 'ApprovedTransactionHand',
        iconWidth: variables.transactionHandWidth,
        iconHeight: variables.transactionHandHeight,
        title: 'multifactorAuthentication.reviewTransaction.transactionApproved',
        subtitle: 'multifactorAuthentication.reviewTransaction.goBackToTheMerchant',
    },
    'ApprovedTransactionSuccessScreen',
);

const ApproveTransactionClientFailureScreen = createScreenWithDefaults(
    DefaultClientFailureScreen,
    {
        headerTitle: 'multifactorAuthentication.reviewTransaction.transactionFailed',
        illustration: 'DeniedTransactionHand',
        iconWidth: variables.transactionHandWidth,
        iconHeight: variables.transactionHandHeight,
        title: 'multifactorAuthentication.reviewTransaction.transactionFailed',
        subtitle: 'multifactorAuthentication.reviewTransaction.transactionCouldNotBeCompleted',
    },
    'ApproveTransactionClientFailureScreen',
);

const ApproveTransactionServerFailureScreen = createScreenWithDefaults(
    DefaultServerFailureScreen,
    {
        headerTitle: 'multifactorAuthentication.reviewTransaction.transactionFailed',
        subtitle: 'multifactorAuthentication.reviewTransaction.transactionCouldNotBeCompleted',
    },
    'ApproveTransactionServerFailureScreen',
);

const DeniedTransactionSuccessScreen = createScreenWithDefaults(
    DefaultSuccessScreen,
    {
        headerTitle: 'multifactorAuthentication.reviewTransaction.transactionDenied',
        illustration: 'DeniedTransactionHand',
        iconWidth: variables.transactionHandWidth,
        iconHeight: variables.transactionHandHeight,
        title: 'multifactorAuthentication.reviewTransaction.transactionDenied',
        subtitle: 'multifactorAuthentication.reviewTransaction.youCanTryAgainAtMerchantOrReachOut',
    },
    'DeniedTransactionSuccessScreen',
);

const DeniedTransactionServerFailureScreen = createScreenWithDefaults(
    DefaultServerFailureScreen,
    {
        headerTitle: 'multifactorAuthentication.reviewTransaction.transactionFailed',
        subtitle: 'multifactorAuthentication.reviewTransaction.transactionCouldNotBeCompletedReachOut',
    },
    'DeniedTransactionServerFailureScreen',
);

// Used for:
// 1. Approve requested, but transaction already denied
// 2. Deny requested, but transaction already approved
// 3. Approve/deny requested, but transaction already reviewed with unknown outcome
// 4. Onyx data removed for current transaction while on review screen
const AlreadyReviewedFailureScreen = createScreenWithDefaults(
    DefaultServerFailureScreen,
    {
        headerTitle: 'multifactorAuthentication.reviewTransaction.reviewFailed',
        subtitle: 'multifactorAuthentication.reviewTransaction.alreadyReviewedSubtitle',
    },
    'AlreadyReviewedFailureScreen',
);

export {AlreadyReviewedFailureScreen, DeniedTransactionSuccessScreen, DeniedTransactionServerFailureScreen};

export default {
    // Allowed methods are hardcoded here. useNavigateToForcedTransactionReview also gates the 3DS review on them.
    allowedAuthenticationMethods: [CONST.MULTIFACTOR_AUTHENTICATION.TYPE.BIOMETRICS_HSM, CONST.MULTIFACTOR_AUTHENTICATION.TYPE.PASSKEYS],
    action: authorizeTransaction,
    // A repeated approve answers "already approved" or "already denied".
    idempotent: true,

    // AuthorizeTransaction's callback navigates to the outcome screen, but if it knows the user is going to see an error outcome, we explicitly deny the transaction to make sure the user can't re-approve it on another device.
    // A confirmed cancel already sent its deny from `onCancel`, so no second one goes out then. Neither does one for an
    // unconfirmed approve: it may have gone through, and the user closed without asking to deny it. Instead the Review
    // comes back if the server still has the transaction pending.
    callback: async (isSuccessful, callbackInput, payload) => {
        // isAuthorizeTransactionPayload is a type guard - we know that payload here will always be an AuthorizeTransaction Payload, but the type guard lets Typescript guarantee it
        if (isSuccessful || !isAuthorizeTransactionPayload(payload)) {
            return CONST.MULTIFACTOR_AUTHENTICATION.CALLBACK_RESPONSE.SHOW_OUTCOME_SCREEN;
        }
        // The approval stands, and the outcome screen reports it as approved. This is also how the server answers a re-sent approve whose first answer was lost.
        if (callbackInput.reason === CONST.MULTIFACTOR_AUTHENTICATION.REASON.CLIENT_ERRORS.ALREADY_APPROVED_APPROVE_ATTEMPTED) {
            return CONST.MULTIFACTOR_AUTHENTICATION.CALLBACK_RESPONSE.SHOW_OUTCOME_SCREEN;
        }
        if (callbackInput.reason === CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.UNCONFIRMED) {
            forgetLocallyProcessed3DSTransactionReview(payload.transactionID);
        } else if (!callbackInput.isCancelConfirmed) {
            fireAndForgetDenyTransaction({transactionID: payload.transactionID});
        }

        return CONST.MULTIFACTOR_AUTHENTICATION.CALLBACK_RESPONSE.SHOW_OUTCOME_SCREEN;
    },
    successScreen: <ApprovedTransactionSuccessScreen />,
    defaultClientFailureScreen: <ApproveTransactionClientFailureScreen />,
    defaultServerFailureScreen: <ApproveTransactionServerFailureScreen />,
    /**
     * Called when the user confirms they want to exit the flow (via the cancel confirmation modal).
     * Unlike `callback` which fire-and-forgets the deny (because the outcome screen will be shown regardless),
     * onCancel awaits denyTransaction so the returned reason determines which outcome screen is displayed.
     */
    onCancel: async (payload) => {
        if (!isAuthorizeTransactionPayload(payload)) {
            return createLocalMFAError(CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.CANCELED, undefined);
        }
        const {httpStatusCode, reason, message} = await denyTransaction({transactionID: payload.transactionID});
        return createMFAErrorFromApiResponse(httpStatusCode, reason ?? CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.CANCELED, message);
    },
    failureScreens: {
        [CONST.MULTIFACTOR_AUTHENTICATION.REASON.FLOW_OUTCOMES.TRANSACTION_DENIED]: <DeniedTransactionSuccessScreen />,
        [CONST.MULTIFACTOR_AUTHENTICATION.REASON.CLIENT_ERRORS.TRANSACTION_EXPIRED]: <OutOfTimeFailureScreen />,
        [CONST.MULTIFACTOR_AUTHENTICATION.REASON.CLIENT_ERRORS.ALREADY_APPROVED_APPROVE_ATTEMPTED]: <ApprovedTransactionSuccessScreen />,
        [CONST.MULTIFACTOR_AUTHENTICATION.REASON.CLIENT_ERRORS.ALREADY_DENIED_DENY_ATTEMPTED]: <DeniedTransactionSuccessScreen />,
        [CONST.MULTIFACTOR_AUTHENTICATION.REASON.CLIENT_ERRORS.ALREADY_APPROVED_DENY_ATTEMPTED]: <AlreadyReviewedFailureScreen />,
        [CONST.MULTIFACTOR_AUTHENTICATION.REASON.CLIENT_ERRORS.ALREADY_DENIED_APPROVE_ATTEMPTED]: <AlreadyReviewedFailureScreen />,
        [CONST.MULTIFACTOR_AUTHENTICATION.REASON.CLIENT_ERRORS.ALREADY_REVIEWED]: <AlreadyReviewedFailureScreen />,

        // Local errors (not returned by the backend API)
        [CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.NO_AUTHENTICATION_METHODS_ENROLLED]: (
            <NoEligibleMethodsFailureScreen headerTitle="multifactorAuthentication.reviewTransaction.transactionFailed" />
        ),
        [CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.AUTHENTICATION_TYPE_NOT_SUPPORTED]: (
            <UnsupportedDeviceFailureScreen headerTitle="multifactorAuthentication.reviewTransaction.transactionFailed" />
        ),
    },
    modals: {
        cancelConfirmation: AuthorizeTransactionCancelConfirmModal,
    },
} as const satisfies MultifactorAuthenticationScenarioCustomConfig<Payload>;

export type {Payload};
