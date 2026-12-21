import {setPolicyTravelMemberAccess} from '@libs/actions/Policy/Travel';
import {write} from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import {canChangeMemberTravelAccess, canMemberUseTravel, isMemberTravelAccessTurnedOff} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import type {Policy, PolicyEmployee} from '@src/types/onyx';

import createRandomPolicy from '../utils/collections/policies';

jest.mock('@libs/API');

const mockWrite = jest.mocked(write);

const MEMBER = {email: 'member@example.com', accountID: 2};
const OTHER_MEMBER = {email: 'member2@example.com', accountID: 3};

/** The members of the workspace used to check who can change travel access, with their workspace roles. */
const WORKSPACE_MEMBERS: Array<[string, PolicyEmployee['role']]> = [
    ['owner@example.com', CONST.POLICY.ROLE.ADMIN],
    ['admin@example.com', CONST.POLICY.ROLE.ADMIN],
    ['admin2@example.com', CONST.POLICY.ROLE.ADMIN],
    ['integrationadmin@example.com', CONST.POLICY.ROLE.INTEGRATION_ADMIN],
    ['traveladmin@example.com', CONST.POLICY.ROLE.TRAVEL_ADMIN],
    ['traveladmin2@example.com', CONST.POLICY.ROLE.TRAVEL_ADMIN],
    ['peopleadmin@example.com', CONST.POLICY.ROLE.PEOPLE_ADMIN],
    ['member@example.com', CONST.POLICY.ROLE.USER],
    ['member2@example.com', CONST.POLICY.ROLE.USER],
];

function buildPolicy(employee: PolicyEmployee): Policy {
    return {
        ...createRandomPolicy(1),
        id: 'policy-1',
        employeeList: {[MEMBER.email]: {email: MEMBER.email, role: CONST.POLICY.ROLE.USER, ...employee}},
    };
}

/** Matches Onyx data whose first update merges the given fields into the test member's employeeList entry. */
function withEmployeeUpdate(dataKey: 'optimisticData' | 'successData' | 'failureData', employeeUpdate: unknown) {
    return expect.objectContaining({[dataKey]: [expect.objectContaining({value: {employeeList: {[MEMBER.email]: employeeUpdate}}})]});
}

