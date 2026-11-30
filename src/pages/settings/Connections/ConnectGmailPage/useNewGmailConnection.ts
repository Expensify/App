/**
 * Tells the Gmail connect page when Google's sign-in left a working connection that wasn't there when the user tapped Set up now.
 */
import useOnyx from '@hooks/useOnyx';

import {getWorkingGmailConnectionIDs} from '@libs/OAuthConnectionUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import {useState} from 'react';

function useNewGmailConnection() {
    const [workingConnectionIDs = getEmptyArray<string>()] = useOnyx(ONYXKEYS.NVP_PRIVATE_OAUTH_CONNECTIONS, {selector: getWorkingGmailConnectionIDs});
    const [connectionIDsBeforeSetup, setConnectionIDsBeforeSetup] = useState<string[]>();

    const hasNewConnection = !!connectionIDsBeforeSetup && workingConnectionIDs.some((connectionID) => !connectionIDsBeforeSetup.includes(connectionID));

    const startWatching = () => setConnectionIDsBeforeSetup(workingConnectionIDs);

    return {hasNewConnection, startWatching};
}

export default useNewGmailConnection;
