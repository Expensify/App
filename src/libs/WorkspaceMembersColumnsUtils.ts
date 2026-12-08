/**
 * Which columns the workspace Members table offers and shows by default. The Members page and its columns settings page
 * both use these, so the settings page opens on exactly what the table shows.
 */
import type {LocaleContextProps} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {Policy, PolicyEmployee} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {hasOfficeLocations} from './OfficeLocationUtils';
import {areApprovalsEnabled, arePaymentsEnabled, isControlPolicy, isPolicyAdmin, shouldHideDynamicExternalWorkflowPeople} from './PolicyUtils';
import {getFirstApproverLabel} from './WorkflowUtils';

type WorkspaceMembersColumn = ValueOf<typeof CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS>;

type WorkspaceMembersColumnsParams = {
    policy: OnyxEntry<Policy>;

    /** The members the table lists */
    members: Array<{policyEmployee: PolicyEmployee}>;

    /** Each member's first approver, keyed by the member's email */
    firstApproverByMemberEmail: Record<string, unknown>;

    isOfficeLocationsBetaEnabled: boolean;
};

const WORKSPACE_MEMBERS_REQUIRED_COLUMNS: WorkspaceMembersColumn[] = [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.MEMBER];

/** Every label except the approver's, which depends on the workspace's workflows */
const WORKSPACE_MEMBERS_COLUMN_TRANSLATION_KEYS: Record<Exclude<WorkspaceMembersColumn, typeof CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.APPROVER>, TranslationPaths> = {
    [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.MEMBER]: 'common.member',
    [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.OFFICE_LOCATION]: 'workspace.people.officeLocation',
    [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.CUSTOM_FIELD_1]: 'workspace.common.customField1',
    [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.CUSTOM_FIELD_2]: 'workspace.common.customField2',
    [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.BANK_ACCOUNT]: 'common.bankAccount',
    [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.ROLE]: 'common.role',
};

/**
 * Returns a column's label, shown in the table header and the columns settings page.
 *
 * @param shouldUseOrdinalApproverLabel - whether any approval workflow has more than one approver
 */
function getWorkspaceMembersColumnLabel(
    column: WorkspaceMembersColumn,
    {translate, toLocaleOrdinalWithWords}: Pick<LocaleContextProps, 'translate' | 'toLocaleOrdinalWithWords'>,
    shouldUseOrdinalApproverLabel: boolean,
): string {
    // One header for the whole table, so it follows the deepest workflow in the workspace.
    if (column === CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.APPROVER) {
        return getFirstApproverLabel(shouldUseOrdinalApproverLabel, translate, toLocaleOrdinalWithWords);
    }
    return translate(WORKSPACE_MEMBERS_COLUMN_TRANSLATION_KEYS[column]);
}

/** Returns the columns this workspace supports, in default order. The columns settings page offers only these. */
function getAvailableWorkspaceMembersColumns({policy, isOfficeLocationsBetaEnabled}: WorkspaceMembersColumnsParams): WorkspaceMembersColumn[] {
    const isControlWorkspace = isControlPolicy(policy);
    const isAvailable: Record<WorkspaceMembersColumn, boolean> = {
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.MEMBER]: true,
        // Unlike the custom fields, this column applies to every workspace type, so it isn't gated on Control.
        // A Dynamic External Workflow set to hide people takes the approval configuration off screen everywhere it is
        // surfaced, so the column goes with it rather than showing approvers the workspace is hiding.
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.APPROVER]: areApprovalsEnabled(policy) && !shouldHideDynamicExternalWorkflowPeople(policy),
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.OFFICE_LOCATION]: isOfficeLocationsBetaEnabled && hasOfficeLocations(policy),
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.CUSTOM_FIELD_1]: isControlWorkspace,
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.CUSTOM_FIELD_2]: isControlWorkspace,
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.BANK_ACCOUNT]: isPolicyAdmin(policy) && arePaymentsEnabled(policy),
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.ROLE]: true,
    };
    return Object.values(CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS).filter((column) => isAvailable[column]);
}

/**
 * Returns the columns the table shows without a saved selection, in default order. These are the rules the table used
 * before custom columns, layout part included, so nothing changes on any screen size, including the Sort by options.
 */
function getDefaultWorkspaceMembersColumns(
    params: WorkspaceMembersColumnsParams,
    {shouldUseNarrowLayout, isMediumScreenWidth}: {shouldUseNarrowLayout: boolean; isMediumScreenWidth: boolean},
): WorkspaceMembersColumn[] {
    const {members, firstApproverByMemberEmail} = params;
    const isWideTableLayout = !shouldUseNarrowLayout && !isMediumScreenWidth;
    const isShownByDefault: Record<WorkspaceMembersColumn, boolean> = {
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.MEMBER]: true,
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.APPROVER]: isWideTableLayout && !isEmptyObject(firstApproverByMemberEmail),
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.OFFICE_LOCATION]: !shouldUseNarrowLayout,
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.CUSTOM_FIELD_1]: !shouldUseNarrowLayout && members.some(({policyEmployee}) => !!policyEmployee.employeeUserID),
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.CUSTOM_FIELD_2]: !shouldUseNarrowLayout && members.some(({policyEmployee}) => !!policyEmployee.employeePayrollID),
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.BANK_ACCOUNT]: isWideTableLayout,
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.ROLE]: true,
    };
    return getAvailableWorkspaceMembersColumns(params).filter((column) => isShownByDefault[column]);
}

export {WORKSPACE_MEMBERS_REQUIRED_COLUMNS, getWorkspaceMembersColumnLabel, getAvailableWorkspaceMembersColumns, getDefaultWorkspaceMembersColumns};
export type {WorkspaceMembersColumn, WorkspaceMembersColumnsParams};
