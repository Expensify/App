import {getAvailableWorkspaceMembersColumns, getDefaultWorkspaceMembersColumns} from '@libs/WorkspaceMembersColumnsUtils';
import type {WorkspaceMembersColumnsParams} from '@libs/WorkspaceMembersColumnsUtils';

import CONST from '@src/CONST';

import createRandomPolicy from '../utils/collections/policies';

function buildParams(overrides: Partial<WorkspaceMembersColumnsParams> = {}): WorkspaceMembersColumnsParams {
    return {
        policy: {
            ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
            role: CONST.POLICY.ROLE.ADMIN,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
        },
        members: [{policyEmployee: {role: CONST.POLICY.ROLE.USER}}],
        firstApproverByMemberEmail: {memberEmail: {}},
        isOfficeLocationsBetaEnabled: false,
        isTravelMemberAccessBetaEnabled: false,
        shouldUseNarrowLayout: false,
        isMediumScreenWidth: false,
        savedColumns: undefined,
        ...overrides,
    };
}

describe('WorkspaceMembersColumnsUtils', () => {
    it('offers every column except office location on a Control workspace', () => {
        // Given a Control workspace with approvals and payments on, an admin viewer and the office locations beta off
        // When the available columns are computed
        const availableColumns = getAvailableWorkspaceMembersColumns(buildParams());

        // Then every column except office location is offered
        expect(availableColumns).toEqual(['member', 'approver', 'customField1', 'customField2', 'bankAccount', 'role']);
    });

    it('does not offer the custom fields on a Collect workspace', () => {
        // Given a Collect workspace
        const params = buildParams({policy: {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), role: CONST.POLICY.ROLE.ADMIN, approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC}});

        // When the available columns are computed
        const availableColumns = getAvailableWorkspaceMembersColumns(params);

        // Then the custom fields aren't offered
        expect(availableColumns).not.toContain('customField1');
        expect(availableColumns).not.toContain('customField2');
    });

    it('shows a custom field by default only when a member has a value, as the table did before custom columns', () => {
        // Given one member with a Custom field 1 value and none with Custom field 2
        const params = buildParams({members: [{policyEmployee: {employeeUserID: 'E-1'}}]});

        // When the default columns are computed
        const defaultColumns = getDefaultWorkspaceMembersColumns(params);

        // Then Custom field 1 shows and Custom field 2 doesn't
        expect(defaultColumns).toEqual(['member', 'approver', 'customField1', 'bankAccount', 'role']);
    });

    it('leaves out approver and bank account by default in the medium layout', () => {
        // Given the medium layout and a member with values in both custom fields
        const params = buildParams({members: [{policyEmployee: {employeeUserID: 'E-1', employeePayrollID: 'P-1'}}], isMediumScreenWidth: true});

        // When the default columns are computed
        const defaultColumns = getDefaultWorkspaceMembersColumns(params);

        // Then approver and bank account aren't shown
        expect(defaultColumns).toEqual(['member', 'customField1', 'customField2', 'role']);
    });

    it('hides the approver by default when no member has an approver', () => {
        // Given no member has a first approver
        const params = buildParams({firstApproverByMemberEmail: {}});

        // When the default columns are computed
        const defaultColumns = getDefaultWorkspaceMembersColumns(params);

        // Then approver isn't shown by default but is offered on the columns settings page
        expect(defaultColumns).not.toContain('approver');
        expect(getAvailableWorkspaceMembersColumns(params)).toContain('approver');
    });
});
