import {openPolicyAccountingPage} from '@libs/actions/PolicyConnections';
import {read} from '@libs/API';
import {READ_COMMANDS} from '@libs/API/types';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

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

    it('marks the read as loading, and only a successful read as loaded', () => {
        // Given a workspace whose connection data hasn't been read

        // When the connection data is read
        openPolicyAccountingPage(POLICY_ID);

        // Then the read tracks its loading state and every answer settles it, so a caller can tell a fetch on its way from one that failed
        const loadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE}${POLICY_ID}`;
        expect(mockRead).toHaveBeenCalledWith(
            READ_COMMANDS.OPEN_POLICY_ACCOUNTING_PAGE,
            {policyID: POLICY_ID},
            expect.objectContaining({
                optimisticData: [{onyxMethod: Onyx.METHOD.MERGE, key: loadingStateKey, value: {isLoading: true}}],
                successData: expect.arrayContaining([{onyxMethod: Onyx.METHOD.MERGE, key: loadingStateKey, value: {hasOnceLoaded: true}}]),
                finallyData: [{onyxMethod: Onyx.METHOD.MERGE, key: loadingStateKey, value: {isLoading: false}}],
            }),
        );
    });
});
