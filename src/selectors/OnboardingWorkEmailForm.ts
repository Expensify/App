import type {OnboardingWorkEmailForm} from '@src/types/form';
import INPUT_IDS from '@src/types/form/OnboardingWorkEmailForm';

import type {OnyxEntry} from 'react-native-onyx';

const onboardingWorkEmailSelector = (form: OnyxEntry<OnboardingWorkEmailForm>) => form?.[INPUT_IDS.ONBOARDING_WORK_EMAIL];

// eslint-disable-next-line import/prefer-default-export -- additional selectors may be added here
export {onboardingWorkEmailSelector};
