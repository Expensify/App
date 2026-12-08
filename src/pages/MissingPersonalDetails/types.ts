import type {SubPageProps} from '@hooks/useSubPage/types';

import type {PersonalDetailsForm} from '@src/types/form';

type CustomSubPageProps = SubPageProps & {
    personalDetailsValues: PersonalDetailsForm;

    /** Whether the flow should collect a PIN */
    shouldCollectPIN: boolean;
};

// eslint-disable-next-line import/prefer-default-export
export type {CustomSubPageProps};
