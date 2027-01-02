/**
 * One fixture for each folder in src/components/Tables, and the helper that mounts a fixture with react-dom.
 * TablesKeyboardNavigationTest loads this file after switching Jest to the web files, so nothing else should import it.
 */
import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';
import type {TableProps} from '@components/Table';
import type {UnreportedExpenseTableRowData} from '@components/Tables/AddExistingExpenseTable';
import AddExistingExpenseTable from '@components/Tables/AddExistingExpenseTable';
import type {AgentRowData} from '@components/Tables/AgentsTable';
import AgentsTable from '@components/Tables/AgentsTable';
import type {DomainAdminRowData} from '@components/Tables/DomainAdminsTable';
import DomainAdminsTable from '@components/Tables/DomainAdminsTable';
import type {DomainGroupRowData} from '@components/Tables/DomainGroupsTable';
import DomainGroupsTable from '@components/Tables/DomainGroupsTable';
import type {DomainRowData} from '@components/Tables/DomainListTable';
import DomainListTable from '@components/Tables/DomainListTable';
import type {DomainMemberRowData} from '@components/Tables/DomainMembersTable';
import DomainMembersTable from '@components/Tables/DomainMembersTable';
import type {PaymentActivityRowData} from '@components/Tables/PaymentActivityTable';
import PaymentActivityTable from '@components/Tables/PaymentActivityTable';
import type {PersonalExpenseRuleRowData} from '@components/Tables/PersonalExpenseRulesTable';
import PersonalExpenseRulesTable from '@components/Tables/PersonalExpenseRulesTable';
import type {ReportParticipantRowData} from '@components/Tables/ReportParticipantsTable';
import ReportParticipantsTable from '@components/Tables/ReportParticipantsTable';
import type {RoomMemberRowData} from '@components/Tables/RoomMembersTable';
import RoomMembersTable from '@components/Tables/RoomMembersTable';
import type {WorkspaceCategoryTableRowData} from '@components/Tables/WorkspaceCategoriesTable';
import WorkspaceCategoriesTable from '@components/Tables/WorkspaceCategoriesTable';
import WorkspaceCompanyCardsTable from '@components/Tables/WorkspaceCompanyCardsTable';
import WorkspaceDistanceRatesTable from '@components/Tables/WorkspaceDistanceRatesTable';
import type {ExpenseDefaultTableItem} from '@components/Tables/WorkspaceExpenseDefaultsTable';
import WorkspaceExpenseDefaultsTable from '@components/Tables/WorkspaceExpenseDefaultsTable';
import type {WorkspaceExpensifyCardTableRowData} from '@components/Tables/WorkspaceExpensifyCardsTable';
import WorkspaceExpensifyCardsTable from '@components/Tables/WorkspaceExpensifyCardsTable';
import WorkspaceFlagForReviewTable from '@components/Tables/WorkspaceFlagForReviewTable';
import type {WorkspaceRowData} from '@components/Tables/WorkspaceListTable';
import WorkspaceListTable from '@components/Tables/WorkspaceListTable';
import type {WorkspaceMemberRowData} from '@components/Tables/WorkspaceMembersTable';
import WorkspaceMembersTable from '@components/Tables/WorkspaceMembersTable';
import type {PerDiemTableRowData} from '@components/Tables/WorkspacePerDiemTable';
import WorkspacePerDiemTable from '@components/Tables/WorkspacePerDiemTable';
import type {ReportFieldListValueRowData} from '@components/Tables/WorkspaceReportFieldListValuesTable';
import WorkspaceReportFieldListValuesTable from '@components/Tables/WorkspaceReportFieldListValuesTable';
import WorkspaceRequireFieldsTable from '@components/Tables/WorkspaceRequireFieldsTable';
import type {WorkspaceRoomRowData} from '@components/Tables/WorkspaceRoomsTable';
import WorkspaceRoomsTable from '@components/Tables/WorkspaceRoomsTable';
import type {SpendRuleTableItem} from '@components/Tables/WorkspaceSpendRulesTable';
import WorkspaceSpendRulesTable from '@components/Tables/WorkspaceSpendRulesTable';
import type {WorkspaceTagTableRowData} from '@components/Tables/WorkspaceTagsTable';
import WorkspaceTagsTable from '@components/Tables/WorkspaceTagsTable';
import type {WorkspaceTaxTableRowData} from '@components/Tables/WorkspaceTaxesTable';
import WorkspaceTaxesTable from '@components/Tables/WorkspaceTaxesTable';
import type {WorkspaceVendorTableRowData} from '@components/Tables/WorkspaceVendorsTable';
import WorkspaceVendorsTable from '@components/Tables/WorkspaceVendorsTable';
import WorkspaceViewTagsTable from '@components/Tables/WorkspaceViewTagsTable';

