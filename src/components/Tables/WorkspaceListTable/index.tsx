import type {DropdownOption, WorkspacesBulkActionType} from '@components/ButtonWithDropdownMenu/types';
import useTabRootScrollProps from '@components/Navigation/TabBarBottomContent/useTabRootScrollProps';
import type {CompareItemsCallback, FilterConfig, IsItemInFilterCallback, IsItemInSearchCallback, TableColumn, TableData, TableHandle} from '@components/Table';
import Table, {composeTableListHeader} from '@components/Table';
import {getBadgeColumnDragMinWidth, getBadgeWidth} from '@components/Table/badgeCellWidths';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePreferredPolicy from '@hooks/usePreferredPolicy';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import type {ModifiedMouseEvent} from '@libs/Navigation/helpers/openInternalRouteInNewTab';
import Navigation from '@libs/Navigation/Navigation';
import {getUserFriendlyWorkspaceType} from '@libs/PolicyUtils';
import type {AvatarSource} from '@libs/UserUtils';

import {fontScale} from '@styles/typography';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type * as OnyxCommon from '@src/types/onyx/OnyxCommon';

import type {ListRenderItemInfo} from '@shopify/flash-list';
import type {ValueOf} from 'type-fest';

import React from 'react';

import WorkspaceListSelectionModeSync from './WorkspaceListSelectionModeSync';
import WorkspaceRow from './WorkspaceTableRow';

type WorkspaceTableColumnKey = 'workspaces' | 'owner' | 'type' | 'actions';

type WorkspaceRowData = TableData & {
    title: string;
    icon?: AvatarSource;
    isDefault: boolean;
    isDeleted: boolean;
    isArchived: boolean;
    isJoinRequestPending: boolean;
    shouldAnimateInHighlight: boolean;
    policyID: string;
    ownerAccountID?: number;
    ownerName?: string;
    ownerLogin?: string;
    ownerAvatar?: AvatarSource;
    type: ValueOf<typeof CONST.POLICY.TYPE>;
    role: string | undefined;
    isEligibleToCopy: boolean;
    isReimburser: boolean;
    iconType: typeof CONST.ICON_TYPE_AVATAR | typeof CONST.ICON_TYPE_ICON;
    errors?: OnyxCommon.Errors;
    pendingAction?: OnyxCommon.PendingAction;
    action: (event?: ModifiedMouseEvent) => void;
    dismissError: () => void;
};

type WorkspaceListTableProps = {
    ref?: React.Ref<TableHandle<WorkspaceRowData, WorkspaceTableColumnKey, string>> | undefined;
    workspaces: WorkspaceRowData[];
    headerComponent?: React.ReactElement;

    /** IDs of the selected workspaces */
    selectedKeys: string[];

    /** Receives the full list of selected IDs, not only the row that changed */
    onRowSelectionChange: (selectedRowKeys: string[]) => void;

    /** The actions offered in the floating bar for the selected workspaces */
    bulkActionOptions: Array<DropdownOption<WorkspacesBulkActionType>>;
};

