/**
 * The columns settings page for the workspace Members table, offering the columns this workspace supports.
 */
import ColumnsSettingsList from '@components/ColumnsSettingsList';

import useApprovalWorkflows from '@hooks/useApprovalWorkflows';
import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';
import usePolicy from '@hooks/usePolicy';
import useWorkspaceMembers from '@hooks/useWorkspaceMembers';
import useWorkspaceTableColumns from '@hooks/useWorkspaceTableColumns';

import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getFirstApproverByMemberEmail, hasMultiLevelApprovalWorkflow} from '@libs/WorkflowUtils';
import {getAvailableWorkspaceMembersColumns, getDefaultWorkspaceMembersColumns, getWorkspaceMembersColumnLabel, WORKSPACE_MEMBERS_REQUIRED_COLUMNS} from '@libs/WorkspaceMembersColumnsUtils';
import {getVisibleTableColumns} from '@libs/WorkspaceTableColumnsUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import type SCREENS from '@src/SCREENS';

import React from 'react';

type WorkspaceMembersColumnsSettingsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.MEMBERS_COLUMNS_SETTINGS>;

function WorkspaceMembersColumnsSettingsPage({route}: WorkspaceMembersColumnsSettingsPageProps) {
    const {policyID} = route.params;
    const policy = usePolicy(policyID);
    const members = useWorkspaceMembers(policy);
    const {enforcedApprovalWorkflows} = useApprovalWorkflows(policy);
    const {isBetaEnabled} = usePermissions();
    const {translate, toLocaleOrdinalWithWords} = useLocalize();
    const {savedColumns, saveColumns, resetColumns} = useWorkspaceTableColumns(CONST.TABLES.WORKSPACE_CUSTOM_COLUMNS_TABLE_IDS.MEMBERS);

    const columnsParams = {
        policy,
        members,
        firstApproverByMemberEmail: getFirstApproverByMemberEmail(enforcedApprovalWorkflows),
        isOfficeLocationsBetaEnabled: isBetaEnabled(CONST.BETAS.COMMUTER_EXCLUSIONS_ARRANGEMENTS),
    };
    const shouldUseOrdinalApproverLabel = hasMultiLevelApprovalWorkflow(enforcedApprovalWorkflows);
    const availableColumns = getAvailableWorkspaceMembersColumns(columnsParams);
    // Only the wide layout offers this page, so it works with the wide table's defaults and visible columns
    const defaultColumns = getDefaultWorkspaceMembersColumns(columnsParams, {shouldUseNarrowLayout: false, isMediumScreenWidth: false});

    const visibleColumns = getVisibleTableColumns({availableColumns, defaultColumns, requiredColumns: WORKSPACE_MEMBERS_REQUIRED_COLUMNS, savedColumns, isWideLayout: true});

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            policyFeature={CONST.POLICY.POLICY_FEATURE.MEMBERS}
        >
            <ColumnsSettingsList
                allColumns={availableColumns}
                defaultSelectedColumns={defaultColumns}
                currentColumns={visibleColumns}
                requiredColumns={new Set(WORKSPACE_MEMBERS_REQUIRED_COLUMNS)}
                getColumnLabel={(column) => getWorkspaceMembersColumnLabel(column, {translate, toLocaleOrdinalWithWords}, shouldUseOrdinalApproverLabel)}
                onSave={(selectedColumns) => {
                    saveColumns(selectedColumns, visibleColumns, availableColumns);
                    Navigation.goBack();
                }}
                onReset={() => {
                    resetColumns();
                    Navigation.goBack();
                }}
                shouldShowResetColumns={!!savedColumns?.length}
            />
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceMembersColumnsSettingsPage;
