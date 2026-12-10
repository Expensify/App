import type {DynamicFormSchema} from './DynamicFormField';
import type {Errors} from './OnyxCommon';

/**
 * The employee bank-account form for one country and currency, as Wise defines it. The server translates Wise's account
 * requirements into DynamicForm pages, replaces the key whenever the employee changes a field marked refreshOnChange, and never stores it.
 */
type WiseBankAccountFields = {
    /** ISO 3166-1 alpha-2 code of the country the account is held in */
    country?: string;

    /** ISO 4217 code of the account's currency */
    currency?: string;

    /** Wise's recipient account type the form is for, such as sort_code, aba or swift_code. When more than one local rail fits, the schema carries a payoutType select under the currency and this is the one shown */
    payoutType?: string;

    /** The form's pages as the server groups them */
    schema?: DynamicFormSchema;

    /** GetWiseBankAccountFields is in flight, for the first form of a country or after a field marked refreshOnChange changed */
    isLoading?: boolean;

    /** Errors from the last fetch */
    errors?: Errors;

    /** The answers the form was last sent with, serialized by the App, so the screen can tell whether the bank's check of the holder's name still applies */
    nameCheckedAnswers?: string;
};

export default WiseBankAccountFields;
