import type {JoinablePolicies} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

/** Whether any workspace access request is awaiting approval. */
const hasPendingJoinRequestSelector = (joinablePolicies: OnyxEntry<JoinablePolicies>): boolean => Object.values(joinablePolicies ?? {}).some((policy) => policy.hasPendingAccess);

export default hasPendingJoinRequestSelector;
