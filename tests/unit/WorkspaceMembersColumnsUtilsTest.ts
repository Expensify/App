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
        ...overrides,
    };
}

describe('WorkspaceMembersColumnsUtils', () => {
    it('offers the custom fields and bank account on a Control workspace managed by an admin with payments on', () => {
        // Given a Control workspace with approvals and payments on, viewed by an admin
        // When the available columns are computed
        const availableColumns = getAvailableWorkspaceMembersColumns(buildParams());

        // Then every column except office location, which needs the beta and office locations, is offered in default order
        expect(availableColumns).toEqual(['member', 'approver', 'customField1', 'customField2', 'bankAccount', 'role']);
    });

    it('does not offer the custom fields on a Collect workspace', () => {
        // Given a Collect workspace, where custom fields are a Control feature
        const params = buildParams({policy: {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), role: CONST.POLICY.ROLE.ADMIN, approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC}});

        // When the available columns are computed
        const availableColumns = getAvailableWorkspaceMembersColumns(params);

        // Then the custom fields are left out of the columns settings page
        expect(availableColumns).not.toContain('customField1');
        expect(availableColumns).not.toContain('customField2');
    });

    it('shows a custom field by default only once a member has a value, as the table did before custom columns', () => {
        // Given one member with a Custom field 1 value and none with Custom field 2
        const params = buildParams({members: [{policyEmployee: {employeeUserID: 'E-1'}}]});

        // When the default columns are computed for the wide layout
        const defaultColumns = getDefaultWorkspaceMembersColumns(params, {shouldUseNarrowLayout: false, isMediumScreenWidth: false});

        // Then only the field with data shows, so users with no saved selection see no change
        expect(defaultColumns).toEqual(['member', 'approver', 'customField1', 'bankAccount', 'role']);
    });

    it('keeps the medium layout defaults, which drop the wide-only columns but keep the custom fields', () => {
        // Given a member with values in both custom fields
        const params = buildParams({members: [{policyEmployee: {employeeUserID: 'E-1', employeePayrollID: 'P-1'}}]});

        // When the default columns are computed for the medium layout
        const defaultColumns = getDefaultWorkspaceMembersColumns(params, {shouldUseNarrowLayout: false, isMediumScreenWidth: true});

        // Then approver and bank account drop out, matching the Sort by options the medium layout always offered
        expect(defaultColumns).toEqual(['member', 'customField1', 'customField2', 'role']);
    });

    it('hides the approver by default when no member has an approver', () => {
        // Given approvals on but no first approver for anyone
        const params = buildParams({firstApproverByMemberEmail: {}});

        // When the default columns are computed for the wide layout
        const defaultColumns = getDefaultWorkspaceMembersColumns(params, {shouldUseNarrowLayout: false, isMediumScreenWidth: false});

        // Then the approver column stays off by default, though the columns settings page still offers it
        expect(defaultColumns).not.toContain('approver');
        expect(getAvailableWorkspaceMembersColumns(params)).toContain('approver');
    });
});
