/* eslint-disable hosted/naming-convention */
import {generateDefaultWorkspaceName} from '@libs/actions/Policy/PolicyDraft';
import {canSendInvoice, shouldShowPolicy} from '@libs/PolicyUtils';
import {getDefaultAvatarURL} from '@libs/UserAvatarUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import {
    billingRestrictionPolicySelector,
    createAdminPoliciesSelector,
    createFilteredPoliciesInfoSelector,
    createIOURequestStartPoliciesSelector,
    createMemberCustomFieldsSelector,
    createPoliciesByIDsSelector,
    homeAndOfficeCommuterExclusionPolicyNameSelector,
    isAdminForPolicyByIDSelector,
    lastWorkspaceNumberSelector,
    policyMapper,
    policyNameSelector,
    workspaceListDataSelector,
} from '@src/selectors/Policy';
import type {Policy} from '@src/types/onyx';

import {translateLocal} from 'tests/utils/TestHelper';

import createMock from '../utils/createMock';

const buildPolicy = (policy: Partial<Policy>): Policy => createMock<Policy>(policy);

describe('lastWorkspaceNumberSelector', () => {
    const email = 'jdoe@expensify.com';
    const displayName = 'Expensify';
    const workspaceName = `${displayName} Workspace`;

    beforeAll(() => IntlStore.load(CONST.LOCALES.DEFAULT));

    it('should return undefined when there are no policies', () => {
        expect(lastWorkspaceNumberSelector({}, email, displayName, translateLocal)).toBeUndefined();
    });

    it('should return undefined when email is invalid', () => {
        expect(lastWorkspaceNumberSelector({}, 'invalid-email', displayName, translateLocal)).toBeUndefined();
    });

    it('should return 0 when there is a matching workspace without a number', () => {
        const policies = {
            [`${ONYXKEYS.COLLECTION.POLICY}1`]: buildPolicy({name: workspaceName}),
        };
        expect(lastWorkspaceNumberSelector(policies, email, displayName, translateLocal)).toBe(0);
    });

    it('should return the number when there is a matching workspace with a number', () => {
        const policies = {
            [`${ONYXKEYS.COLLECTION.POLICY}1`]: createMock<Policy>({name: `${workspaceName} 2`}),
        };
        expect(lastWorkspaceNumberSelector(policies, email, displayName, translateLocal)).toBe(2);
    });

    it('should return the maximum number when there are multiple matching workspaces', () => {
        const policies = {
            [`${ONYXKEYS.COLLECTION.POLICY}1`]: buildPolicy({name: workspaceName}),
            [`${ONYXKEYS.COLLECTION.POLICY}2`]: createMock<Policy>({name: `${workspaceName} 2`}),
            [`${ONYXKEYS.COLLECTION.POLICY}3`]: createMock<Policy>({name: `${workspaceName} 5`}),
            [`${ONYXKEYS.COLLECTION.POLICY}4`]: buildPolicy({name: 'Other Workspace'}),
        };
        expect(lastWorkspaceNumberSelector(policies, email, displayName, translateLocal)).toBe(5);
    });

    it('should handle SMS domain correctly', () => {
        const smsEmail = `+15555555555${CONST.SMS.DOMAIN}`;
        const smsDisplayName = 'My Group Workspace';
        const policies = {
            [`${ONYXKEYS.COLLECTION.POLICY}1`]: buildPolicy({name: smsDisplayName}),
            [`${ONYXKEYS.COLLECTION.POLICY}2`]: createMock<Policy>({name: `${smsDisplayName} 3`}),
        };
        expect(lastWorkspaceNumberSelector(policies, smsEmail, displayName, translateLocal)).toBe(3);
    });

    it('should ignore case when matching workspace names', () => {
        const policies = {
            [`${ONYXKEYS.COLLECTION.POLICY}1`]: buildPolicy({name: workspaceName.toLowerCase()}),
            [`${ONYXKEYS.COLLECTION.POLICY}2`]: createMock<Policy>({name: `${workspaceName.toUpperCase()} 4`}),
        };
        expect(lastWorkspaceNumberSelector(policies, email, displayName, translateLocal)).toBe(4);
    });

    it.each([
        ['an internal C1 control', 'J\u0085Doe'],
        ['a leading tab', '\tJ Doe'],
        ['a trailing line feed', 'J Doe\n'],
    ])('should count group workspace names when a legacy display name has %s', (_invalidPart, legacyDisplayName) => {
        // Given a public domain user whose legacy display name has a control character that Auth rejects, even at either end where the
        // default name trims valid names, so their default names use the group workspace name
        const publicEmail = 'jdoe@gmail.com';
        const groupWorkspaceName = translateLocal('workspace.new.myGroupWorkspace', {});
        const policies = {
            [`${ONYXKEYS.COLLECTION.POLICY}1`]: buildPolicy({name: groupWorkspaceName}),
            [`${ONYXKEYS.COLLECTION.POLICY}2`]: createMock<Policy>({name: `${groupWorkspaceName} 2`}),
            [`${ONYXKEYS.COLLECTION.POLICY}3`]: createMock<Policy>({name: `${legacyDisplayName}'s Workspace 7`}),
        };

        // When the last number and the next default name are computed from the same user details
        const lastWorkspaceNumber = lastWorkspaceNumberSelector(policies, publicEmail, legacyDisplayName, translateLocal);
        const nextWorkspaceName = generateDefaultWorkspaceName(publicEmail, legacyDisplayName, lastWorkspaceNumber, translateLocal);

        // Then only the group workspace names are counted, so the next name continues that series instead of repeating one
        expect(lastWorkspaceNumber).toBe(2);
        expect(nextWorkspaceName).toBe(translateLocal('workspace.new.myGroupWorkspace', {workspaceNumber: 3}));
    });

    describe('group workspace names in other languages', () => {
        const publicEmail = 'jdoe@gmail.com';
        const legacyDisplayName = 'J\u0085Doe';
        const smsEmail = `+15555555555${CONST.SMS.DOMAIN}`;

        afterEach(() => IntlStore.load(CONST.LOCALES.DEFAULT));

        it('should continue the numbering of group workspaces created in other languages after a language switch', async () => {
            // Given group workspaces created in English and French, and names that only start with a group workspace name. The French and
            // Spanish names come from the translation files. A failed load keeps the previous locale, so each load is checked
            await IntlStore.load(CONST.LOCALES.FR);
            expect(IntlStore.getCurrentLocale()).toBe(CONST.LOCALES.FR);
            const frenchWorkspaceName = translateLocal('workspace.new.myGroupWorkspace', {workspaceNumber: 4});
            await IntlStore.load(CONST.LOCALES.ES);
            expect(IntlStore.getCurrentLocale()).toBe(CONST.LOCALES.ES);
            const spanishNameWithExtraWord = `${translateLocal('workspace.new.myGroupWorkspace', {})} Team 8`;
            const policies = {
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: createMock<Policy>({name: 'My Group Workspace 2'}),
                [`${ONYXKEYS.COLLECTION.POLICY}2`]: createMock<Policy>({name: frenchWorkspaceName}),
                [`${ONYXKEYS.COLLECTION.POLICY}3`]: createMock<Policy>({name: 'My Group Workspace Team 9'}),
                [`${ONYXKEYS.COLLECTION.POLICY}4`]: createMock<Policy>({name: spanishNameWithExtraWord}),
            };

            // When a user whose legacy display name falls back to the group workspace name creates a workspace in Spanish
            expect(IntlStore.getCurrentLocale()).toBe(CONST.LOCALES.ES);
            const lastWorkspaceNumber = lastWorkspaceNumberSelector(policies, publicEmail, legacyDisplayName, translateLocal);
            const nextWorkspaceName = generateDefaultWorkspaceName(publicEmail, legacyDisplayName, lastWorkspaceNumber, translateLocal);

            // Then the numbering continues from the other languages, while names with extra words are not group workspace names
            expect(lastWorkspaceNumber).toBe(4);
            expect(nextWorkspaceName).toBe(translateLocal('workspace.new.myGroupWorkspace', {workspaceNumber: 5}));
        });

        it('should continue the numbering of an SMS login after a language switch', async () => {
            // Given an SMS login, which always uses the group workspace name, with a group workspace created in English
            const policies = {
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: createMock<Policy>({name: 'My Group Workspace 3'}),
            };

            // When the user switches to Spanish, checked because a failed load keeps the previous locale
            await IntlStore.load(CONST.LOCALES.ES);
            expect(IntlStore.getCurrentLocale()).toBe(CONST.LOCALES.ES);
            const lastWorkspaceNumber = lastWorkspaceNumberSelector(policies, smsEmail, undefined, translateLocal);

            // Then the English group workspace is still counted
            expect(lastWorkspaceNumber).toBe(3);
        });

        it.each([...new Set(Object.values(CONST.LOCALES))])('should count a group workspace created in %s after switching to another language', async (sourceLocale) => {
            // Given a group workspace named in the source language, built from the translation file instead of the hardcoded list, so a changed or
            // added translation fails here. A failed load keeps the previous locale, so each switch is checked
            await IntlStore.load(sourceLocale);
            expect(IntlStore.getCurrentLocale()).toBe(sourceLocale);
            const sourceWorkspaceName = translateLocal('workspace.new.myGroupWorkspace', {workspaceNumber: 6});
            const policies = {
                [`${ONYXKEYS.COLLECTION.POLICY}1`]: createMock<Policy>({name: sourceWorkspaceName}),
            };

            // When the user switches to a different language, so the current translation cannot match the source name
            const destinationLocale = sourceLocale === CONST.LOCALES.EN ? CONST.LOCALES.ES : CONST.LOCALES.EN;
            await IntlStore.load(destinationLocale);
            expect(IntlStore.getCurrentLocale()).toBe(destinationLocale);
            const lastWorkspaceNumber = lastWorkspaceNumberSelector(policies, smsEmail, undefined, translateLocal);

            // Then the hardcoded group workspace names still find the source language name
            expect(lastWorkspaceNumber).toBe(6);
        });
    });
});

