import type CONST_APP from '@src/CONST';

import type {CONST} from 'expensify-common';
import type {ValueOf} from 'type-fest';

import type * as OnyxCommon from './OnyxCommon';

/** The flow a validateCode was requested for */
type ValidateCodeReason =
    | ValueOf<typeof CONST.VALIDATE_CODE_REASONS>
    | typeof CONST_APP.EXPENSIFY_CARD.APPROVE_DIGITAL_WALLET_VALIDATE_CODE_REASON
    | typeof CONST_APP.EXPENSIFY_CARD.ACTIVATE_CARD_VALIDATE_CODE_REASON
    | typeof CONST_APP.CHANGE_ALERT_LOGIN_VALIDATE_CODE_REASON;

/** Model of action to receive validateCode */
type VerifyValidateCodeAction = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** Epoch-ms timestamp of when the validateCode was last requested for any validateCode flow */
        lastValidateCodeRequestedAt?: number;

        /** The flow the last validateCode was requested for */
        lastValidateCodeReason?: ValidateCodeReason | null;

        /** Field-specific server side errors keyed by microtime */
        errorFields?: OnyxCommon.ErrorFields;

        /** Whether the validateCode is sending */
        isLoading?: boolean;

        /** Epoch-ms time until which the server rejects new validate code requests for this account because too many were sent */
        validateCodeRetryAt?: number;
    },
    'actionVerified'
>;

export default VerifyValidateCodeAction;
export type {ValidateCodeReason};