export default function WorkspaceListTable({ref, workspaces, headerComponent, selectedKeys, onRowSelectionChange, bulkActionOptions}: WorkspaceListTableProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const {contentInsetAdjustmentBehavior, scrollIndicatorInsets} = useTabRootScrollProps();
    const styles = useThemeStyles();
    const {translate, localeCompare} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const canUseArchivePolicies = isBetaEnabled(CONST.BETAS.ARCHIVE_POLICIES);
    const {isRestrictedPolicyCreation} = usePreferredPolicy();
    const illustrations = useMemoizedLazyIllustrations(['PlanetWithMobileApp']);
    const {shouldUseNarrowLayout, isMediumScreenWidth} = useResponsiveLayout();
    const shouldUseNarrowTableLayout = shouldUseNarrowLayout || isMediumScreenWidth;

    const defaultBadgeWidth = getBadgeWidth(styles, translate('common.default'));
    // The Requested badge leads with an icon and its margin.
    const requestedBadgeWidth = getBadgeWidth(styles, translate('workspace.common.requested'), variables.iconSizeExtraSmall + styles.mr1.marginRight);
    const getRowBadgesWidth = (item: WorkspaceRowData) => (item.isDefault ? defaultBadgeWidth : 0) + (item.isJoinRequestPending ? requestedBadgeWidth : 0);
    const shownBadgesWidths = workspaces.map(getRowBadgesWidth).filter((badgesWidth) => badgesWidth > 0);

    const workspaceTableColumns: Array<TableColumn<WorkspaceTableColumnKey, WorkspaceRowData>> = [
        {
            sortable: true,
            key: 'workspaces',
            label: translate('common.workspaces'),
            dynamicSizing: {
                getContentToMeasure: (item) => [{text: item.title, fontSize: fontScale.text, trailingWidth: getRowBadgesWidth(item)}],
                extraWidth: variables.tableMemberCellAvatarWidth,
                dragMinWidth: getBadgeColumnDragMinWidth(shownBadgesWidths, variables.tableMemberCellAvatarWidth),
            },
        },
        {
            sortable: true,
            key: 'owner',
            label: translate('common.owner'),
            dynamicSizing: {
                getContentToMeasure: (item) => (item.ownerName ? [{text: item.ownerName, fontSize: fontScale.text}] : []),
                extraWidth: variables.tableInlineAvatarCellWidth,
            },
        },
        {
            sortable: true,
            key: 'type',
            label: translate('workspace.common.workspaceType'),
            dynamicSizing: {
                getContentToMeasure: (item) => [{text: getUserFriendlyWorkspaceType(item.type, translate), fontSize: fontScale.text}],
                // A workspace type is one of a short, known set of labels, so the column always shows them in full.
                shouldFitContent: true,
            },
        },
        {
            sortable: false,
            key: 'actions',
            width: variables.workspaceTableActionColumnWidth,
            label: '',
            styling: {alignment: CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.END, containerStyles: [styles.pr3]},
        },
    ];

    const compareTableItems: CompareItemsCallback<WorkspaceRowData, WorkspaceTableColumnKey> = (item1, item2, activeSorting) => {
        const orderMultiplier = activeSorting.order === 'asc' ? 1 : -1;

        if (activeSorting.columnKey === 'workspaces') {
            return orderMultiplier * localeCompare(item1.title, item2.title);
        }

        if (activeSorting.columnKey === 'owner') {
            return orderMultiplier * localeCompare(item1.ownerName ?? '', item2.ownerName ?? '');
        }

        if (activeSorting.columnKey === 'type') {
            return orderMultiplier * localeCompare(getUserFriendlyWorkspaceType(item1.type, translate), getUserFriendlyWorkspaceType(item2.type, translate));
        }

        return 0;
    };

    const isTableItemInSearch: IsItemInSearchCallback<WorkspaceRowData> = (item, searchValue) => {
        return item.title.toLowerCase().includes(searchValue.toLowerCase());
    };

    // Submit workspaces lock every member, including the owner, to the Editor role, so Editors there get the same archived access as Admins.
    const canAccessArchived = ({role, type}: Pick<WorkspaceRowData, 'role' | 'type'>) =>
        role === CONST.POLICY.ROLE.ADMIN || role === CONST.POLICY.ROLE.AUDITOR || (type === CONST.POLICY.TYPE.SUBMIT && role === CONST.POLICY.ROLE.EDITOR);
    const canSeeFilter = canUseArchivePolicies && workspaces.some(canAccessArchived);
    const searchBarComponent = (
        <Table.FilterBar
            label={translate('workspace.common.findWorkspace')}
            shouldShowResetFiltersButton={canSeeFilter}
        />
    );
    const tableHeaderComponent = composeTableListHeader(headerComponent, searchBarComponent);

    const renderTableItem = ({item, index}: ListRenderItemInfo<WorkspaceRowData>) => {
        return (
            <WorkspaceRow
                item={item}
                rowIndex={index}
                shouldUseNarrowTableLayout={shouldUseNarrowTableLayout}
            />
        );
    };

    const isItemInFilter: IsItemInFilterCallback<WorkspaceRowData> = (item, filterValues) => {
        if (item.isArchived && !canAccessArchived(item)) {
            return false;
        }

        if (!filterValues || filterValues.length === 0) {
            return !item.isArchived;
        }

        if (filterValues.includes(CONST.POLICY.WORKSPACE_STATUS.ACTIVE) && !item.isArchived) {
            return true;
        }

        if (filterValues.includes(CONST.POLICY.WORKSPACE_STATUS.ARCHIVED) && item.isArchived) {
            return true;
        }

        return false;
    };

    const filterConfig: FilterConfig | undefined = canSeeFilter
        ? {
              status: {
                  label: translate('workspace.common.workspaceStatus'),
                  filterType: CONST.TABLES.FILTER_TYPE.MULTI_SELECT,
                  immediate: true,
                  options: [
                      {
                          label: translate('workspace.common.active'),
                          value: CONST.POLICY.WORKSPACE_STATUS.ACTIVE,
                      },
                      {
                          label: translate('workspace.common.archived'),
                          value: CONST.POLICY.WORKSPACE_STATUS.ARCHIVED,
                      },
                  ],
              },
          }
        : undefined;

    const emptyStateButtons = !isRestrictedPolicyCreation
        ? [
              {
                  buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
                  buttonAction: () =>
                      interceptAnonymousUser(() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CONFIRMATION.path, ROUTES.WORKSPACES_LIST.route)), session),
                  buttonText: translate('workspace.new.newWorkspace'),
                  sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.LIST.EMPTY_STATE_NEW_WORKSPACE,
              },
          ]
        : undefined;

    return (
        <Table
            ref={ref}
            shouldUseDynamicColumns
            columnResizingID={CONST.TABLES.COLUMN_RESIZING_IDS.WORKSPACE_LIST}
            data={canSeeFilter ? workspaces : workspaces.filter((w) => !w.isArchived)}
            columns={workspaceTableColumns}
            renderItem={renderTableItem}
            compareItems={compareTableItems}
            isItemInSearch={isTableItemInSearch}
            initialSortColumn="workspaces"
            title={translate('common.workspaces')}
            keyExtractor={(row, index) => `${row.policyID}-${index}`}
            filters={filterConfig}
            isItemInFilter={isItemInFilter}
            contentInsetAdjustmentBehavior={contentInsetAdjustmentBehavior}
            scrollIndicatorInsets={scrollIndicatorInsets}
            selectionEnabled
            selectedKeys={selectedKeys}
            onRowSelectionChange={onRowSelectionChange}
        >
            <Table.ListHeader>{tableHeaderComponent}</Table.ListHeader>
            <Table.NoResultsState />
            <Table.EmptyState
                titleStyles={styles.pt2}
                containerStyles={styles.mb10}
                headerStyles={styles.emptyStateCardIllustrationContainer}
                headerContentStyles={styles.emptyWorkspaceListStaticIllustrationStyle}
                headerMedia={illustrations.PlanetWithMobileApp}
                title={translate('workspace.emptyWorkspace.title')}
                subtitle={translate('workspace.emptyWorkspace.subtitle')}
                buttons={emptyStateButtons}
            />

            <Table.Header />
            <Table.Body />
            <Table.BulkActionBar options={bulkActionOptions} />
            <WorkspaceListSelectionModeSync />
        </Table>
    );
}

export type {WorkspaceListTableProps, WorkspaceRowData, WorkspaceTableColumnKey};
