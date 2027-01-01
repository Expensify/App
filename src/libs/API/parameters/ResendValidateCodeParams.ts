import type CONST_APP from '@src/CONST';

import type {CONST} from 'expensify-common';
import type {ValueOf} from 'type-fest';

type ResendValidateCodeBaseParams = {
    // Exclude reasons that require parameters - redefine them as separate types below to enforce their parameters are always passed
    reasonCode: Exclude<
        ValueOf<typeof CONST.VALIDATE_CODE_REASONS>,
        | typeof CONST.VALIDATE_CODE_REASONS.REVEAL_CARD_DETAILS
        | typeof CONST.VALIDATE_CODE_REASONS.REPLACE_CARD
        | typeof CONST.VALIDATE_CODE_REASONS.REPORT_CARD_FRAUD
        | typeof CONST.VALIDATE_CODE_REASONS.ADD_DELEGATE
        | typeof CONST.VALIDATE_CODE_REASONS.UPDATE_DELEGATE
    >;
};

type ResendValidateCodeForRevealCardDetailsParams = {
    reasonCode: typeof CONST.VALIDATE_CODE_REASONS.REVEAL_CARD_DETAILS;
    reasonCardID: number;
};

type ResendValidateCodeForReplaceCardParams = {
    reasonCode: typeof CONST.VALIDATE_CODE_REASONS.REPLACE_CARD;
    reasonCardID: number;
};

type ResendValidateCodeForReportCardFraudParams = {
    reasonCode: typeof CONST.VALIDATE_CODE_REASONS.REPORT_CARD_FRAUD;
    reasonCardID: number;
};

// Lives in our own CONST until the reason is added to expensify-common's VALIDATE_CODE_REASONS
type ResendValidateCodeForApproveDigitalWalletParams = {
    reasonCode: typeof CONST_APP.EXPENSIFY_CARD.APPROVE_DIGITAL_WALLET_VALIDATE_CODE_REASON;
    reasonCardID: number;
};

// Lives in our own CONST until the reason is added to expensify-common's VALIDATE_CODE_REASONS
type ResendValidateCodeForEnableTwoFactorAuthParams = {
    reasonCode: typeof CONST_APP.ENABLE_TWO_FACTOR_AUTH_VALIDATE_CODE_REASON;
};

// Lives in our own CONST until the reason is added to expensify-common's VALIDATE_CODE_REASONS
type ResendValidateCodeForActivateCardParams = {
    reasonCode: typeof CONST_APP.EXPENSIFY_CARD.ACTIVATE_CARD_VALIDATE_CODE_REASON;
};

// Lives in our own CONST until the reason is added to expensify-common's VALIDATE_CODE_REASONS
type ResendValidateCodeForChangeAlertLoginParams = {
    reasonCode: typeof CONST_APP.CHANGE_ALERT_LOGIN_VALIDATE_CODE_REASON;
};

type ResendValidateCodeForAddDelegateParams = {
    reasonCode: typeof CONST.VALIDATE_CODE_REASONS.ADD_DELEGATE;
    reasonTargetEmail: string;
};

type ResendValidateCodeForUpdateDelegateParams = {
    reasonCode: typeof CONST.VALIDATE_CODE_REASONS.UPDATE_DELEGATE;
    reasonTargetEmail: string;
};

// Will be removed eventually
type ResendValidateCodeNotYetImplementedParams = {
    reasonCode: null;
};

type ResendValidateCodeReasonParams =
    | ResendValidateCodeBaseParams
    | ResendValidateCodeNotYetImplementedParams
    | ResendValidateCodeForRevealCardDetailsParams
    | ResendValidateCodeForReplaceCardParams
    | ResendValidateCodeForReportCardFraudParams
    | ResendValidateCodeForApproveDigitalWalletParams
    | ResendValidateCodeForEnableTwoFactorAuthParams
    | ResendValidateCodeForActivateCardParams
    | ResendValidateCodeForChangeAlertLoginParams
    | ResendValidateCodeForAddDelegateParams
    | ResendValidateCodeForUpdateDelegateParams;

type ResendValidateCodeParams = ResendValidateCodeReasonParams & {
    /** The login that receives the security code when the caller specifies a destination. */
    email?: string;
};

export default ResendValidateCodeParams;
export type {ResendValidateCodeReasonParams};
