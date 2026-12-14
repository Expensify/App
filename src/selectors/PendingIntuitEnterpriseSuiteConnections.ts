import type {PendingIntuitEnterpriseSuiteConnections} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

/** Whether the workspace's latest QuickBooks Online connect flow was started for Intuit Enterprise Suite */
const isIntuitEnterpriseSuiteConnectionPendingSelector = (policyID: string | undefined) => (connections: OnyxEntry<PendingIntuitEnterpriseSuiteConnections>) =>
    !!policyID && !!connections?.[policyID];

export default isIntuitEnterpriseSuiteConnectionPendingSelector;
