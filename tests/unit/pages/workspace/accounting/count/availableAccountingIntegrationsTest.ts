import {getAvailableAccountingIntegrations} from '@pages/workspace/accounting/utils';

import CONST from '@src/CONST';
import type {Beta, Policy} from '@src/types/onyx';

import createMock from '../../../../../utils/createMock';

const POLICY_ID = 'policy123';

function betaChecker(enabledBetas: Beta[]) {
    return (beta: Beta) => enabledBetas.includes(beta);
}

describe('COUNT availability', () => {
    it('hides COUNT from a workspace without the COUNT beta', () => {
        // Given a workspace that isn't connected to COUNT, for a user outside the COUNT beta
        const policy = createMock<Policy>({id: POLICY_ID});

        // When the accounting integrations the workspace can use are listed
        const integrations = getAvailableAccountingIntegrations(policy, betaChecker([]));

        // Then COUNT is left out, because it's still behind its beta
        expect(integrations).not.toContain(CONST.POLICY.CONNECTIONS.NAME.COUNT);
    });

    it('offers COUNT to a user in the COUNT beta', () => {
        // Given a workspace that isn't connected to COUNT, for a user in the COUNT beta
        const policy = createMock<Policy>({id: POLICY_ID});

        // When the accounting integrations the workspace can use are listed
        const integrations = getAvailableAccountingIntegrations(policy, betaChecker([CONST.BETAS.COUNT]));

        // Then COUNT is included
        expect(integrations).toContain(CONST.POLICY.CONNECTIONS.NAME.COUNT);
    });

    it('keeps COUNT for a workspace that is already connected to it', () => {
        // Given a workspace connected to COUNT, viewed by an admin outside the COUNT beta
        const policy = createMock<Policy>({
            id: POLICY_ID,
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.COUNT]: {
                    config: {isConfigured: true, enableNewCategories: false},
                },
            },
        });

        // When the accounting integrations the workspace can use are listed
        const integrations = getAvailableAccountingIntegrations(policy, betaChecker([]));

        // Then COUNT is still included, so the admin can manage or disconnect the existing connection
        expect(integrations).toContain(CONST.POLICY.CONNECTIONS.NAME.COUNT);
    });
});