describe('policyMapper', () => {
    const login = 'admin@example.com';
    const workspace = buildPolicy({
        id: '1',
        name: 'Design',
        type: CONST.POLICY.TYPE.TEAM,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: login,
        outputCurrency: CONST.CURRENCY.USD,
        areInvoicesEnabled: true,
    });

    it.each([
        {state: 'active', archivedDate: undefined, isActive: true},
        {state: 'archived', archivedDate: '2026-12-28 06:56:41', isActive: false},
    ])('checks the + menu when the only workspace is $state', ({archivedDate, isActive}) => {
        // Given an admin whose only workspace has invoices enabled
        // When the + menu selects the workspace fields
        const policy = policyMapper({...workspace, archivedDate});

        // Then only an active workspace offers Send invoice and hides New workspace
        expect(canSendInvoice({[`${ONYXKEYS.COLLECTION.POLICY}1`]: policy}, login)).toBe(isActive);
        expect(shouldShowPolicy(policy, false, login)).toBe(isActive);
    });

    it('keeps New workspace available while a join request is pending', () => {
        // Given a request to join a workspace where the user has no role yet
        const pending = buildPolicy({id: '1', type: CONST.POLICY.TYPE.TEAM, isJoinRequestPending: true});

        // When the + menu reads the pending workspace
        const policy = policyMapper(pending);

        // Then the request alone does not count as membership
        expect(shouldShowPolicy(policy, false, login)).toBe(false);
    });

    it('counts a workspace pending deletion with errors only when offline', () => {
        // Given a workspace with a deletion error
        const deleting = buildPolicy({...workspace, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, errors: {error: 'Failed'}});

        // When the + menu reads the workspace
        const policy = policyMapper(deleting);

        // Then the error does not override the menu's usual online and offline visibility
        expect(shouldShowPolicy(policy, false, login)).toBe(false);
        expect(shouldShowPolicy(policy, true, login)).toBe(true);
    });
});

describe('policyNameSelector', () => {
    it('should return the policy name', () => {
        expect(policyNameSelector(buildPolicy({name: 'My Workspace'}))).toBe('My Workspace');
    });

    it('should return undefined for undefined policy', () => {
        expect(policyNameSelector(undefined)).toBeUndefined();
    });

    it('should return undefined when policy has no name', () => {
        expect(policyNameSelector(buildPolicy({}))).toBeUndefined();
    });
});

