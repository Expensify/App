import {getActiveAdminWorkspaces, getActivePolicies} from '@libs/PolicyUtils';
import type {getGroupPoliciesWhereReportCanBeCreated as GetGroupPoliciesWhereReportCanBeCreated} from '@libs/PolicyUtils';
import createPolicyCollectionFilter from '@libs/PolicyUtils/createPolicyCollectionFilter';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import createMock from '../utils/createMock';

const adminLogin = 'admin@example.com';

function createPolicies(names: string[]): NonNullable<OnyxCollection<Policy>> {
    return Object.fromEntries(
        names.map((name, index) => [
            `${ONYXKEYS.COLLECTION.POLICY}${index}`,
            createMock<Policy>({id: String(index), name, type: CONST.POLICY.TYPE.TEAM, role: CONST.POLICY.ROLE.ADMIN, owner: adminLogin}),
        ]),
    );
}

function createNameFilter() {
    const isMatch = jest.fn((policy: Policy, prefix: string) => !!policy.name?.startsWith(prefix));
    return {isMatch, filter: createPolicyCollectionFilter(isMatch)};
}

describe('createPolicyCollectionFilter', () => {
    it('should share one result between callers of the same snapshot', () => {
        // Given a frozen collection, like the snapshot Onyx hands to every subscriber
        const policies = Object.freeze(createPolicies(['Alpha', 'Beta']));
        const {isMatch, filter} = createNameFilter();

        // When several subscribers ask the same question about it
        const first = filter(policies, 'A');
        const second = filter(policies, 'A');

        // Then each policy is checked once and every caller gets the same array
        expect(isMatch).toHaveBeenCalledTimes(2);
        expect(second).toBe(first);
        expect(first.map((policy) => policy.name)).toEqual(['Alpha']);
    });

    it('should recheck only the policy a write replaced', () => {
        // Given a filter that has seen a collection
        const policies = Object.freeze(createPolicies(['Alpha', 'Beta', 'Gamma']));
        const {isMatch, filter} = createNameFilter();
        filter(policies, 'A');
        isMatch.mockClear();

        // When a write renames one policy, giving it a new reference as Onyx does
        const renamed = createMock<Policy>({...policies[`${ONYXKEYS.COLLECTION.POLICY}1`], name: 'Avocado'});
        const result = filter(Object.freeze({...policies, [`${ONYXKEYS.COLLECTION.POLICY}1`]: renamed}), 'A');

        // Then only that policy is checked and the result keeps collection order
        expect(isMatch).toHaveBeenCalledTimes(1);
        expect(result.map((policy) => policy.name)).toEqual(['Alpha', 'Avocado']);
    });

    it('should not cache a collection that is not frozen', () => {
        // Given a collection the caller may still change after the call
        const policies = createPolicies(['Alpha']);
        const {isMatch, filter} = createNameFilter();

        // When it is asked about twice
        filter(policies, 'A');
        filter(policies, 'A');

        // Then every policy is checked each time, because a cached answer could go stale
        expect(isMatch).toHaveBeenCalledTimes(2);
    });

    it('should keep the results of policy helpers separate per login', () => {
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
