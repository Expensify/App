import type {DropdownOption, WorkspaceMemberBulkActionType} from '@components/ButtonWithDropdownMenu/types';
import type {CompareItemsCallback, FilterConfig, IsItemInFilterCallback, IsItemInSearchCallback, TableColumn, TableData, TableHandle} from '@components/Table';
import Table, {composeTableListHeader} from '@components/Table';
import {getBadgeColumnDragMinWidth, getBadgeWidth} from '@components/Table/badgeCellWidths';
import compareOptionalValues from '@components/Table/compareOptionalValues';

import useCopySelectionEvent from '@hooks/useCopySelectionEvent';
import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import {getPolicyApproverLogins, isControlPolicy, isSubmitPolicy} from '@libs/PolicyUtils';
import tokenizedSearch from '@libs/tokenizedSearch';
import {getTravelMemberAccessName} from '@libs/TravelMemberOptionUtils';
import {getFirstApproverLabel} from '@libs/WorkflowUtils';

import {fontScale} from '@styles/typography';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type * as OnyxCommon from '@src/types/onyx/OnyxCommon';
import type Rule from '@src/types/onyx/Rule';

import type {ListRenderItemInfo} from '@shopify/flash-list';
import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React from 'react';

import WorkspaceMembersTableRow, {getBankAccountLabel} from './WorkspaceMembersTableRow';

type WorkspaceMembersTableColumnKey = 'member' | 'approver' | 'role' | 'travel' | 'actions' | 'officeLocation' | 'customField1' | 'customField2' | 'bankAccount';

type WorkspaceMemberRowData = TableData & {
    accountID: number;
    login: string;
    /** Whether this member is the workspace billing owner, shown as a badge rather than a role. */
    isOwner?: boolean;
    role?: ValueOf<typeof CONST.POLICY.ROLE>;
    employeeUserID?: string;
    employeePayrollID?: string;
    approverAccountID?: number;
    approverDisplayName?: string;
    approverLogin?: string;
    approverPendingAction?: OnyxCommon.PendingAction;
    officeLocationName?: string;
    hasBankAccount?: boolean;
    bankAccountLastFour?: string;
    name: string;
    email: string;
    shouldShowEmployeeUserID: boolean;
    shouldShowEmployeePayrollID: boolean;
    shouldAnimateInHighlight?: boolean;
    errors?: OnyxCommon.Errors;
    pendingAction?: OnyxCommon.PendingAction;
    invitedSecondaryLogin: string;
    action: () => void;
    dismissError: () => void;
    canEditRole?: boolean;
    onChangeRole?: (role: ValueOf<typeof CONST.POLICY.ROLE>) => void;

    /** Whether the member can book travel, set on workspaces provisioned for travel */
    canUseTravel?: boolean;

    canEditTravelAccess?: boolean;
    onChangeTravelAccess?: (canUseTravel: boolean) => void;
};

type WorkspaceMembersTableProps = {
    ref?: React.Ref<TableHandle<WorkspaceMemberRowData, WorkspaceMembersTableColumnKey, string>> | undefined;
    members: WorkspaceMemberRowData[];
    policy: OnyxEntry<Policy>;
    rulesCollection?: OnyxCollection<Rule>;
    canSelectMembers: boolean;
    selectedKeys: string[];
    shouldShowCustomField1Column: boolean;
    shouldShowCustomField2Column: boolean;
    shouldShowApproverColumn: boolean;
    shouldUseOrdinalApproverLabel: boolean;
    shouldShowOfficeLocationColumn: boolean;
    shouldShowBankAccountColumn: boolean;
    shouldShowTravelColumn: boolean;
    onRowSelectionChange: (selectedRowKeys: string[]) => void;
    headerComponent?: React.ReactElement;

    /** The actions the selected members support, offered in the floating bar the wide layout shows while rows are selected. */
    bulkActionOptions?: Array<DropdownOption<WorkspaceMemberBulkActionType>>;
};

