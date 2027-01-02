import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

/** Picklist */
type Picklist = Array<{
    id: string;
    name: string;
    stringValue: string;
}>;

/** CorpayOnboardingFields */
type CorpayOnboardingFields = {
    /** Fields for step 3 */
    company: string[];

    /** Fields for step 4 */
    beneficialOwnerFields: string[];

    /** Fields for step 5 */
    companyDirectorFields: string[];

    /**  Fields for step 5 */
    director: string[];

    /** Fields for step 4 */
    owner: string[];

    /** Country the fields were fetched for. The App sets it, so the flow only fetches the fields again when the country changes */
    countryISO?: string;

    /** Picklists for step 3 */
    picklists: Partial<Record<ValueOf<typeof CONST.NON_USD_BANK_ACCOUNT.BUSINESS_INFO_STEP.PICKLIST>, Picklist>>;
};

export type {CorpayOnboardingFields, Picklist};
