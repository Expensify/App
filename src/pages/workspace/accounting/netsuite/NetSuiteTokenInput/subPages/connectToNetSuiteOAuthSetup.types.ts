import type {Session} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

type ConnectToNetSuiteOAuthSetup = (policyID: string, accountID: string, environmentURL: string, isMigration: boolean | undefined, session: OnyxEntry<Session>) => void;

export default ConnectToNetSuiteOAuthSetup;