const WORKSPACE_MEMBER_FILTER_VALUES = {
    ADMINS: 'admins',
    APPROVE_ONLY: 'approveOnly',
    APPROVERS: 'approvers',
    AUDITORS: 'auditors',
    CARD_ADMINS: 'cardAdmins',
    EDITORS: 'editors',
    GUESTS: 'guests',
    INTEGRATION_ADMINS: 'integrationAdmins',
    MEMBERS: 'members',
    PAYMENTS_ADMINS: 'paymentsAdmins',
    TRAVEL_ADMINS: 'travelAdmins',
    PEOPLE_ADMINS: 'peopleAdmins',
} as const;

export default function WorkspaceMembersTable({
    ref,
    canSelectMembers,
    policy,
    rulesCollection,
    selectedKeys,
    shouldShowCustomField1Column,
    shouldShowCustomField2Column,
    shouldShowApproverColumn,
    shouldUseOrdinalApproverLabel,
    shouldShowOfficeLocationColumn,
    shouldShowBankAccountColumn,
    shouldShowTravelColumn,
    members,
    onRowSelectionChange,
    headerComponent,
    bulkActionOptions,
}: WorkspaceMembersTableProps) {
    const styles = useThemeStyles();
    const {translate, localeCompare, toLocaleOrdinalWithWords} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const {shouldUseNarrowLayout, isMediumScreenWidth} = useResponsiveLayout();
    useCopySelectionEvent();
    const shouldUseNarrowTableLayout = shouldUseNarrowLayout || isMediumScreenWidth;
    const ownerBadgeWidth = getBadgeWidth(styles, translate('common.owner'));
    const hasOwnerBadge = members.some((member) => member.isOwner);

    const workspaceMembersColumns: Array<TableColumn<WorkspaceMembersTableColumnKey, WorkspaceMemberRowData>> = [
        {
            key: 'member',
            label: translate('common.member'),
            sortable: true,
            dynamicSizing: {
                // The cell stacks the member's name, with the owner's badge after it, above their email, so whichever of the
                // two renders wider decides the column's width.
                getContentToMeasure: (item) => [
                    {text: item.name, fontSize: fontScale.text, trailingWidth: item.isOwner ? ownerBadgeWidth : undefined},
                    {text: item.email, fontSize: fontScale.label},
                ],
                extraWidth: variables.tableMemberCellAvatarWidth,
                minWidth: variables.tableMemberColumnMinWidth,
                dragMinWidth: getBadgeColumnDragMinWidth(hasOwnerBadge ? [ownerBadgeWidth] : [], variables.tableMemberCellAvatarWidth),
            },
        },

        ...(shouldShowApproverColumn
            ? [
                  {
                      sortable: true,
                      key: 'approver' as const,
                      // One header for the whole table, so it follows the deepest workflow in the workspace.
                      label: getFirstApproverLabel(shouldUseOrdinalApproverLabel, translate, toLocaleOrdinalWithWords),
                      dynamicSizing: {
                          getContentToMeasure: (item: WorkspaceMemberRowData) => (item.approverDisplayName ? [{text: item.approverDisplayName}] : []),
                          extraWidth: variables.tableInlineAvatarCellWidth,
                      },
                  },
              ]
            : []),
        ...(shouldShowOfficeLocationColumn
            ? [
                  {
                      sortable: true,
                      key: 'officeLocation' as const,
                      label: translate('workspace.people.officeLocation'),
                      dynamicSizing: {
                          getContentToMeasure: (item: WorkspaceMemberRowData) => (item.officeLocationName ? [{text: item.officeLocationName, fontSize: fontScale.text}] : []),
                      },
                  },
              ]
            : []),
        ...(shouldShowCustomField1Column
            ? [
                  {
                      sortable: true,
                      key: 'customField1' as const,
                      label: translate('workspace.common.customField1'),
                      dynamicSizing: {
                          getContentToMeasure: (item: WorkspaceMemberRowData) => (item.employeeUserID ? [{text: item.employeeUserID, fontSize: fontScale.text}] : []),
                      },
                  },
              ]
            : []),
        ...(shouldShowCustomField2Column
            ? [
                  {
                      sortable: true,
                      key: 'customField2' as const,
                      label: translate('workspace.common.customField2'),
                      dynamicSizing: {
                          getContentToMeasure: (item: WorkspaceMemberRowData) => (item.employeePayrollID ? [{text: item.employeePayrollID, fontSize: fontScale.text}] : []),
                      },
                  },
              ]
            : []),
        ...(shouldShowBankAccountColumn
            ? [
                  {
                      sortable: true,
                      key: 'bankAccount' as const,
                      label: translate('common.bankAccount'),
                      dynamicSizing: {
                          getContentToMeasure: (item: WorkspaceMemberRowData) => [{text: getBankAccountLabel(item, translate), fontSize: fontScale.text}],
                      },
                  },
              ]
            : []),
        {
            key: 'role',
            label: translate('common.role'),
            sortable: true,
            styling: {
                // editableCellHeader matches the padded role cell so the label and value share an edge.
                containerStyles: [styles.editableCellHeader],
            },
            dynamicSizing: {
                getContentToMeasure: (item) => [{text: translate('workspace.common.roleName', item.role), fontSize: fontScale.text}],
                // A role is one of a short, known set of labels, so the column always shows them in full.
                shouldFitContent: true,
                extraWidth: variables.editableCellChromeWidth,
            },
        },
        ...(shouldShowTravelColumn
            ? [
                  {
                      key: 'travel' as const,
                      label: translate('workspace.moreFeatures.travel.members.travelAccess'),
                      sortable: true,
                      styling: {
                          containerStyles: [styles.editableCellHeader],
                      },
                      dynamicSizing: {
                          getContentToMeasure: (item: WorkspaceMemberRowData) =>
                              item.canUseTravel !== undefined ? [{text: getTravelMemberAccessName(translate, item.canUseTravel), fontSize: fontScale.text}] : [],
                          shouldFitContent: true,
                          extraWidth: variables.editableCellChromeWidth,
                      },
                  },
              ]
            : []),
        {
            label: '',
            key: 'actions',
            width: variables.tableCaretColumnWidth,
            sortable: false,
        },
    ];

    const compareTableItems: CompareItemsCallback<WorkspaceMemberRowData, WorkspaceMembersTableColumnKey> = (item1, item2, activeSorting) => {
        const orderMultiplier = activeSorting.order === 'asc' ? 1 : -1;
        const memberNameComparison = localeCompare(item1.name, item2.name) * orderMultiplier;

        if (activeSorting.columnKey === 'member') {
            return memberNameComparison;
        }

        if (activeSorting.columnKey === 'role') {
            const compareRoleNames = (role1: string, role2: string) => localeCompare(translate('workspace.common.roleName', role1), translate('workspace.common.roleName', role2));
            return compareOptionalValues(item1.role, item2.role, compareRoleNames, orderMultiplier, memberNameComparison);
        }

        if (activeSorting.columnKey === 'approver') {
            return compareOptionalValues(item1.approverDisplayName, item2.approverDisplayName, localeCompare, orderMultiplier, memberNameComparison);
        }

        if (activeSorting.columnKey === 'travel') {
            const getTravelName = (item: WorkspaceMemberRowData) => (item.canUseTravel !== undefined ? getTravelMemberAccessName(translate, item.canUseTravel) : undefined);
            return compareOptionalValues(getTravelName(item1), getTravelName(item2), localeCompare, orderMultiplier, memberNameComparison);
        }

        if (activeSorting.columnKey === 'officeLocation') {
            return compareOptionalValues(item1.officeLocationName, item2.officeLocationName, localeCompare, orderMultiplier, memberNameComparison);
        }

        if (activeSorting.columnKey === 'customField1') {
            return compareOptionalValues(item1.employeeUserID, item2.employeeUserID, localeCompare, orderMultiplier, memberNameComparison);
        }

        if (activeSorting.columnKey === 'customField2') {
            return compareOptionalValues(item1.employeePayrollID, item2.employeePayrollID, localeCompare, orderMultiplier, memberNameComparison);
        }

        if (activeSorting.columnKey === 'bankAccount') {
            // Members without a bank account stay last in both directions, and members whose account digits we don't have go right before them
            if (!!item1.hasBankAccount !== !!item2.hasBankAccount) {
                return item1.hasBankAccount ? -1 : 1;
            }
            return compareOptionalValues(item1.bankAccountLastFour, item2.bankAccountLastFour, localeCompare, orderMultiplier, memberNameComparison);
        }

        return 1;
    };

    const isTableItemInSearch: IsItemInSearchCallback<WorkspaceMemberRowData> = (item, searchValue) => {
        const results = tokenizedSearch([item], searchValue, (option) => [option.name, option.email, option.login]);
        return results.length > 0;
    };

    const approverLogins = getPolicyApproverLogins(policy, rulesCollection);

    const isItemInFilter: IsItemInFilterCallback<WorkspaceMemberRowData> = (item, filterValues) => {
        if (!filterValues || filterValues.length === 0) {
            return true;
        }

        const isAdmin = item.role === CONST.POLICY.ROLE.ADMIN;
        if (filterValues.includes(WORKSPACE_MEMBER_FILTER_VALUES.ADMINS) && isAdmin) {
            return true;
        }

        if (filterValues.includes(WORKSPACE_MEMBER_FILTER_VALUES.APPROVERS) && approverLogins.has(item.login)) {
            return true;
        }

        const isAuditor = item.role === CONST.POLICY.ROLE.AUDITOR;
        if (filterValues.includes(WORKSPACE_MEMBER_FILTER_VALUES.AUDITORS) && isAuditor) {
            return true;
        }

        const isCardAdmin = item.role === CONST.POLICY.ROLE.CARD_ADMIN;
        if (filterValues.includes(WORKSPACE_MEMBER_FILTER_VALUES.CARD_ADMINS) && isCardAdmin) {
            return true;
        }

        const isIntegrationAdmin = item.role === CONST.POLICY.ROLE.INTEGRATION_ADMIN;
        if (filterValues.includes(WORKSPACE_MEMBER_FILTER_VALUES.INTEGRATION_ADMINS) && isIntegrationAdmin) {
            return true;
        }

        const isPeopleAdmin = item.role === CONST.POLICY.ROLE.PEOPLE_ADMIN;
        if (filterValues.includes(WORKSPACE_MEMBER_FILTER_VALUES.PEOPLE_ADMINS) && isPeopleAdmin) {
            return true;
        }

        const isPaymentsAdmin = item.role === CONST.POLICY.ROLE.PAYMENTS_ADMIN;
        if (filterValues.includes(WORKSPACE_MEMBER_FILTER_VALUES.PAYMENTS_ADMINS) && isPaymentsAdmin) {
            return true;
        }

        const isTravelAdmin = item.role === CONST.POLICY.ROLE.TRAVEL_ADMIN;
        if (filterValues.includes(WORKSPACE_MEMBER_FILTER_VALUES.TRAVEL_ADMINS) && isTravelAdmin) {
            return true;
        }

        const isGuest = item.role === CONST.POLICY.ROLE.GUEST;
        if (filterValues.includes(WORKSPACE_MEMBER_FILTER_VALUES.GUESTS) && isGuest) {
            return true;
        }

        const isApproveOnly = item.role === CONST.POLICY.ROLE.APPROVE_ONLY;
        if (filterValues.includes(WORKSPACE_MEMBER_FILTER_VALUES.APPROVE_ONLY) && isApproveOnly) {
            return true;
        }

        const isEditor = item.role === CONST.POLICY.ROLE.EDITOR;
        if (filterValues.includes(WORKSPACE_MEMBER_FILTER_VALUES.EDITORS) && isEditor) {
            return true;
        }

        const isMember = item.role === CONST.POLICY.ROLE.USER;
        if (filterValues.includes(WORKSPACE_MEMBER_FILTER_VALUES.MEMBERS) && isMember) {
            return true;
        }

        return false;
    };

    const filterConfig: FilterConfig = {
        role: {
            label: translate('common.role'),
            filterType: CONST.TABLES.FILTER_TYPE.MULTI_SELECT,
            options: [
                {
                    label: translate('workspace.people.admins'),
                    value: WORKSPACE_MEMBER_FILTER_VALUES.ADMINS,
                },
                {
                    label: translate('workspace.people.approvers'),
                    value: WORKSPACE_MEMBER_FILTER_VALUES.APPROVERS,
                },
            ],
        },
    };

    if (isControlPolicy(policy)) {
        filterConfig.role.options.push({
            label: translate('workspace.people.cardAdmins'),
            value: WORKSPACE_MEMBER_FILTER_VALUES.CARD_ADMINS,
        });

        filterConfig.role.options.push({
            label: translate('workspace.people.integrationAdmins'),
            value: WORKSPACE_MEMBER_FILTER_VALUES.INTEGRATION_ADMINS,
        });

        filterConfig.role.options.push({
            label: translate('workspace.people.peopleAdmins'),
            value: WORKSPACE_MEMBER_FILTER_VALUES.PEOPLE_ADMINS,
        });

        filterConfig.role.options.push({
            label: translate('workspace.people.paymentsAdmins'),
            value: WORKSPACE_MEMBER_FILTER_VALUES.PAYMENTS_ADMINS,
        });

        // Travel admins can only be assigned with the travel member access beta
        if (isBetaEnabled(CONST.BETAS.TRAVEL_MEMBER_ACCESS)) {
            filterConfig.role.options.push({
                label: translate('workspace.people.travelAdmins'),
                value: WORKSPACE_MEMBER_FILTER_VALUES.TRAVEL_ADMINS,
            });
        }

        filterConfig.role.options.push({
            label: translate('workspace.people.auditors'),
            value: WORKSPACE_MEMBER_FILTER_VALUES.AUDITORS,
        });

        filterConfig.role.options.push({
            label: translate('workspace.people.guests'),
            value: WORKSPACE_MEMBER_FILTER_VALUES.GUESTS,
        });

        filterConfig.role.options.push({
            label: translate('workspace.people.approveOnly'),
            value: WORKSPACE_MEMBER_FILTER_VALUES.APPROVE_ONLY,
        });
    }

    if (isSubmitPolicy(policy)) {
        filterConfig.role.options.push({
            label: translate('workspace.people.editors'),
            value: WORKSPACE_MEMBER_FILTER_VALUES.EDITORS,
        });
    }

    filterConfig.role.options.push({
        label: translate('workspace.people.members'),
        value: WORKSPACE_MEMBER_FILTER_VALUES.MEMBERS,
    });

    const renderTableItem = ({item, index}: ListRenderItemInfo<WorkspaceMemberRowData>) => {
        return (
            <WorkspaceMembersTableRow
                item={item}
                rowIndex={index}
                shouldUseNarrowTableLayout={shouldUseNarrowTableLayout}
                shouldShowCustomField1Column={shouldShowCustomField1Column}
                shouldShowCustomField2Column={shouldShowCustomField2Column}
                shouldShowApproverColumn={shouldShowApproverColumn}
                shouldShowOfficeLocationColumn={shouldShowOfficeLocationColumn}
                shouldShowBankAccountColumn={shouldShowBankAccountColumn}
                shouldShowTravelColumn={shouldShowTravelColumn}
                policy={policy}
            />
        );
    };
    const tableHeaderComponent = composeTableListHeader(headerComponent, <Table.FilterBar label={translate('workspace.people.findMember')} />);

    return (
        <Table
            shouldUseDynamicColumns
            columnResizingID={CONST.TABLES.COLUMN_RESIZING_IDS.WORKSPACE_MEMBERS}
            ref={ref}
            data={members}
            filters={filterConfig}
            selectedKeys={selectedKeys}
            selectionEnabled={canSelectMembers}
            columns={workspaceMembersColumns}
            initialSortColumn="member"
            title={translate('common.members')}
            renderItem={renderTableItem}
            compareItems={compareTableItems}
            isItemInFilter={isItemInFilter}
            isItemInSearch={isTableItemInSearch}
            keyExtractor={(item) => item.keyForList}
            onRowSelectionChange={onRowSelectionChange}
        >
            <Table.ListHeader>{tableHeaderComponent}</Table.ListHeader>
            <Table.NoResultsState />
            <Table.Header />
            <Table.Body />
            {!!bulkActionOptions && <Table.BulkActionBar options={bulkActionOptions} />}
        </Table>
    );
}

export type {WorkspaceMembersTableColumnKey, WorkspaceMemberRowData};
