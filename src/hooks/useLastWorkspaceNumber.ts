import memoize from '@libs/memoize';

import ONYXKEYS from '@src/ONYXKEYS';
import {displayNameSelector} from '@src/selectors/PersonalDetails';
import {lastWorkspaceNumberSelector} from '@src/selectors/Policy';
import {emailSelector} from '@src/selectors/Session';
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import usePersonalDetailByLogin from './usePersonalDetailByLogin';

// Every Pay row mounts this hook, so share one scan per policy collection snapshot instead of scanning per subscriber.
const getLastWorkspaceNumber = memoize(lastWorkspaceNumberSelector, {maxSize: 2, equality: 'shallow', monitoringName: 'lastWorkspaceNumberSelector'});

function useLastWorkspaceNumber(email?: string) {
    const [sessionEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const {translate} = useLocalize();
    const resolvedEmail = email ?? sessionEmail ?? '';
    const userDisplayName = usePersonalDetailByLogin(resolvedEmail, displayNameSelector);
    const selector = (policies: OnyxCollection<Policy>) => getLastWorkspaceNumber(policies, resolvedEmail, userDisplayName, translate);
    const [lastWorkspaceNumber] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector});
    return lastWorkspaceNumber;
}

export default useLastWorkspaceNumber;
