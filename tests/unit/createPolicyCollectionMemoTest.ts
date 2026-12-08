import {getActiveAdminWorkspaces, getActivePolicies} from '@libs/PolicyUtils';
import type {getGroupPoliciesWhereReportCanBeCreated as GetGroupPoliciesWhereReportCanBeCreated} from '@libs/PolicyUtils';
import createPolicyCollectionMemo from '@libs/PolicyUtils/createPolicyCollectionMemo';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import createMock from '../utils/createMock';

const adminLogin = 'admin@example.com';

function createPolicies(names: string[]): OnyxCollection<Policy> {
    return Object.fromEntries(
        names.map((name, index) => [
            `${ONYXKEYS.COLLECTION.POLICY}${index}`,
            createMock<Policy>({id: String(index), name, type: CONST.POLICY.TYPE.TEAM, role: CONST.POLICY.ROLE.ADMIN, owner: adminLogin}),
        ]),
    );
}

describe('createPolicyCollectionMemo', () => {
    it('should compute once per frozen collection and cache key', () => {
        // Given a frozen collection, like the snapshot Onyx hands to every subscriber
        const policies = Object.freeze(createPolicies(['A', 'B']));
        const memo = createPolicyCollectionMemo<string[]>();
        const compute = jest.fn(() => ['result']);

        // When several subscribers ask the same question about it
        const first = memo(policies, 'question', compute);
        const second = memo(policies, 'question', compute);

        // Then they share one scan and one result
        expect(compute).toHaveBeenCalledTimes(1);
        expect(second).toBe(first);
    });

    it('should compute again for a different cache key or a new collection', () => {
        // Given a cached answer for one collection
        const policies = Object.freeze(createPolicies(['A']));
        const memo = createPolicyCollectionMemo<string[]>();
        const compute = jest.fn(() => ['result']);
        memo(policies, 'question', compute);

        // When a different question is asked, or Onyx hands out a new snapshot after a write
        memo(policies, 'otherQuestion', compute);
        memo(Object.freeze(createPolicies(['A'])), 'question', compute);

        // Then each one is computed, so a write never serves the previous answer
        expect(compute).toHaveBeenCalledTimes(3);
    });

    it('should not cache a collection that is not frozen', () => {
        // Given a collection the caller may still change after the call
        const policies = createPolicies(['A']);
        const memo = createPolicyCollectionMemo<string[]>();
        const compute = jest.fn(() => ['result']);

        // When it is asked about twice
        memo(policies, 'question', compute);
        memo(policies, 'question', compute);

        // Then nothing is cached, because a cached answer could go stale
        expect(compute).toHaveBeenCalledTimes(2);
    });

    it('should keep the cached results of policy helpers separate per login', () => {
        // Given a frozen collection where only one login belongs to the workspace
        const policies = Object.freeze({
            [`${ONYXKEYS.COLLECTION.POLICY}1`]: createMock<Policy>({
                id: '1',
                name: 'Workspace',
                type: CONST.POLICY.TYPE.TEAM,
                employeeList: {[adminLogin]: {email: adminLogin, role: CONST.POLICY.ROLE.ADMIN}},
            }),
        });

        // When two logins ask for their active and admin workspaces
        const adminPolicies = getActivePolicies(policies, adminLogin);
        const strangerPolicies = getActivePolicies(policies, 'stranger@example.com');

        // Then each login gets its own answer, and asking again reuses it
        expect(adminPolicies).toHaveLength(1);
        expect(strangerPolicies).toHaveLength(0);
        expect(getActivePolicies(policies, adminLogin)).toBe(adminPolicies);
        expect(getActiveAdminWorkspaces(policies, adminLogin)).toHaveLength(1);
    });

    it('should not serve a stale report-creation list once the environment resolves', async () => {
        // Given the environment is still resolving, so the Teachers Unite check falls back to the test policy ID
        let resolveEnvironment: (environment: string) => void = () => {};
        const environmentPromise = new Promise<string>((resolve) => {
            resolveEnvironment = resolve;
        });
        let getGroupPoliciesWhereReportCanBeCreated: typeof GetGroupPoliciesWhereReportCanBeCreated = () => [];
        jest.isolateModules(() => {
            jest.doMock('@libs/Environment/getEnvironment', () => () => environmentPromise);
            ({getGroupPoliciesWhereReportCanBeCreated} = jest.requireActual<{getGroupPoliciesWhereReportCanBeCreated: typeof GetGroupPoliciesWhereReportCanBeCreated}>('@libs/PolicyUtils'));
        });
        const policies = Object.freeze({
            [`${ONYXKEYS.COLLECTION.POLICY}${CONST.TEACHERS_UNITE.PROD_POLICY_ID}`]: createMock<Policy>({
                id: CONST.TEACHERS_UNITE.PROD_POLICY_ID,
                name: 'PROD Teachers Unite',
                type: CONST.POLICY.TYPE.TEAM,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: adminLogin,
            }),
        });
        expect(getGroupPoliciesWhereReportCanBeCreated(policies, adminLogin)).toHaveLength(1);

        // When the environment resolves to production for the same collection snapshot
        resolveEnvironment(CONST.ENVIRONMENT.PRODUCTION);
        await environmentPromise;

        // Then the production Teachers Unite workspace is excluded instead of coming back from the cache
        expect(getGroupPoliciesWhereReportCanBeCreated(policies, adminLogin)).toHaveLength(0);
    });
});
