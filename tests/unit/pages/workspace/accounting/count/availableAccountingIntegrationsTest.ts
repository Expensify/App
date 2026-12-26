import {getAvailableAccountingIntegrations} from '@pages/workspace/accounting/utils';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import createMock from '../../../../../utils/createMock';

const POLICY_ID = 'policy123';

describe('COUNT availability', () => {
    it('offers COUNT to a workspace without any beta', () => {
        // Given a workspace that isn't connected to COUNT, for a user without any beta
        const policy = createMock<Policy>({id: POLICY_ID});

        // When the accounting integrations the workspace can use are listed
        const integrations = getAvailableAccountingIntegrations(policy, () => false);

        // Then COUNT is included, because the integration is done and no longer sits behind a beta
        expect(integrations).toContain(CONST.POLICY.CONNECTIONS.NAME.COUNT);
    });
});