describe('createAdminPoliciesSelector', () => {
    const P = ONYXKEYS.COLLECTION.POLICY;

    const adminPolicy = buildPolicy({id: '1', name: 'Admin WS', role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.TEAM, avatarURL: 'https://img/1', created: '2024-01-01'});
    const memberPolicy = buildPolicy({id: '2', name: 'Member WS', role: CONST.POLICY.ROLE.USER, type: CONST.POLICY.TYPE.TEAM});
    const personalPolicy = buildPolicy({id: '3', name: 'Personal', role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.PERSONAL});
    const allPolicies = {
        [`${P}1`]: adminPolicy,
        [`${P}2`]: memberPolicy,
        [`${P}3`]: personalPolicy,
    };

    it('should return only admin non-personal policies', () => {
        const result = createAdminPoliciesSelector(undefined)(allPolicies);
        expect(Object.keys(result)).toEqual([`${P}1`]);
        expect(result[`${P}1`]).toEqual({id: '1', name: 'Admin WS', avatarURL: 'https://img/1', created: '2024-01-01'});
    });

    it('should always include the current policy even if not admin', () => {
        const result = createAdminPoliciesSelector('2')({[`${P}2`]: memberPolicy});
        expect(Object.keys(result)).toEqual([`${P}2`]);
    });

    it('should always include the current policy even if personal', () => {
        const result = createAdminPoliciesSelector('3')({[`${P}3`]: personalPolicy});
        expect(Object.keys(result)).toEqual([`${P}3`]);
    });

    it('should return empty object when policies is undefined', () => {
        expect(createAdminPoliciesSelector(undefined)(undefined)).toEqual({});
    });

    it('should skip policies without id or name', () => {
        const policies = {
            [`${P}4`]: buildPolicy({role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.TEAM}),
            [`${P}5`]: buildPolicy({id: '5', role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.TEAM}),
        };
        expect(createAdminPoliciesSelector(undefined)(policies)).toEqual({});
    });

    it('should only pick name, id, avatarURL, and created fields', () => {
        const result = createAdminPoliciesSelector(undefined)({[`${P}1`]: adminPolicy});
        const entry = result[`${P}1`];
        expect(entry).toBeDefined();
        expect(Object.keys(entry ?? {})).toEqual(['id', 'name', 'avatarURL', 'created']);
    });
});

describe('createPoliciesByIDsSelector', () => {
    const P = ONYXKEYS.COLLECTION.POLICY;

    const policy1 = buildPolicy({id: '1', name: 'Workspace 1'});
    const policy2 = buildPolicy({id: '2', name: 'Workspace 2'});
    const policy3 = buildPolicy({id: '3', name: 'Workspace 3'});
    const allPolicies = {
        [`${P}1`]: policy1,
        [`${P}2`]: policy2,
        [`${P}3`]: policy3,
    };

    it('returns an empty object for an empty ID list without touching the collection', () => {
        // Given a selector built with no policy IDs to select
        // When it runs against a populated policy collection
        // Then it short-circuits to an empty object instead of iterating a collection it has nothing to pick from
        expect(createPoliciesByIDsSelector([])(allPolicies)).toEqual({});
    });

    it('returns an empty object when the collection is undefined', () => {
        // Given requested IDs but a policies collection that has not loaded into Onyx yet
        // When the selector runs against that undefined collection
        // Then it returns an empty object rather than throwing on the missing collection
        expect(createPoliciesByIDsSelector(['1', '2'])(undefined)).toEqual({});
    });

    it('returns only the requested keys and drops policies that were not requested', () => {
        // Given a collection with policies beyond the ones being requested
        // When the selector is built for a subset of the IDs in that collection
        // Then only the requested keys come back, so callers get exactly the policies they asked for and nothing more
        const result = createPoliciesByIDsSelector(['1', '3'])(allPolicies);
        expect(Object.keys(result).sort()).toEqual([`${P}1`, `${P}3`]);
    });

    it('omits a requested ID that has no policy in the collection', () => {
        // Given a requested ID with no matching entry in the collection, alongside one that does exist
        // When the selector runs
        // Then the missing ID is left out entirely rather than appearing with an undefined/null value
        const result = createPoliciesByIDsSelector(['1', 'missing'])(allPolicies);
        expect(Object.keys(result)).toEqual([`${P}1`]);
        expect(`${P}missing` in result).toBe(false);
    });

    it('returns the same object references as the input, without copying or narrowing', () => {
        // Given policy objects already stored in the collection
        // When the selector picks a subset of them
        // Then it hands back the exact same references, since copying here would break callers relying on
        // reference equality (e.g. memoized components) to skip unnecessary re-renders
        const result = createPoliciesByIDsSelector(['1', '2'])(allPolicies);
        expect(result[`${P}1`]).toBe(policy1);
        expect(result[`${P}2`]).toBe(policy2);
    });
});

