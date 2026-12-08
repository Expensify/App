import type {SubPageProps} from '@hooks/useSubPage/types';

import type CONST from '@src/CONST';
import type {InternationalBankAccountForm} from '@src/types/form';
import type {CorpayFieldsMap} from '@src/types/onyx/CorpayFields';

import type {ValueOf} from 'type-fest';

/** The Corpay fields of each page. A page with no fields has no entry. */
type CorpayFieldsMapByPage = Partial<Record<ValueOf<typeof CONST.CORPAY_FIELDS.PAGE_NAME>, CorpayFieldsMap>>;

type CustomSubPageProps = SubPageProps & {
    formValues: InternationalBankAccountForm;

    /** Fields map for the step rendering */
    fieldsMap: CorpayFieldsMapByPage;
};

export default CustomSubPageProps;
export type {CorpayFieldsMapByPage};
