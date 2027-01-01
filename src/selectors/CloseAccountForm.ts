import type {CloseAccountForm} from '@src/types/form';

import type {OnyxEntry} from 'react-native-onyx';

const reasonForLeavingSelector = (form: OnyxEntry<CloseAccountForm>) => form?.reasonForLeaving;

// eslint-disable-next-line hosted/prefer-default-export -- Selectors for one Onyx key share a file and export by name.
export {reasonForLeavingSelector};
