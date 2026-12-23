import type {Network} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

const shouldFailAllRequestsSelector = (network: OnyxEntry<Network>) => !!network?.shouldFailAllRequests;

// eslint-disable-next-line hosted/prefer-default-export -- additional selectors may be added here
export {shouldFailAllRequestsSelector};
