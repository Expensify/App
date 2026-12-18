import type {LocaleContextProps} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {Policy, PolicyEmployee} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {hasOfficeLocations} from './OfficeLocationUtils';
import {areApprovalsEnabled, arePaymentsEnabled, isControlPolicy, isPolicyAdmin, isWorkspaceProvisionedForTravel, shouldHideDynamicExternalWorkflowPeople} from './PolicyUtils';
import {getFirstApproverLabel} from './WorkflowUtils';
import {getVisibleTableColumns} from './WorkspaceTableColumnsUtils';

type WorkspaceMembersColumn = ValueOf<typeof CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS>;

type WorkspaceMembersColumnsParams = {
    policy: OnyxEntry<Policy>;

    /** The members the table lists */
    members: Array<{policyEmployee: PolicyEmployee}>;

    /** Each member's first approver, keyed by the member's email */
    firstApproverByMemberEmail: Record<string, unknown>;

    isOfficeLocationsBetaEnabled: boolean;

    isTravelMemberAccessBetaEnabled: boolean;

    shouldUseNarrowLayout: boolean;

    isMediumScreenWidth: boolean;

    /** The user's saved columns for the Members table */
    savedColumns: readonly string[] | undefined;
};

type WorkspaceMembersTableColumns = {
    /** Columns the columns settings page offers */
    availableColumns: WorkspaceMembersColumn[];

    /** Columns the table shows by default */
    defaultColumns: WorkspaceMembersColumn[];

    /** Columns the table shows */
    visibleColumns: WorkspaceMembersColumn[];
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
    [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.TRAVEL]: 'workspace.moreFeatures.travel.members.travelAccess',
};

/**
 * Returns a column's label for the table header and the columns settings page.
 *
 * @param shouldUseOrdinalApproverLabel - whether any approval workflow has more than one approver
 */
function getWorkspaceMembersColumnLabel(
    column: WorkspaceMembersColumn,
    translate: LocaleContextProps['translate'],
    toLocaleOrdinalWithWords: LocaleContextProps['toLocaleOrdinalWithWords'],
    shouldUseOrdinalApproverLabel: boolean,
): string {
    if (column === CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.APPROVER) {
        // One header for the whole table. It follows the deepest workflow in the workspace.
        return getFirstApproverLabel(shouldUseOrdinalApproverLabel, translate, toLocaleOrdinalWithWords);
    }
    return translate(WORKSPACE_MEMBERS_COLUMN_TRANSLATION_KEYS[column]);
}

/** Returns the columns this workspace supports in their default order */
function getAvailableWorkspaceMembersColumns({policy, isOfficeLocationsBetaEnabled, isTravelMemberAccessBetaEnabled}: WorkspaceMembersColumnsParams): WorkspaceMembersColumn[] {
    const isControlWorkspace = isControlPolicy(policy);
    const isAvailable: Record<WorkspaceMembersColumn, boolean> = {
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.MEMBER]: true,
        // When the workspace's Dynamic External Workflow has Hide People Table Columns set, the approval workflow is hidden, including this column
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.APPROVER]: areApprovalsEnabled(policy) && !shouldHideDynamicExternalWorkflowPeople(policy),
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.OFFICE_LOCATION]: isOfficeLocationsBetaEnabled && hasOfficeLocations(policy),
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.CUSTOM_FIELD_1]: isControlWorkspace,
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.CUSTOM_FIELD_2]: isControlWorkspace,
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.BANK_ACCOUNT]: isPolicyAdmin(policy) && arePaymentsEnabled(policy),
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.ROLE]: true,
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.TRAVEL]: isTravelMemberAccessBetaEnabled && isWorkspaceProvisionedForTravel(policy?.travelSettings),
    };
    return Object.values(CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS).filter((column) => isAvailable[column]);
}

function getDefaultWorkspaceMembersColumns(params: WorkspaceMembersColumnsParams): WorkspaceMembersColumn[] {
    const {members, firstApproverByMemberEmail, shouldUseNarrowLayout, isMediumScreenWidth} = params;
    const isWideTableLayout = !shouldUseNarrowLayout && !isMediumScreenWidth;
    const isShownByDefault: Record<WorkspaceMembersColumn, boolean> = {
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.MEMBER]: true,
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.APPROVER]: isWideTableLayout && !isEmptyObject(firstApproverByMemberEmail),
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.OFFICE_LOCATION]: !shouldUseNarrowLayout,
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.CUSTOM_FIELD_1]: !shouldUseNarrowLayout && members.some(({policyEmployee}) => !!policyEmployee.employeeUserID),
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.CUSTOM_FIELD_2]: !shouldUseNarrowLayout && members.some(({policyEmployee}) => !!policyEmployee.employeePayrollID),
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.BANK_ACCOUNT]: isWideTableLayout,
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.ROLE]: true,
        [CONST.TABLES.WORKSPACE_MEMBERS_COLUMNS.TRAVEL]: !shouldUseNarrowLayout,
    };
    return getAvailableWorkspaceMembersColumns(params).filter((column) => isShownByDefault[column]);
}

/** Returns the Members table's available, default and visible columns */
function getWorkspaceMembersColumns(params: WorkspaceMembersColumnsParams): WorkspaceMembersTableColumns {
    const availableColumns = getAvailableWorkspaceMembersColumns(params);
    const defaultColumns = getDefaultWorkspaceMembersColumns(params);
    const visibleColumns = getVisibleTableColumns({
        availableColumns,
        defaultColumns,
        requiredColumns: WORKSPACE_MEMBERS_REQUIRED_COLUMNS,
        savedColumns: params.savedColumns,
        isWideLayout: !params.shouldUseNarrowLayout && !params.isMediumScreenWidth,
    });
    return {availableColumns, defaultColumns, visibleColumns};
}

export {WORKSPACE_MEMBERS_REQUIRED_COLUMNS, getWorkspaceMembersColumnLabel, getAvailableWorkspaceMembersColumns, getDefaultWorkspaceMembersColumns, getWorkspaceMembersColumns};
export type {WorkspaceMembersColumn, WorkspaceMembersColumnsParams};
