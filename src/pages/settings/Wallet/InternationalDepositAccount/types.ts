import type {SubPageProps} from '@hooks/useSubPage/types';

import type CONST from '@src/CONST';
import type {CorpayFieldsMap} from '@src/types/onyx/CorpayFields';

import type {ValueOf} from 'type-fest';

/** The Corpay fields of each page. A page with no fields has no entry. */
type CorpayFieldsMapByPage = Partial<Record<ValueOf<typeof CONST.CORPAY_FIELDS.PAGE_NAME>, CorpayFieldsMap>>;

/** Form values by field ID. A field the selected country does not use is undefined, which clears its draft value. */
type InternationalBankAccountFormValues = Partial<Record<string, string>> & {
    /** Empty when no country is known yet */
    bankCountry: string;
};

type CustomSubPageProps = SubPageProps & {
    formValues: InternationalBankAccountFormValues;

    /** Fields map for the step rendering */
    fieldsMap: CorpayFieldsMapByPage;
};

export default CustomSubPageProps;
export type {CorpayFieldsMapByPage, InternationalBankAccountFormValues};