describe('Policy travel member access', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('setPolicyTravelMemberAccess', () => {
        it('does nothing when the member already has the requested access', () => {
            // Given a member without a stored value, who can book travel
            // When an admin turns travel on for them
            setPolicyTravelMemberAccess(buildPolicy({}), [MEMBER], true);

            // Then no request is sent, since nothing would change
            expect(mockWrite).not.toHaveBeenCalled();

            // And turning off a member who is already off sends nothing either
            setPolicyTravelMemberAccess(buildPolicy({canUseTravel: false}), [MEMBER], false);
            expect(mockWrite).not.toHaveBeenCalled();
        });

        it('stores false when turning a member off', () => {
            // Given a member without a stored value, who can book travel
            // When an admin turns travel off for them
            setPolicyTravelMemberAccess(buildPolicy({}), [MEMBER], false);

            // Then false is sent and stored optimistically, the only value the server stores
            expect(mockWrite).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_POLICY_TRAVEL_MEMBER_ACCESS,
                {policyID: 'policy-1', employeeAccountIDList: String(MEMBER.accountID), enabled: false},
                withEmployeeUpdate('optimisticData', {canUseTravel: false, pendingFields: {canUseTravel: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}),
            );
        });

        it('removes the stored false when turning a member on, and restores it on failure', () => {
            // Given a member whose travel access is turned off
            // When an admin turns travel on for them
            setPolicyTravelMemberAccess(buildPolicy({canUseTravel: false}), [MEMBER], true);

            // Then the stored false is removed optimistically, since a member without a value can book travel
            expect(mockWrite).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_POLICY_TRAVEL_MEMBER_ACCESS,
                {policyID: 'policy-1', employeeAccountIDList: String(MEMBER.accountID), enabled: true},
                withEmployeeUpdate('optimisticData', {canUseTravel: null, pendingFields: {canUseTravel: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}),
            );

            // And a failure restores false and marks the member as a failed update, so dismissing the error keeps them in
            // the list, while a success only clears the pending field
            expect(mockWrite).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_POLICY_TRAVEL_MEMBER_ACCESS,
                expect.anything(),
                withEmployeeUpdate('failureData', {
                    canUseTravel: false,
                    pendingFields: {canUseTravel: null},
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    errors: expect.any(Object) as unknown,
                }),
            );
            expect(mockWrite).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_POLICY_TRAVEL_MEMBER_ACCESS,
                expect.anything(),
                withEmployeeUpdate('successData', {pendingFields: {canUseTravel: null}}),
            );
        });

        it('only sends the members whose access changes when several are updated at once', () => {
            // Given a member who can book travel and one whose travel access is turned off
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: 'policy-1',
                employeeList: {
                    [MEMBER.email]: {email: MEMBER.email, role: CONST.POLICY.ROLE.USER},
                    [OTHER_MEMBER.email]: {email: OTHER_MEMBER.email, role: CONST.POLICY.ROLE.USER, canUseTravel: false},
                },
            };

            // When an admin turns travel off for both
            setPolicyTravelMemberAccess(policy, [MEMBER, OTHER_MEMBER], false);

            // Then only the member who could book is sent and stored as false, since the other one is already off
            expect(mockWrite).toHaveBeenLastCalledWith(
                WRITE_COMMANDS.SET_POLICY_TRAVEL_MEMBER_ACCESS,
                {policyID: 'policy-1', employeeAccountIDList: String(MEMBER.accountID), enabled: false},
                withEmployeeUpdate('optimisticData', {canUseTravel: false, pendingFields: {canUseTravel: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}),
            );

            // When an admin turns travel on for both
            setPolicyTravelMemberAccess(policy, [MEMBER, OTHER_MEMBER], true);

            // Then only the member who was off is sent, and their stored false is removed rather than replaced with true
            expect(mockWrite).toHaveBeenLastCalledWith(
                WRITE_COMMANDS.SET_POLICY_TRAVEL_MEMBER_ACCESS,
                {policyID: 'policy-1', employeeAccountIDList: String(OTHER_MEMBER.accountID), enabled: true},
                expect.objectContaining({
                    optimisticData: [
                        expect.objectContaining({
                            value: {employeeList: {[OTHER_MEMBER.email]: {canUseTravel: null, pendingFields: {canUseTravel: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}}},
                        }),
                    ],
                }),
            );
        });
    });

    describe('travel member helpers', () => {
        it.each([
            [undefined, true, false],
            [false, false, true],
        ])('reads canUseTravel %s as can use travel %s and turned off %s', (canUseTravel, expectedCanUseTravel, expectedTurnedOff) => {
            // Given a member with the stored travel access value
            const policy = buildPolicy(canUseTravel === undefined ? {} : {canUseTravel});

            // When the app reads it
            // Then only a stored false stops them from booking
            expect(canMemberUseTravel(policy, MEMBER.email)).toBe(expectedCanUseTravel);
            expect(isMemberTravelAccessTurnedOff(policy, MEMBER.email)).toBe(expectedTurnedOff);
        });

        /** A provisioned Control workspace seen by a current user with the given role, with an owner, admins, travel admins, a People Admin, and members. */
        function buildTravelWorkspace(currentUserRole: Policy['role']): Policy {
            return {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                role: currentUserRole,
                owner: 'owner@example.com',
                travelSettings: {spotnanaCompanyID: 'company'},
                employeeList: Object.fromEntries(WORKSPACE_MEMBERS.map(([email, role]) => [email, {email, role}])),
            };
        }

        it.each<[Policy['role'], string, boolean]>([
            [CONST.POLICY.ROLE.ADMIN, 'owner@example.com', true],
            [CONST.POLICY.ROLE.ADMIN, 'admin2@example.com', true],
            [CONST.POLICY.ROLE.ADMIN, 'member@example.com', true],
            [CONST.POLICY.ROLE.TRAVEL_ADMIN, 'member@example.com', true],
            [CONST.POLICY.ROLE.TRAVEL_ADMIN, 'traveladmin2@example.com', true],
            [CONST.POLICY.ROLE.TRAVEL_ADMIN, 'admin@example.com', false],
            [CONST.POLICY.ROLE.TRAVEL_ADMIN, 'integrationadmin@example.com', false],
            [CONST.POLICY.ROLE.ADMIN, 'integrationadmin@example.com', true],
            [CONST.POLICY.ROLE.INTEGRATION_ADMIN, 'member@example.com', false],
            [CONST.POLICY.ROLE.TRAVEL_ADMIN, 'owner@example.com', false],
            [CONST.POLICY.ROLE.PEOPLE_ADMIN, 'member@example.com', false],
            [CONST.POLICY.ROLE.USER, 'member2@example.com', false],
        ])('lets a current user with role %s change travel access for %s: %s', (currentUserRole, targetLogin, expected) => {
            // Given a provisioned Control workspace seen by a current user with this role
            const policy = buildTravelWorkspace(currentUserRole);

            // When we check whether they can change the target's travel access
            // Then members who manage travel can, except that only full admins can change it for the owner and members who can assign elevated roles, like Auth
            expect(canChangeMemberTravelAccess(policy, policy.employeeList?.[targetLogin], true)).toBe(expected);
        });

        it('lets nobody change travel access without the beta, before travel is provisioned, or for a member still being added', () => {
            // Given a provisioned Control workspace seen by a workspace admin
            const policy = buildTravelWorkspace(CONST.POLICY.ROLE.ADMIN);
            const member = policy.employeeList?.[MEMBER.email];

            // When the beta is off, travel isn't provisioned, or the member is still being added
            // Then even a workspace admin can't change their travel access
            expect(canChangeMemberTravelAccess(policy, member, false)).toBe(false);
            expect(canChangeMemberTravelAccess({...policy, travelSettings: undefined}, member, true)).toBe(false);
            expect(canChangeMemberTravelAccess(policy, {...member, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}, true)).toBe(false);
            expect(canChangeMemberTravelAccess(policy, undefined, true)).toBe(false);
        });

        it('lets a travel admin whose own travel is turned off keep changing other members', () => {
            // Given a provisioned Control workspace where an admin turned off the current travel admin's own travel
            const travelAdminEmail = 'traveladmin@example.com';
            const workspace = buildTravelWorkspace(CONST.POLICY.ROLE.TRAVEL_ADMIN);
            const policy: Policy = {
                ...workspace,
                employeeList: {...workspace.employeeList, [travelAdminEmail]: {email: travelAdminEmail, role: CONST.POLICY.ROLE.TRAVEL_ADMIN, canUseTravel: false}},
            };

            // When we check whether they can change a member's travel access
            // Then they still can, since the role decides who manages access and canUseTravel only decides who can book
            expect(canMemberUseTravel(policy, travelAdminEmail)).toBe(false);
            expect(canChangeMemberTravelAccess(policy, policy.employeeList?.[MEMBER.email], true)).toBe(true);
        });

        it('keeps travel admins from changing the owner even when the owner is not listed as an admin', () => {
            // Given a Control workspace whose owner's employeeList entry doesn't say admin, seen by a travel admin
            const ownerEmail = 'owner@example.com';
            const policy: Policy = {
                ...buildTravelWorkspace(CONST.POLICY.ROLE.TRAVEL_ADMIN),
                employeeList: {[ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.USER}},
            };

            // When the travel admin checks whether they can change the owner's travel access
            // Then they can't, because the owner is recognized by the entry's email and Auth treats the owner as an admin whatever role is listed
            expect(canChangeMemberTravelAccess(policy, policy.employeeList?.[ownerEmail], true)).toBe(false);
        });

        it('keeps travel admins from changing a member whose entry has no email', () => {
            // Given a member entry without an email, so it can't be told apart from the owner
            const policy = buildTravelWorkspace(CONST.POLICY.ROLE.TRAVEL_ADMIN);

            // When a travel admin or a workspace admin checks whether they can change it
            // Then only the workspace admin can, since a workspace admin can change anyone's travel access
            expect(canChangeMemberTravelAccess(policy, {role: CONST.POLICY.ROLE.USER}, true)).toBe(false);
            expect(canChangeMemberTravelAccess({...policy, role: CONST.POLICY.ROLE.ADMIN}, {role: CONST.POLICY.ROLE.USER}, true)).toBe(true);
        });

        it('keeps travel admins from changing access once the workspace is no longer on Control', () => {
            // Given a travel admin on a workspace that was downgraded to Collect
            const policy: Policy = {...buildTravelWorkspace(CONST.POLICY.ROLE.TRAVEL_ADMIN), type: CONST.POLICY.TYPE.TEAM};

            // When they check whether they can change a member's travel access
            // Then they can't, since travel admin is a Control-only role
            expect(canChangeMemberTravelAccess(policy, policy.employeeList?.[MEMBER.email], true)).toBe(false);
        });
    });
});
