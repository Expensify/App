import type * as OnyxCommon from './OnyxCommon';

/** Model of user login data */
type Login = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** Phone/Email associated with user */
        partnerUserID?: string;

        partnerName?: string;

        /** Date login was validated, used to show info indicator status */
        validatedDate?: string;

        /** Whether the user validation code was sent */
        validateCodeSent?: boolean;

        /** Epoch-ms time until which the server rejects new validate code requests for this login because too many were sent */
        validateCodeRetryAt?: number;

        /** Whether this login gets the account's time-sensitive alerts instead of the default contact method */
        isAlertLogin?: boolean;

        /** Whether this phone login gets its time-sensitive alerts over WhatsApp instead of SMS */
        isWhatsAppAlert?: boolean;

        /** Field-specific server side errors keyed by microtime */
        errorFields?: OnyxCommon.ErrorFields;
    },
    'defaultLogin' | 'alertLogin' | 'validateLogin' | 'addedLogin' | 'deletedLogin' | 'whatsAppPreference'
>;

/** Record of user login data, indexed by partnerUserID */
type LoginList = Record<string, Login>;

export default Login;
export type {LoginList};
