import type {Errors} from './OnyxCommon';

/** A direct-debit authorization of a bank account that the server has not recorded yet */
type WiseUnsavedPaymentInstrument = {
    /** The instrument Wise created for the authorization. Wise names it only in its redirect and refuses to authorize the bank account again, so a failed save is retried with it. Missing when the redirect named none. */
    paymentInstrumentID?: string;

    /** Why the last save of the authorization failed */
    errors?: Errors | null;
};

export default WiseUnsavedPaymentInstrument;
