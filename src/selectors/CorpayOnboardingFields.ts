import type {CorpayOnboardingFields} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

const corpayOnboardingFieldsCountrySelector = (corpayOnboardingFields: OnyxEntry<CorpayOnboardingFields>) => corpayOnboardingFields?.countryISO;

export default corpayOnboardingFieldsCountrySelector;