describe('createMemberCustomFieldsSelector', () => {
    const P = ONYXKEYS.COLLECTION.POLICY;

    const allPolicies = {
        [`${P}1`]: buildPolicy({
            id: '1',
            name: 'Workspace 1',
            employeeList: {
                'a@b.com': {
                    email: 'a@b.com',
                    role: CONST.POLICY.ROLE.USER,
                    employeeUserID: 'U1',
                    employeePayrollID: 'P1',
                    pendingFields: {employeeUserID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                },
                'c@d.com': {email: 'c@d.com', role: CONST.POLICY.ROLE.ADMIN},
            },
        }),
        [`${P}2`]: buildPolicy({id: '2', name: 'Workspace 2', employeeList: {'e@f.com': {email: 'e@f.com', employeeUserID: 'U2'}}}),
        [`${P}3`]: buildPolicy({id: '3', name: 'Workspace 3'}),
    };

    it('returns only the custom fields of each member of the requested policies', () => {
        // Given a collection with more policies than requested and members carrying fields beyond the custom ones
        // When the selector runs for a subset of the policy IDs
        // Then only those policies come back, with only the two custom field values per member
        expect(createMemberCustomFieldsSelector(['1'])(allPolicies)).toEqual({
            '1': {
                'a@b.com': {employeeUserID: 'U1', employeePayrollID: 'P1'},
                'c@d.com': {employeeUserID: undefined, employeePayrollID: undefined},
            },
        });
    });

    it.each([null, undefined])('skips a %s employee without losing valid member custom fields', (missingEmployee) => {
        // Given an employee entry missing at runtime despite the employee list's declared type
        const employeeList: NonNullable<Policy['employeeList']> = {};
        Reflect.set(employeeList, 'missing@example.com', missingEmployee);
        employeeList['valid@example.com'] = {employeeUserID: 'U1', employeePayrollID: 'P1'};
        const policies = {[`${P}1`]: buildPolicy({id: '1', employeeList})};

        // When Search selects custom fields, a missing employee must not prevent later members from being selected
        const result = createMemberCustomFieldsSelector(['1'])(policies);

        // Then only the valid member remains, with both custom fields preserved
        expect(result).toEqual({'1': {'valid@example.com': {employeeUserID: 'U1', employeePayrollID: 'P1'}}});
    });

    it('returns an empty member map when every employee entry is null', () => {
        // Given a list with no valid employees, which must not produce member placeholders
        const employeeList: NonNullable<Policy['employeeList']> = {};
        Reflect.set(employeeList, 'missing@example.com', null);
        Reflect.set(employeeList, 'other@example.com', null);
        const policies = {[`${P}1`]: buildPolicy({id: '1', employeeList})};

        // When Search selects custom fields for that policy
        const result = createMemberCustomFieldsSelector(['1'])(policies);

        // Then the policy remains present with no members rather than throwing
        expect(result).toEqual({'1': {}});
    });

    it('omits a requested policy that is missing or has no employee list', () => {
        // Given a requested ID with no policy in the collection and one whose policy has no employee list
        // When the selector runs
        // Then neither appears in the output
        expect(createMemberCustomFieldsSelector(['3', 'missing', '2'])(allPolicies)).toEqual({'2': {'e@f.com': {employeeUserID: 'U2', employeePayrollID: undefined}}});
    });

    it('returns an empty object when the collection is undefined', () => {
        // Given a collection that has not loaded yet
        // When the selector runs
        // Then it returns an empty object rather than throwing
        expect(createMemberCustomFieldsSelector(['1'])(undefined)).toEqual({});
    });
});

describe('isAdminForPolicyByIDSelector', () => {
    const P = ONYXKEYS.COLLECTION.POLICY;

    it('returns true when policyID is undefined', () => {
        expect(isAdminForPolicyByIDSelector(undefined)(null)).toBe(true);
    });

    it('returns true when policyID is empty string', () => {
        expect(isAdminForPolicyByIDSelector('')({[`${P}p1`]: buildPolicy({role: CONST.POLICY.ROLE.USER})})).toBe(true);
    });

    it('returns false when policies is null and policyID is provided', () => {
        expect(isAdminForPolicyByIDSelector('p1')(null)).toBe(false);
    });

    it('returns false when the policy is not found in the collection', () => {
        const policies = {[`${P}p2`]: buildPolicy({role: CONST.POLICY.ROLE.ADMIN})};
        expect(isAdminForPolicyByIDSelector('p1')(policies)).toBe(false);
    });

    it('returns false when policy exists but role is not admin', () => {
        const policies = {[`${P}p1`]: buildPolicy({role: CONST.POLICY.ROLE.USER})};
        expect(isAdminForPolicyByIDSelector('p1')(policies)).toBe(false);
    });

    it('returns true when policy exists and role is admin', () => {
        const policies = {[`${P}p1`]: buildPolicy({role: CONST.POLICY.ROLE.ADMIN})};
        expect(isAdminForPolicyByIDSelector('p1')(policies)).toBe(true);
    });
});

describe('workspaceListDataSelector copy-settings targets', () => {
    const P = ONYXKEYS.COLLECTION.POLICY;
    const adminLogin = 'admin@example.com';

    const makePolicy = (overrides: Partial<Policy>): Policy =>
        createMock<Policy>({
            id: 'p1',
            name: 'Test WS',
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            ...overrides,
        });

    it('includes paid group (Collect and Control) admin policies', () => {
        const policies = {
            [`${P}p1`]: makePolicy({type: CONST.POLICY.TYPE.TEAM, employeeList: {[adminLogin]: {role: CONST.POLICY.ROLE.ADMIN}}}),
            [`${P}p2`]: makePolicy({id: 'p2', type: CONST.POLICY.TYPE.CORPORATE, employeeList: {[adminLogin]: {role: CONST.POLICY.ROLE.ADMIN}}}),
        };
        const {copySettingsEligibleTargets} = workspaceListDataSelector(policies, adminLogin);
        expect(copySettingsEligibleTargets).toContain('p1');
        expect(copySettingsEligibleTargets).toContain('p2');
    });

    it('excludes personal policies', () => {
        const policies = {[`${P}p1`]: makePolicy({type: CONST.POLICY.TYPE.PERSONAL})};
        expect(workspaceListDataSelector(policies, adminLogin).copySettingsEligibleTargets).toHaveLength(0);
    });

    it('excludes Submit policies (not a paid group plan, cannot receive paid settings)', () => {
        const policies = {[`${P}p1`]: makePolicy({type: CONST.POLICY.TYPE.SUBMIT, employeeList: {[adminLogin]: {role: CONST.POLICY.ROLE.ADMIN}}})};
        expect(workspaceListDataSelector(policies, adminLogin).copySettingsEligibleTargets).toHaveLength(0);
    });

    it('excludes non-admin policies', () => {
        const policies = {[`${P}p1`]: makePolicy({role: CONST.POLICY.ROLE.USER})};
        expect(workspaceListDataSelector(policies, adminLogin).copySettingsEligibleTargets).toHaveLength(0);
    });

    it('excludes pending-delete policies', () => {
        const policies = {
            [`${P}p1`]: makePolicy({
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                employeeList: {[adminLogin]: {role: CONST.POLICY.ROLE.ADMIN}},
            }),
        };
        expect(workspaceListDataSelector(policies, adminLogin).copySettingsEligibleTargets).toHaveLength(0);
    });

    it.each([undefined, CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE])('excludes archived destinations with pendingAction %s', (pendingAction) => {
        // Given the only other paid admin workspace is archived, including while archival is still pending
        const policies = {
            [`${P}p1`]: makePolicy({employeeList: {[adminLogin]: {role: CONST.POLICY.ROLE.ADMIN}}}),
            [`${P}p2`]: makePolicy({id: 'p2', archivedDate: '2026-12-18 12:00:00', pendingAction, employeeList: {[adminLogin]: {role: CONST.POLICY.ROLE.ADMIN}}}),
        };

        // When the workspace menu checks whether another destination exists
        const {copySettingsEligibleTargets} = workspaceListDataSelector(policies, adminLogin);

        // Then only the source remains, so an archived workspace cannot enable Copy settings
        expect(copySettingsEligibleTargets).toEqual(['p1']);
    });

    it('retains other active destinations, including workspaces with unrelated pending updates', () => {
        // Given an archived workspace alongside two active admin workspaces
        const policies = {
            [`${P}p1`]: makePolicy({employeeList: {[adminLogin]: {role: CONST.POLICY.ROLE.ADMIN}}}),
            [`${P}p2`]: makePolicy({id: 'p2', archivedDate: '2026-12-18 12:00:00', employeeList: {[adminLogin]: {role: CONST.POLICY.ROLE.ADMIN}}}),
            [`${P}p3`]: makePolicy({id: 'p3', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, employeeList: {[adminLogin]: {role: CONST.POLICY.ROLE.ADMIN}}}),
        };

        // When the menu looks for eligible destinations
        const {copySettingsEligibleTargets} = workspaceListDataSelector(policies, adminLogin);

        // Then the other active workspace still enables copying, even before its update completes
        expect(copySettingsEligibleTargets).toEqual(['p1', 'p3']);
    });

    it('restores destination eligibility when archival is rolled back or the workspace is unarchived', () => {
        // Given an archived destination that must not enable copying
        const destination = makePolicy({id: 'p2', archivedDate: '2026-12-18 12:00:00', employeeList: {[adminLogin]: {role: CONST.POLICY.ROLE.ADMIN}}});
        const policies = {
            [`${P}p1`]: makePolicy({employeeList: {[adminLogin]: {role: CONST.POLICY.ROLE.ADMIN}}}),
            [`${P}p2`]: destination,
        };
        expect(workspaceListDataSelector(policies, adminLogin).copySettingsEligibleTargets).toEqual(['p1']);

        // When rollback or unarchiving clears archivedDate
        const {copySettingsEligibleTargets} = workspaceListDataSelector({...policies, [`${P}p2`]: {...destination, archivedDate: undefined}}, adminLogin);

        // Then the restored destination can enable copying again
        expect(copySettingsEligibleTargets).toEqual(['p1', 'p2']);
    });
});

describe('workspaceListDataSelector', () => {
    const P = ONYXKEYS.COLLECTION.POLICY;
    const userLogin = 'user@example.com';

    const makePolicy = (overrides: Partial<Policy>): Policy =>
        createMock<Policy>({
            id: 'p1',
            name: 'Test Workspace',
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            ownerAccountID: 1,
            avatarURL: 'https://img/avatar.png',
            pendingAction: undefined,
            errors: undefined,
            ...overrides,
        });

    it('returns empty lists when policies have not loaded', () => {
        expect(workspaceListDataSelector(undefined, userLogin)).toEqual({workspaceListPolicies: [], copySettingsEligibleTargets: [], reimburserPolicyIDs: []});
    });

    it('keeps the reimbursement role of an archived workspace that is hidden from the list', () => {
        // Given an archived paid workspace the current user administers and reimburses for.
        const policies = {
            [`${P}p1`]: makePolicy({
                archivedDate: '2026-01-01',
                employeeList: {[userLogin]: {role: CONST.POLICY.ROLE.ADMIN}},
                achAccount: createMock<NonNullable<Policy['achAccount']>>({reimburser: userLogin}),
            }),
        };

        // When archived workspaces are hidden.
        const {workspaceListPolicies, copySettingsEligibleTargets, reimburserPolicyIDs} = workspaceListDataSelector(policies, userLogin);

        // Then the user is still its reimburser, but it is no copy target because an archived workspace can't take new settings.
        expect(workspaceListPolicies).toEqual([]);
        expect(copySettingsEligibleTargets).toEqual([]);
        expect(reimburserPolicyIDs).toEqual(['p1']);
    });

    it('returns an empty array when no policies pass the shouldShowPolicy filter', () => {
        const policies = {
            [`${P}p1`]: makePolicy({type: CONST.POLICY.TYPE.PERSONAL}),
        };
        expect(workspaceListDataSelector(policies, userLogin).workspaceListPolicies).toEqual([]);
    });

    it('excludes policies where both role and employeeList entry are absent', () => {
        const policies = {
            [`${P}p1`]: makePolicy({role: undefined, employeeList: {}}),
        };
        expect(workspaceListDataSelector(policies, userLogin).workspaceListPolicies).toEqual([]);
    });

    it('includes a team policy where the user has an explicit role field', () => {
        const policy = makePolicy({id: 'p1', role: CONST.POLICY.ROLE.ADMIN});
        expect(workspaceListDataSelector({[`${P}p1`]: policy}, userLogin).workspaceListPolicies).toHaveLength(1);
    });

    it('excludes a policy whose id has not been merged in yet', () => {
        // A `policy_` record is merged field-by-field, so a freshly joined workspace can pass shouldShowPolicy
        // before its `id` arrives. Such a row has no key, no avatar seed and nothing to navigate to.
        const policies = {
            [`${P}p1`]: makePolicy({id: undefined}),
        };
        expect(workspaceListDataSelector(policies, userLogin).workspaceListPolicies).toEqual([]);
    });

    it('still includes an id-less policy when it is a pending join request', () => {
        const policies = {
            [`${P}p1`]: makePolicy({
                id: undefined,
                isJoinRequestPending: true,
                policyDetailsForNonMembers: {
                    p1: {
                        name: 'Pending Workspace',
                        type: CONST.POLICY.TYPE.TEAM,
                        ownerAccountID: 1,
                        ownerEmail: 'owner@example.com',
                    },
                },
            }),
        };
        const [item] = workspaceListDataSelector(policies, userLogin).workspaceListPolicies;
        expect(item?.isJoinRequestPending).toBe(true);
        expect(item?.id).toBeUndefined();
        expect(item?.nonMemberDetails?.policyID).toBe('p1');
    });

    it('projects only the expected fields onto each result item', () => {
        const policy = makePolicy({
            id: 'p1',
            name: 'My WS',
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.ADMIN,
            ownerAccountID: 42,
            avatarURL: 'https://img/ws.png',
            pendingAction: undefined,
            errors: undefined,
        });
        const [item] = workspaceListDataSelector({[`${P}p1`]: policy}, userLogin).workspaceListPolicies;
        expect(Object.keys(item ?? {})).toEqual([
            'id',
            'name',
            'type',
            'role',
            'ownerAccountID',
            'avatarURL',
            'pendingAction',
            'errors',
            'isPendingDelete',
            'isArchived',
            'isJoinRequestPending',
            'nonMemberDetails',
        ]);
        expect(item?.id).toBe('p1');
        expect(item?.name).toBe('My WS');
        expect(item?.type).toBe(CONST.POLICY.TYPE.CORPORATE);
        expect(item?.role).toBe(CONST.POLICY.ROLE.ADMIN);
        expect(item?.ownerAccountID).toBe(42);
        expect(item?.avatarURL).toBe('https://img/ws.png');
    });

    it('sets isPendingDelete=true for policies with a DELETE pendingAction', () => {
        const policy = makePolicy({pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
        const [item] = workspaceListDataSelector({[`${P}p1`]: policy}, userLogin).workspaceListPolicies;
        expect(item?.isPendingDelete).toBe(true);
    });

    it('sets isPendingDelete=false for policies without a DELETE pendingAction', () => {
        const policy = makePolicy({pendingAction: undefined});
        const [item] = workspaceListDataSelector({[`${P}p1`]: policy}, userLogin).workspaceListPolicies;
        expect(item?.isPendingDelete).toBe(false);
    });

    it('still includes a pending-delete policy because shouldShowPendingDeletePolicy is always true', () => {
        const policy = makePolicy({pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
        expect(workspaceListDataSelector({[`${P}p1`]: policy}, userLogin).workspaceListPolicies).toHaveLength(1);
    });

    it('sets isJoinRequestPending=false and omits nonMemberDetails when isJoinRequestPending is false', () => {
        const policy = makePolicy({isJoinRequestPending: false});
        const [item] = workspaceListDataSelector({[`${P}p1`]: policy}, userLogin).workspaceListPolicies;
        expect(item?.isJoinRequestPending).toBe(false);
        expect(item?.nonMemberDetails).toBeUndefined();
    });

    it('sets isJoinRequestPending=false when flag is true but policyDetailsForNonMembers is absent', () => {
        const policy = makePolicy({isJoinRequestPending: true, policyDetailsForNonMembers: undefined});
        const [item] = workspaceListDataSelector({[`${P}p1`]: policy}, userLogin).workspaceListPolicies;
        expect(item?.isJoinRequestPending).toBe(false);
        expect(item?.nonMemberDetails).toBeUndefined();
    });

    it('populates nonMemberDetails from the first policyDetailsForNonMembers entry when join request is pending', () => {
        const policy = createMock<Policy>({
            isJoinRequestPending: true,
            policyDetailsForNonMembers: {
                nonMemberPolicyID123: {
                    name: 'External WS',
                    type: CONST.POLICY.TYPE.CORPORATE,
                    ownerAccountID: 99,
                    ownerEmail: 'owner@example.com',
                    avatar: 'https://img/ext.png',
                },
            },
        });
        const {workspaceListPolicies} = workspaceListDataSelector({[`${P}p1`]: policy}, userLogin);
        expect(workspaceListPolicies).toHaveLength(1);
        expect(workspaceListPolicies.at(0)?.isJoinRequestPending).toBe(true);
        expect(workspaceListPolicies.at(0)?.nonMemberDetails).toEqual({
            policyID: 'nonMemberPolicyID123',
            name: 'External WS',
            type: CONST.POLICY.TYPE.CORPORATE,
            ownerAccountID: 99,
            ownerEmail: 'owner@example.com',
            ownerDefaultAvatar: getDefaultAvatarURL({accountID: 99, accountEmail: 'owner@example.com'}),
            avatar: 'https://img/ext.png',
        });
    });

    it('returns multiple policies sorted in insertion order', () => {
        const policies = {
            [`${P}p1`]: makePolicy({id: 'p1', name: 'Alpha'}),
            [`${P}p2`]: makePolicy({id: 'p2', name: 'Beta'}),
            [`${P}p3`]: makePolicy({id: 'p3', name: 'Gamma'}),
        };
        const {workspaceListPolicies} = workspaceListDataSelector(policies, userLogin);
        expect(workspaceListPolicies.map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
    });

    it('filters out null values in the policy collection', () => {
        const policies: Record<string, Policy | null> = {
            [`${P}p1`]: null,
            [`${P}p2`]: makePolicy({id: 'p2'}),
        };
        // @ts-expect-error -- intentionally passes a malformed null entry to exercise the selector's runtime guard.
        const {workspaceListPolicies} = workspaceListDataSelector(policies, userLogin);
        expect(workspaceListPolicies).toHaveLength(1);
        expect(workspaceListPolicies.at(0)?.id).toBe('p2');
    });

    it('handles undefined currentUserLogin by still including policies that have a role field', () => {
        const policy = makePolicy({role: CONST.POLICY.ROLE.ADMIN});
        expect(workspaceListDataSelector({[`${P}p1`]: policy}, undefined).workspaceListPolicies).toHaveLength(1);
    });
});

describe('createFilteredPoliciesInfoSelector', () => {
    const P = ONYXKEYS.COLLECTION.POLICY;
    const userLogin = 'user@example.com';

    const makePolicy = (overrides: Partial<Policy>): Policy =>
        createMock<Policy>({
            id: 'p1',
            name: 'Test Workspace',
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            ownerAccountID: 1,
            pendingAction: undefined,
            errors: undefined,
            ...overrides,
        });

    it('reports no workspace when there are no policies', () => {
        expect(createFilteredPoliciesInfoSelector(userLogin)({})).toEqual({filteredPoliciesCount: 0, firstPolicy: undefined});
    });

    it('reports no workspace when nothing passes the destination filter', () => {
        const policies = {
            [`${P}p1`]: makePolicy({type: CONST.POLICY.TYPE.PERSONAL}),
        };
        expect(createFilteredPoliciesInfoSelector(userLogin)(policies)).toEqual({filteredPoliciesCount: 0, firstPolicy: undefined});
    });

    it('projects the one policy it shows down to the billing-gate fields', () => {
        const policies = {
            [`${P}p1`]: makePolicy({id: 'p1', ownerAccountID: 42, employeeList: {[userLogin]: {email: userLogin}}}),
        };
        const result = createFilteredPoliciesInfoSelector(userLogin)(policies);

        expect(result.filteredPoliciesCount).toBe(1);
        // The projection, not the whole Policy — a fixed-size output keeps employeeList out of useOnyx's deepEqual
        expect(result.firstPolicy).toStrictEqual({id: 'p1', ownerAccountID: 42});
    });

    it('skips the Teachers Unite workspace', () => {
        const policies = {
            [`${P}${CONST.TEACHERS_UNITE.TEST_POLICY_ID}`]: makePolicy({id: CONST.TEACHERS_UNITE.TEST_POLICY_ID}),
        };
        expect(createFilteredPoliciesInfoSelector(userLogin)(policies)).toEqual({filteredPoliciesCount: 0, firstPolicy: undefined});
    });

    it('short-circuits at 2 and keeps the first match when several workspaces pass the filter', () => {
        const policies = {
            [`${P}p1`]: makePolicy({id: 'p1', ownerAccountID: 1}),
            [`${P}p2`]: makePolicy({id: 'p2', ownerAccountID: 2}),
            [`${P}p3`]: makePolicy({id: 'p3', ownerAccountID: 3}),
        };
        const result = createFilteredPoliciesInfoSelector(userLogin)(policies);

        expect(result.filteredPoliciesCount).toBe(2);
        expect(result.firstPolicy).toStrictEqual({id: 'p1', ownerAccountID: 1});
    });

    it('excludes workspaces where the member cannot create expenses', () => {
        // Given an approve-only workspace and a regular member workspace
        // When "Submit to my employer" counts the workspaces it can route to
        // Then only the member workspace counts, so the shortcut never picks the approve-only one
        const policies = {
            [`${P}p1`]: makePolicy({id: 'p1', role: CONST.POLICY.ROLE.APPROVE_ONLY, ownerAccountID: 1}),
            [`${P}p2`]: makePolicy({id: 'p2', role: CONST.POLICY.ROLE.USER, ownerAccountID: 2}),
        };
        const result = createFilteredPoliciesInfoSelector(userLogin)(policies);

        expect(result.filteredPoliciesCount).toBe(1);
        expect(result.firstPolicy).toStrictEqual({id: 'p2', ownerAccountID: 2});
    });

    it('excludes workspaces no flow would pick as a destination', () => {
        // Given an archived workspace, one pending deletion that has errors, and a regular one
        const policies = {
            [`${P}p1`]: makePolicy({id: 'p1', archivedDate: '2024-01-01', ownerAccountID: 1}),
            [`${P}p2`]: makePolicy({id: 'p2', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, errors: {error: 'Failed'}, ownerAccountID: 2}),
            [`${P}p3`]: makePolicy({id: 'p3', ownerAccountID: 3}),
        };

        // When "Submit to my employer" counts the workspaces it can route to
        const result = createFilteredPoliciesInfoSelector(userLogin)(policies);

        // Then only the regular workspace counts, matching the default workspace every other flow resolves
        expect(result.filteredPoliciesCount).toBe(1);
        expect(result.firstPolicy).toStrictEqual({id: 'p3', ownerAccountID: 3});
    });
});

describe('billingRestrictionPolicySelector', () => {
    const userLogin = 'user@example.com';

    it('returns only the fields the billing gate reads', () => {
        const policy = createMock<Policy>({
            id: 'p1',
            ownerAccountID: 42,
            name: 'Test Workspace',
            type: CONST.POLICY.TYPE.TEAM,
            employeeList: {[userLogin]: {email: userLogin}},
        });
        expect(billingRestrictionPolicySelector(policy)).toStrictEqual({id: 'p1', ownerAccountID: 42});
    });

    it('returns undefined when the policy has not loaded', () => {
        expect(billingRestrictionPolicySelector(undefined)).toBeUndefined();
    });
});

describe('createIOURequestStartPoliciesSelector', () => {
    const P = ONYXKEYS.COLLECTION.POLICY;
    const userLogin = 'user@example.com';

    const makePolicy = (overrides: Partial<Policy>): Policy =>
        createMock<Policy>({
            id: 'p1',
            name: 'Test Workspace',
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.CORPORATE,
            pendingAction: undefined,
            ...overrides,
        });

    const makePerDiemPolicy = (id: string, overrides: Partial<Policy> = {}): Policy => makePolicy({id, arePerDiemRatesEnabled: true, ...overrides});

    const makeTimePolicy = (id: string, overrides: Partial<Policy> = {}): Policy => makePolicy({id, units: {time: {enabled: true}}, ...overrides});

    const emptyResult = {
        hasPerDiemPolicy: false,
        hasMultiplePerDiemPolicies: false,
        firstPerDiemPolicyID: undefined,
        hasTimePolicy: false,
        hasMultipleTimePolicies: false,
        firstTimePolicyID: undefined,
        canSendInvoiceFromAnyWorkspace: false,
    };

    it('returns the empty shape when policies is undefined', () => {
        expect(createIOURequestStartPoliciesSelector(userLogin, false)(undefined)).toEqual(emptyResult);
    });

    it('returns the empty shape when the collection has no policies', () => {
        expect(createIOURequestStartPoliciesSelector(userLogin, false)({})).toEqual(emptyResult);
    });

    it('flags a single per diem policy and returns its ID', () => {
        const result = createIOURequestStartPoliciesSelector(userLogin, false)({[`${P}p1`]: makePerDiemPolicy('p1')});
        expect(result.hasPerDiemPolicy).toBe(true);
        expect(result.hasMultiplePerDiemPolicies).toBe(false);
        expect(result.firstPerDiemPolicyID).toBe('p1');
    });

    it('flags multiple per diem policies and returns the first one in iteration order', () => {
        const result = createIOURequestStartPoliciesSelector(
            userLogin,
            false,
        )({
            [`${P}p1`]: makePerDiemPolicy('p1'),
            [`${P}p2`]: makePerDiemPolicy('p2'),
        });
        expect(result.hasPerDiemPolicy).toBe(true);
        expect(result.hasMultiplePerDiemPolicies).toBe(true);
        expect(result.firstPerDiemPolicyID).toBe('p1');
    });

    it('does not count a collect policy with per diem enabled, because per diem is control-only', () => {
        const result = createIOURequestStartPoliciesSelector(
            userLogin,
            false,
        )({
            [`${P}p1`]: makePerDiemPolicy('p1', {type: CONST.POLICY.TYPE.TEAM}),
        });
        expect(result.hasPerDiemPolicy).toBe(false);
        expect(result.firstPerDiemPolicyID).toBeUndefined();
    });

    it('does not count a control policy with per diem explicitly disabled', () => {
        const result = createIOURequestStartPoliciesSelector(
            userLogin,
            false,
        )({
            [`${P}p1`]: makePolicy({id: 'p1', arePerDiemRatesEnabled: false}),
        });
        expect(result.hasPerDiemPolicy).toBe(false);
    });

    it('flags a single time tracking policy and returns its ID', () => {
        const result = createIOURequestStartPoliciesSelector(userLogin, false)({[`${P}p1`]: makeTimePolicy('p1')});
        expect(result.hasTimePolicy).toBe(true);
        expect(result.hasMultipleTimePolicies).toBe(false);
        expect(result.firstTimePolicyID).toBe('p1');
    });

    it('flags multiple time tracking policies and returns the first one in iteration order', () => {
        const result = createIOURequestStartPoliciesSelector(
            userLogin,
            false,
        )({
            [`${P}p1`]: makeTimePolicy('p1'),
            [`${P}p2`]: makeTimePolicy('p2'),
        });
        expect(result.hasTimePolicy).toBe(true);
        expect(result.hasMultipleTimePolicies).toBe(true);
        expect(result.firstTimePolicyID).toBe('p1');
    });

    it('does not count a policy whose time unit is disabled', () => {
        const result = createIOURequestStartPoliciesSelector(
            userLogin,
            false,
        )({
            [`${P}p1`]: makePolicy({id: 'p1', units: {time: {enabled: false}}}),
        });
        expect(result.hasTimePolicy).toBe(false);
        expect(result.firstTimePolicyID).toBeUndefined();
    });

    it('counts per diem and time independently on the same collection', () => {
        const result = createIOURequestStartPoliciesSelector(
            userLogin,
            false,
        )({
            [`${P}p1`]: makePerDiemPolicy('p1'),
            [`${P}p2`]: makeTimePolicy('p2'),
        });
        expect(result.firstPerDiemPolicyID).toBe('p1');
        expect(result.hasMultiplePerDiemPolicies).toBe(false);
        expect(result.firstTimePolicyID).toBe('p2');
        expect(result.hasMultipleTimePolicies).toBe(false);
    });

    it('still finds a time policy that comes after per diem already hit its count cap', () => {
        const result = createIOURequestStartPoliciesSelector(
            userLogin,
            false,
        )({
            [`${P}p1`]: makePerDiemPolicy('p1'),
            [`${P}p2`]: makePerDiemPolicy('p2'),
            [`${P}p3`]: makePerDiemPolicy('p3'),
            [`${P}p4`]: makeTimePolicy('p4'),
        });
        expect(result.hasMultiplePerDiemPolicies).toBe(true);
        expect(result.firstPerDiemPolicyID).toBe('p1');
        expect(result.hasTimePolicy).toBe(true);
        expect(result.firstTimePolicyID).toBe('p4');
    });

    it('ignores policies pending deletion', () => {
        const result = createIOURequestStartPoliciesSelector(
            userLogin,
            false,
        )({
            [`${P}p1`]: makePerDiemPolicy('p1', {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}),
        });
        expect(result.hasPerDiemPolicy).toBe(false);
    });

    it('ignores archived policies', () => {
        const result = createIOURequestStartPoliciesSelector(
            userLogin,
            false,
        )({
            [`${P}p1`]: makePerDiemPolicy('p1', {archivedDate: '2024-01-01'}),
        });
        expect(result.hasPerDiemPolicy).toBe(false);
    });

    it('ignores policies the user has no role on', () => {
        const result = createIOURequestStartPoliciesSelector(
            userLogin,
            false,
        )({
            [`${P}p1`]: makePerDiemPolicy('p1', {role: undefined, employeeList: {}}),
        });
        expect(result.hasPerDiemPolicy).toBe(false);
    });

    it('ignores personal policies', () => {
        const result = createIOURequestStartPoliciesSelector(
            userLogin,
            false,
        )({
            [`${P}p1`]: makePerDiemPolicy('p1', {type: CONST.POLICY.TYPE.PERSONAL}),
            [`${P}p2`]: makeTimePolicy('p2', {type: CONST.POLICY.TYPE.PERSONAL}),
        });
        expect(result.hasPerDiemPolicy).toBe(false);
        expect(result.hasTimePolicy).toBe(false);
    });

    it('filters out null entries in the policy collection', () => {
        const policies: Record<string, Policy | null> = {
            [`${P}p1`]: null,
            [`${P}p2`]: makePerDiemPolicy('p2'),
        };
        // @ts-expect-error -- intentionally passes a malformed null entry to exercise the selector's runtime guard.
        const result = createIOURequestStartPoliciesSelector(userLogin, false)(policies);
        expect(result.firstPerDiemPolicyID).toBe('p2');
    });

    it('reports canSendInvoiceFromAnyWorkspace=true when the invoice flow asked for it and an admin workspace has invoices enabled', () => {
        const result = createIOURequestStartPoliciesSelector(
            userLogin,
            true,
        )({
            [`${P}p1`]: makePolicy({id: 'p1', role: CONST.POLICY.ROLE.ADMIN, areInvoicesEnabled: true}),
        });
        expect(result.canSendInvoiceFromAnyWorkspace).toBe(true);
    });

    it('reports canSendInvoiceFromAnyWorkspace=false when the invoice flow did not ask for it, even if an eligible workspace exists', () => {
        const result = createIOURequestStartPoliciesSelector(
            userLogin,
            false,
        )({
            [`${P}p1`]: makePolicy({id: 'p1', role: CONST.POLICY.ROLE.ADMIN, areInvoicesEnabled: true}),
        });
        expect(result.canSendInvoiceFromAnyWorkspace).toBe(false);
    });

    it('reports canSendInvoiceFromAnyWorkspace=false when the user is not an admin of the workspace with invoices enabled', () => {
        const result = createIOURequestStartPoliciesSelector(
            userLogin,
            true,
        )({
            [`${P}p1`]: makePolicy({id: 'p1', role: CONST.POLICY.ROLE.USER, areInvoicesEnabled: true}),
        });
        expect(result.canSendInvoiceFromAnyWorkspace).toBe(false);
    });

    it('reports canSendInvoiceFromAnyWorkspace=false when no workspace has invoices enabled', () => {
        const result = createIOURequestStartPoliciesSelector(
            userLogin,
            true,
        )({
            [`${P}p1`]: makePolicy({id: 'p1', role: CONST.POLICY.ROLE.ADMIN, areInvoicesEnabled: false}),
        });
        expect(result.canSendInvoiceFromAnyWorkspace).toBe(false);
    });
});

describe('homeAndOfficeCommuterExclusionPolicyNameSelector', () => {
    const P = ONYXKEYS.COLLECTION.POLICY;
    const makePolicy = (overrides: Partial<Policy>): Policy =>
        createMock<Policy>({
            name: 'Workspace',
            commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE},
            ...overrides,
        });

    it('names the active workspace that measures commutes from the home address', () => {
        // Given an archived workspace and an active one, both measuring commutes from the member's home
        const policies = {
            [`${P}archived`]: makePolicy({id: 'archived', name: 'Archived Workspace', archivedDate: '2026-10-28 00:00:00.000'}),
            [`${P}active`]: makePolicy({id: 'active', name: 'Active Workspace'}),
        };

        // When resolving which workspace relies on the home address
        const result = homeAndOfficeCommuterExclusionPolicyNameSelector(policies);

        // Then the active one is named, because an archived workspace no longer takes expenses that need the address
        expect(result).toBe('Active Workspace');
    });

    it.each([
        ['archived', {archivedDate: '2026-10-28 00:00:00.000'}],
        ['being deleted', {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}],
    ])('names no workspace when the only one measuring commutes from home is %s', (_case, workspaceState) => {
        // Given the only workspace measuring commutes from the member's home is no longer usable
        const policies = {[`${P}p1`]: makePolicy({id: 'p1', ...workspaceState})};

        // When resolving which workspace relies on the home address
        const result = homeAndOfficeCommuterExclusionPolicyNameSelector(policies);

        // Then none is named, so the profile doesn't point the member at a workspace they can't use
        expect(result).toBeUndefined();
    });
});
