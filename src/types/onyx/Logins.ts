import type {ErrorFields, OnyxValueWithOfflineFeedback} from './OnyxCommon';

/** Model of user login data */
type Login = OnyxValueWithOfflineFeedback<
    {
        /** The timestamp of when this login was created */
        created: string;

        /** The owner of this login */
        accountID: number;

        /** The ID for the partner for this login (either Expensify itself or another 3rd party service)  */
        partnerID: number;

        /** This login's unique user ID for this partner */
        partnerUserID: string;

        /** Most recent timestamp of when this login was used */
        lastLogin: string;

        /** Timestamp of when this login was validated */
        validatedDate: string | null;

        /** Whether the user validation code was sent */
        validateCodeSent?: boolean;

        /** Epoch-ms time until which the server rejects new validate code requests for this login because too many were sent */
        validateCodeRetryAt?: number;

        /** Name of the Integration Server OAuth partner (e.g. Acme) this login was issued to, only set on those logins */
        integrationPartnerName?: string;

        /** Additional name-value pairs for this login */
        additionalData?: {
            /** The app version used where this account is logged in */
            // eslint-disable-next-line @typescript-eslint/naming-convention
            app_version: string;

            /** The device name where this account is logged in */
            deviceName: string;

            /** The device version where this account is logged in */
            deviceVersion?: string;

            /** The partnerID of the ancestor login associated with this one. Note: this may just be a reference to the current login */
            infiniteLoginRoot?: string;

            /** The device OS where this account is logged in */
            os: string;

            /** The device OS version where this account is logged in */
            osVersion: string;

            /** Timestamp of when this device info was collected */
            timestamp: string;

            /** Whether this login gets the account's time-sensitive alerts instead of the default contact method */
            isAlertLogin?: boolean;

            /** Whether this phone login gets its time-sensitive alerts over WhatsApp instead of SMS */
            isWhatsAppAlert?: boolean;
        };

        errorFields?: ErrorFields<'revoke' | 'validateCodeSent' | 'addedLogin' | 'validateLogin' | 'defaultLogin' | 'alertLogin' | 'deletedLogin' | 'whatsAppPreference'>;
    },
    'defaultLogin' | 'alertLogin' | 'validateLogin' | 'addedLogin' | 'deletedLogin' | 'validateCodeSent' | 'whatsAppPreference'
>;

/** Record of user login data, indexed by partnerID_partnerUserID */
type Logins = Record<string, Login>;

export type {Login};
export default Logins;