import type {FlagForReviewTableItem} from '@libs/FlagForReviewRulesUtils';
import type {RequireFieldsTableItem} from '@libs/RequireFieldsRulesUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CompanyCardFeedWithDomainID} from '@src/types/onyx/CardFeeds';

import type {ReactElement} from 'react';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import {createStackNavigator} from '@react-navigation/stack';
import React, {act, useState} from 'react';
import {createRoot} from 'react-dom/client';
import Onyx from 'react-native-onyx';

import createMock from './createMock';
import {buildDistanceRateTableItem} from './DistanceRatesTableTestUtils';
import waitForBatchedUpdates from './waitForBatchedUpdates';

type SelectionProps = {
    selectedKeys: string[];
    onRowSelectionChange: NonNullable<TableProps<{keyForList: string}>['onRowSelectionChange']>;
};

type RenderedTableFixture = {
    /** Whether the table offers row selection. The test compares this with the checkboxes the table shows. */
    isSelectable: boolean;

    /** Renders the table with one enabled row for each of ROW_NAMES */
    renderTable: (selectionProps: SelectionProps) => ReactElement;
};

type TableFixture =
    | RenderedTableFixture
    | {
          /** Why the folder has no table of its own to render, naming the fixture that covers it */
          notRenderedReason: string;
      };

// In alphabetical order, because most tables sort their rows by name
const ROW_NAMES = ['Alpha', 'Bravo', 'Charlie'];
const POLICY_ID = 'policy1';
const DOMAIN_ACCOUNT_ID = 1;
const COMPANY_CARD_BANK = CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE;
const COMPANY_CARD_FEED: CompanyCardFeedWithDomainID = `${COMPANY_CARD_BANK}#${DOMAIN_ACCOUNT_ID}`;
const EMPTY_STATE = {title: ''};
const SCREEN_WRAPPER_STATUS = {didScreenTransitionEnd: true, isSafeAreaTopPaddingApplied: true, isSafeAreaBottomPaddingApplied: true};

const buildMember = (name: string, index: number) => ({keyForList: name, accountID: index + 1, name, login: `${name}@test.com`, email: `${name}@test.com`});
const buildCategoryRule = (name: string) => ({keyForList: name, ruleID: name, categoryName: name, typeLabel: 'Require', conditionText: name, ruleDescription: name, searchTokens: [name]});
const buildTag = (name: string) => createMock<WorkspaceTagTableRowData>({keyForList: name, name, value: name, enabled: true, showEnabledSwitch: true});

