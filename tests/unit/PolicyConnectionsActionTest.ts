import {openPolicyAccountingPage} from '@libs/actions/PolicyConnections';
import {read} from '@libs/API';
import {READ_COMMANDS} from '@libs/API/types';
import {setForceOffline} from '@libs/NetworkState';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

/** The connection data read tracks its loading state, so it must never leave that state in flight when it can't get an answer */

jest.mock('@libs/API');
jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {isHybridApp: () => false},
}));

const mockRead = jest.mocked(read);
const POLICY_ID = 'policy-connections-action-policy';

describe('openPolicyAccountingPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    afterEach(() => {
        setForceOffline(false);
    });

    it('marks the read as loading, and only a successful read as loaded', () => {
        // Given a device that is online

        // When the connection data is read
        openPolicyAccountingPage(POLICY_ID);

        // Then the read tracks its loading state, so a caller can tell a fetch on its way from one that failed
        const loadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE}${POLICY_ID}`;
        expect(mockRead).toHaveBeenCalledWith(
            READ_COMMANDS.OPEN_POLICY_ACCOUNTING_PAGE,
            {policyID: POLICY_ID},
            expect.objectContaining({
                optimisticData: [{onyxMethod: Onyx.METHOD.MERGE, key: loadingStateKey, value: {isLoading: true}}],
                successData: expect.arrayContaining([{onyxMethod: Onyx.METHOD.MERGE, key: loadingStateKey, value: {isLoading: false, hasOnceLoaded: true}}]),
                failureData: expect.arrayContaining([{onyxMethod: Onyx.METHOD.MERGE, key: loadingStateKey, value: {isLoading: false}}]),
            }),
        );
    });

    it("doesn't send the read offline", () => {
        // Given a device that is offline
        setForceOffline(true);

        // When the connection data is read
        openPolicyAccountingPage(POLICY_ID);

        // Then nothing is sent, since an offline read is discarded and would leave its loading state in flight for the rest of the session
        expect(mockRead).not.toHaveBeenCalled();
    });
});
