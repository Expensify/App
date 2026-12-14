import type {Errors} from './OnyxCommon';

/** A direct-debit authorization of a bank account that the server has not recorded yet */
type WiseUnsavedPaymentInstrument = {
    /** Why the last save of the authorization failed */
    errors?: Errors | null;
};

export default WiseUnsavedPaymentInstrument;