const TABLE_FIXTURES: Record<string, TableFixture> = {
    AddExistingExpenseTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <AddExistingExpenseTable
                {...selectionProps}
                data={ROW_NAMES.map((name) =>
                    createMock<UnreportedExpenseTableRowData>({
                        keyForList: name,
                        transactionID: name,
                        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                        merchant: name,
                        amount: 100,
                        currency: CONST.CURRENCY.USD,
                        created: '2026-01-01',
                    }),
                )}
            />
        ),
    },
    AgentsTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <AgentsTable
                {...selectionProps}
                canSelectAgents
                columnResizingID="agents"
                agents={ROW_NAMES.map((name, index) => createMock<AgentRowData>({keyForList: name, accountID: index + 1, displayName: name, login: `${name}@test.com`}))}
            />
        ),
    },
    DomainAdminsTable: {
        isSelectable: false,
        renderTable: () => (
            <DomainAdminsTable
                domainAccountID={DOMAIN_ACCOUNT_ID}
                requests={[]}
                admins={ROW_NAMES.map((name, index) => createMock<DomainAdminRowData>({...buildMember(name, index), rowType: CONST.DOMAIN.ADMINS.ROW_TYPE.ADMIN}))}
            />
        ),
    },
    DomainGroupsTable: {
        isSelectable: false,
        renderTable: () => (
            <DomainGroupsTable
                domainAccountID={DOMAIN_ACCOUNT_ID}
                groups={ROW_NAMES.map((name) => createMock<DomainGroupRowData>({keyForList: name, groupID: name, name, memberCount: 1}))}
            />
        ),
    },
    DomainListTable: {
        isSelectable: false,
        renderTable: () => (
            <DomainListTable
                domains={ROW_NAMES.map((name, index) => createMock<DomainRowData>({keyForList: name, domainAccountID: index + 1, title: name, isAdmin: true, isValidated: true}))}
            />
        ),
    },
    DomainMembersTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <DomainMembersTable
                {...selectionProps}
                selectionEnabled
                shouldShowGroupColumn={false}
                domainAccountID={DOMAIN_ACCOUNT_ID}
                members={ROW_NAMES.map((name, index) => createMock<DomainMemberRowData>(buildMember(name, index)))}
            />
        ),
    },
    PaymentActivityTable: {
        isSelectable: false,
        renderTable: () => (
            <PaymentActivityTable
                countsMembers={false}
                activeUsers={ROW_NAMES.map((name, index) => createMock<PaymentActivityRowData>(buildMember(name, index)))}
            />
        ),
    },
    PersonalExpenseRulesTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <PersonalExpenseRulesTable
                {...selectionProps}
                personalExpenseRules={ROW_NAMES.map((name) => createMock<PersonalExpenseRuleRowData>({keyForList: name, merchant: name, changes: name}))}
            />
        ),
    },
    ReportParticipantsTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <ReportParticipantsTable
                {...selectionProps}
                selectionEnabled
                isGroupChat
                members={ROW_NAMES.map((name, index) => createMock<ReportParticipantRowData>({...buildMember(name, index), isGroupChat: true}))}
            />
        ),
    },
    RoomMembersTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <RoomMembersTable
                {...selectionProps}
                selectionEnabled
                members={ROW_NAMES.map((name, index) => createMock<RoomMemberRowData>(buildMember(name, index)))}
            />
        ),
    },
    WorkspaceCategoriesTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <WorkspaceCategoriesTable
                {...selectionProps}
                selectionEnabled
                shouldShowGLCodeColumn={false}
                shouldShowPayrollCodeColumn={false}
                shouldShowApproverColumn={false}
                emptyStateSubtitleText=""
                emptyStateButtons={undefined}
                categories={ROW_NAMES.map((name) => createMock<WorkspaceCategoryTableRowData>({keyForList: name, name, enabled: true}))}
            />
        ),
    },
    WorkspaceCategoryRulesTable: {
        notRenderedReason: 'It is the shared base of WorkspaceFlagForReviewTable and WorkspaceRequireFieldsTable, which pass it their own rows and are both rendered here.',
    },
    WorkspaceCompanyCardsTable: {
        isSelectable: true,
        // This table keeps its selection to itself, so it takes no selection props
        renderTable: () => (
            <WorkspaceCompanyCardsTable
                policyID={POLICY_ID}
                domainOrWorkspaceAccountID={DOMAIN_ACCOUNT_ID}
                isPolicyLoaded
                isPageFetchPending={false}
                isAssigningCardDisabled={false}
                canWriteCompanyCards
                isSelectionModeEnabled={false}
                onAssignCard={jest.fn()}
                onReloadPage={jest.fn()}
                onReloadFeed={jest.fn()}
                companyCards={{
                    isNoFeed: false,
                    isFeedPending: false,
                    isFeedAdded: true,
                    bankName: COMPANY_CARD_BANK,
                    feedName: COMPANY_CARD_FEED,
                    selectedFeed: {feed: COMPANY_CARD_BANK},
                    companyCardEntries: ROW_NAMES.map((name) => ({cardName: name, encryptedCardNumber: name, isAssigned: false})),
                }}
            />
        ),
    },
    WorkspaceDistanceRatesTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <WorkspaceDistanceRatesTable
                {...selectionProps}
                selectionEnabled
                policyID={POLICY_ID}
                canWriteDistanceRates
                isDistanceRateTaxEnabled={false}
                isGovernmentRateAutoUpdateEnabled={false}
                ratesData={ROW_NAMES.map((name) => buildDistanceRateTableItem({customUnitRateID: name, name, rate: 100, enabled: true}))}
            />
        ),
    },
    WorkspaceExpenseDefaultsTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <WorkspaceExpenseDefaultsTable
                {...selectionProps}
                selectionEnabled
                rulesData={ROW_NAMES.map((name) => createMock<ExpenseDefaultTableItem>({...buildCategoryRule(name), section: CONST.POLICY.EXPENSE_DEFAULTS_SECTION.MERCHANTS}))}
            />
        ),
    },
    WorkspaceExpensifyCardsTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <WorkspaceExpensifyCardsTable
                {...selectionProps}
                selectionEnabled
                policyID={POLICY_ID}
                policy={undefined}
                shouldShowExportAccountColumn={false}
                cards={ROW_NAMES.map((name, index) =>
                    createMock<WorkspaceExpensifyCardTableRowData>({
                        keyForList: name,
                        name,
                        cardID: index + 1,
                        card: {cardID: index + 1},
                        lastFourPAN: '1234',
                        limit: 100,
                        remainingLimit: 100,
                    }),
                )}
            />
        ),
    },
    WorkspaceFlagForReviewTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <WorkspaceFlagForReviewTable
                {...selectionProps}
                selectionEnabled
                emptyState={EMPTY_STATE}
                rulesData={ROW_NAMES.map((name) => createMock<FlagForReviewTableItem>(buildCategoryRule(name)))}
            />
        ),
    },
    WorkspaceListTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <WorkspaceListTable
                {...selectionProps}
                bulkActionOptions={[]}
                workspaces={ROW_NAMES.map((name) =>
                    createMock<WorkspaceRowData>({
                        keyForList: name,
                        policyID: name,
                        title: name,
                        type: CONST.POLICY.TYPE.TEAM,
                        role: CONST.POLICY.ROLE.ADMIN,
                        iconType: CONST.ICON_TYPE_AVATAR,
                    }),
                )}
            />
        ),
    },
    WorkspaceMembersTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <WorkspaceMembersTable
                {...selectionProps}
                canSelectMembers
                policy={undefined}
                shouldShowCustomField1Column={false}
                shouldShowCustomField2Column={false}
                shouldShowApproverColumn={false}
                shouldUseOrdinalApproverLabel={false}
                shouldShowOfficeLocationColumn={false}
                shouldShowBankAccountColumn={false}
                shouldShowTravelColumn={false}
                members={ROW_NAMES.map((name, index) => createMock<WorkspaceMemberRowData>({...buildMember(name, index), role: CONST.POLICY.ROLE.USER}))}
            />
        ),
    },
    WorkspacePerDiemTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <WorkspacePerDiemTable
                {...selectionProps}
                selectionEnabled
                emptyState={EMPTY_STATE}
                perDiemData={ROW_NAMES.map((name) =>
                    createMock<PerDiemTableRowData>({keyForList: name, subRateID: name, rateID: name, destination: name, subRateName: name, rate: 100, formattedAmount: '$1.00'}),
                )}
            />
        ),
    },
    WorkspaceReportFieldListValuesTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <WorkspaceReportFieldListValuesTable
                {...selectionProps}
                selectionEnabled
                isInvoicePage={false}
                listValues={ROW_NAMES.map((name, index) => createMock<ReportFieldListValueRowData>({keyForList: name, name, value: name, index, enabled: true}))}
            />
        ),
    },
    WorkspaceRequireFieldsTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <WorkspaceRequireFieldsTable
                {...selectionProps}
                selectionEnabled
                emptyState={EMPTY_STATE}
                rulesData={ROW_NAMES.map((name) => createMock<RequireFieldsTableItem>(buildCategoryRule(name)))}
            />
        ),
    },
    WorkspaceRoomsTable: {
        isSelectable: false,
        renderTable: () => (
            <WorkspaceRoomsTable
                policyID={POLICY_ID}
                rooms={ROW_NAMES.map((name) => createMock<WorkspaceRoomRowData>({keyForList: name, reportID: name, name, memberCount: 1}))}
            />
        ),
    },
    WorkspaceSpendRulesTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <WorkspaceSpendRulesTable
                {...selectionProps}
                selectionEnabled
                emptyState={EMPTY_STATE}
                rulesData={ROW_NAMES.map((name) =>
                    createMock<SpendRuleTableItem>({keyForList: name, ruleID: name, actionLabel: 'Block', cardSummary: name, ruleSummary: name, searchTokens: [name]}),
                )}
            />
        ),
    },
    WorkspaceTagsTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <WorkspaceTagsTable
                {...selectionProps}
                selectionEnabled
                isMultiLevelTags={false}
                hasDependentTags={false}
                shouldShowGLCodeColumn={false}
                shouldShowApproverColumn={false}
                emptyState={EMPTY_STATE}
                tags={ROW_NAMES.map(buildTag)}
            />
        ),
    },
    WorkspaceTaxesTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <WorkspaceTaxesTable
                {...selectionProps}
                selectionEnabled
                shouldShowTaxCodeColumn={false}
                bulkActionOptions={[{text: 'Delete', value: CONST.POLICY.BULK_ACTION_TYPES.DELETE, sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL}]}
                taxes={ROW_NAMES.map((name) => createMock<WorkspaceTaxTableRowData>({keyForList: name, name, taxCode: name, taxRateValue: '5%', defaultLabel: '', enabled: true}))}
            />
        ),
    },
    WorkspaceVendorsTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <WorkspaceVendorsTable
                {...selectionProps}
                selectionEnabled
                policyID={POLICY_ID}
                vendors={ROW_NAMES.map((name) => createMock<WorkspaceVendorTableRowData>({keyForList: name, name, enabled: true}))}
            />
        ),
    },
    WorkspaceViewTagsTable: {
        isSelectable: true,
        renderTable: (selectionProps) => (
            <WorkspaceViewTagsTable
                {...selectionProps}
                selectionEnabled
                hasDependentTags={false}
                tags={ROW_NAMES.map(buildTag)}
            />
        ),
    },
};

