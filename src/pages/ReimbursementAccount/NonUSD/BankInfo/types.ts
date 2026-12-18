import type {SubPageProps} from '@hooks/useSubPage/types';

import type {Country} from '@src/CONST';
import type {CorpayFields} from '@src/types/onyx/CorpayFields';

type BankInfoSubStepProps = SubPageProps & {
    corpayFields?: CorpayFields;
    preferredMethod?: string;
    accountHolderCountry?: Country | '';
    onAccountHolderCountryChange?: (country: Country | '') => void;
    policyID?: string;
};

export default BankInfoSubStepProps;