const Stack = createStackNavigator();

function FixtureScreen({renderTable}: Pick<RenderedTableFixture, 'renderTable'>) {
    const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
    return <ScreenWrapperStatusContext.Provider value={SCREEN_WRAPPER_STATUS}>{renderTable({selectedKeys, onRowSelectionChange: setSelectedKeys})}</ScreenWrapperStatusContext.Provider>;
}

/** Loads what the tables read from outside their props */
async function setUpTableData() {
    Onyx.init({keys: ONYXKEYS});
    await IntlStore.load(CONST.LOCALES.EN);
    // The agents and rooms tables show a loading state until these are set
    await Onyx.multiSet({[ONYXKEYS.ARE_AGENTS_LOADED]: true, [ONYXKEYS.POLICY_ROOMS_METADATA]: {[POLICY_ID]: {isLoaded: true}}});
}

/** Mounts a table on a focused screen in the document and returns the function that unmounts it */
async function mountTable({renderTable}: RenderedTableFixture) {
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);

    // eslint-disable-next-line testing-library/no-unnecessary-act -- the rule takes react-dom's render for the one of Testing Library, which wraps itself in act
    await act(async () => {
        root.render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, PortalProvider, ModalProvider]}>
                <NavigationContainer>
                    <Stack.Navigator>
                        <Stack.Screen
                            name="Table"
                            // The Expensify Card table's header reads the workspace from the route
                            initialParams={{policyID: POLICY_ID}}
                        >
                            {() => <FixtureScreen renderTable={renderTable} />}
                        </Stack.Screen>
                    </Stack.Navigator>
                </NavigationContainer>
            </ComposeProviders>,
        );
        await waitForBatchedUpdates();
    });

    return () => {
        act(() => root.unmount());
        container.remove();
    };
}

export {act, mountTable, setUpTableData, TABLE_FIXTURES};
