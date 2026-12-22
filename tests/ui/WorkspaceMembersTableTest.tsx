import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';
import type {TableHandle} from '@components/Table';
import type {WorkspaceMemberRowData, WorkspaceMembersTableColumnKey} from '@components/Tables/WorkspaceMembersTable';
import WorkspaceMembersTable from '@components/Tables/WorkspaceMembersTable';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';

import type {WorkspaceMembersColumn} from '@libs/WorkspaceMembersColumnsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// Per-column sort header buttons only render in the wide layout, since TableHeader renders just the table title on
// narrow, so the layout hook is pinned to wide rather than left at whatever the test environment reports.
jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: jest.fn(() => ({shouldUseNarrowLayout: false, isSmallScreenWidth: false, isMediumScreenWidth: false})),
}));

const SCREEN_WRAPPER_STATUS = {didScreenTransitionEnd: true, isSafeAreaTopPaddingApplied: true, isSafeAreaBottomPaddingApplied: true};

function buildMember(overrides: Partial<WorkspaceMemberRowData> & Pick<WorkspaceMemberRowData, 'keyForList' | 'login' | 'name' | 'email' | 'accountID'>): WorkspaceMemberRowData {
    return {
        role: CONST.POLICY.ROLE.USER,
        invitedSecondaryLogin: '',
        action: jest.fn(),
        dismissError: jest.fn(),
        ...overrides,
    };
}

function renderTable(
    members: WorkspaceMemberRowData[],
    tableRef: React.RefObject<TableHandle<WorkspaceMemberRowData, WorkspaceMembersTableColumnKey, string> | null>,
    shouldShowTravelColumn = false,
    visibleColumns: WorkspaceMembersColumn[] = shouldShowTravelColumn ? ['member', 'approver', 'bankAccount', 'role', 'travel'] : ['member', 'approver', 'bankAccount', 'role'],
) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider, ModalProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <ScreenWrapperStatusContext.Provider value={SCREEN_WRAPPER_STATUS}>
                        <WorkspaceMembersTable
                            ref={tableRef}
                            members={members}
                            policy={undefined}
                            canSelectMembers={false}
                            selectedKeys={[]}
                            visibleColumns={visibleColumns}
                            hasCustomizedColumns={false}
                            onEditColumns={jest.fn()}
                            onResetColumns={jest.fn()}
                            shouldUseOrdinalApproverLabel={false}
                            onRowSelectionChange={jest.fn()}
                        />
                    </ScreenWrapperStatusContext.Provider>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
}

describe('WorkspaceMembersTable', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    describe('approver sorting', () => {
        it('sorts members by their approver, with unapproved members last in both directions, and ties broken by member name', async () => {
            // Given members where only some have an approver, since the ones without must sort last
            const members: WorkspaceMemberRowData[] = [
                buildMember({
                    keyForList: 'walter',
                    login: 'walter@example.com',
                    email: 'walter@example.com',
                    name: 'Walter',
                    accountID: 1,
                    approverAccountID: 10,
                    approverDisplayName: 'Ann Manager',
                }),
                buildMember({
                    keyForList: 'nina',
                    login: 'nina@example.com',
                    email: 'nina@example.com',
                    name: 'Nina',
                    accountID: 2,
                    approverAccountID: 11,
                    approverDisplayName: 'Zoe Manager',
                }),
                buildMember({keyForList: 'carol', login: 'carol@example.com', email: 'carol@example.com', name: 'Carol', accountID: 3}),
                buildMember({keyForList: 'brian', login: 'brian@example.com', email: 'brian@example.com', name: 'Brian', accountID: 5}),
                buildMember({
                    keyForList: 'adam',
                    login: 'adam@example.com',
                    email: 'adam@example.com',
                    name: 'Adam',
                    accountID: 4,
                    approverAccountID: 10,
                    approverDisplayName: 'Ann Manager',
                }),
            ];

            const tableRef = React.createRef<TableHandle<WorkspaceMemberRowData, WorkspaceMembersTableColumnKey, string>>();
            renderTable(members, tableRef);
            await waitForBatchedUpdatesWithAct();

            // The table renders a page title, so Table.tsx also renders a duplicate sticky header (hidden from
            // assistive tech but still queryable) alongside the declared one, hence getAllByLabelText rather than
            // getByLabelText. Either copy toggles the same shared sorting state.
            const [approverHeader] = screen.getAllByLabelText(TestHelper.translateLocal('workflowsPage.approver'));
            fireEvent.press(approverHeader);

            // Descending, because pressing a header flips whichever order the table was already in, and it starts
            // on the member column ascending. Zoe's member comes first, then Ann's (the member-name tiebreak
            // reverses too, since it reuses the same order-multiplied comparison: Walter before Adam). Brian and
            // Carol have no approver, so they stay at the end and order by member name among themselves.
            expect(tableRef.current?.getActiveSorting()).toEqual({columnKey: 'approver', order: 'desc'});
            expect(tableRef.current?.getProcessedData().map((item) => item.name)).toEqual(['Nina', 'Walter', 'Adam', 'Carol', 'Brian']);

            fireEvent.press(approverHeader);

            // Ascending: Ann's members first (tie broken by member name: Adam before Walter), then Zoe's member.
            // Brian and Carol stay last rather than moving to the front, since members without an approver sort
            // last in both directions.
            expect(tableRef.current?.getActiveSorting()).toEqual({columnKey: 'approver', order: 'asc'});
            expect(tableRef.current?.getProcessedData().map((item) => item.name)).toEqual(['Adam', 'Walter', 'Nina', 'Brian', 'Carol']);
        });
    });

    describe('bank account sorting', () => {
        it('sorts members by their bank account last four, with members without one last in both directions', async () => {
            // Given members where only some have a bank account, since the ones without must sort last, and one whose
            // last four is not sent, since it must sort after the ones with digits but before the ones without an account
            const members: WorkspaceMemberRowData[] = [
                buildMember({keyForList: 'nina', login: 'nina@example.com', email: 'nina@example.com', name: 'Nina', accountID: 1, hasBankAccount: true, bankAccountLastFour: '5382'}),
                buildMember({keyForList: 'carol', login: 'carol@example.com', email: 'carol@example.com', name: 'Carol', accountID: 2}),
                buildMember({keyForList: 'adam', login: 'adam@example.com', email: 'adam@example.com', name: 'Adam', accountID: 3, hasBankAccount: true, bankAccountLastFour: '1809'}),
                buildMember({keyForList: 'brian', login: 'brian@example.com', email: 'brian@example.com', name: 'Brian', accountID: 4}),
                buildMember({keyForList: 'dana', login: 'dana@example.com', email: 'dana@example.com', name: 'Dana', accountID: 5, hasBankAccount: true}),
            ];

            const tableRef = React.createRef<TableHandle<WorkspaceMemberRowData, WorkspaceMembersTableColumnKey, string>>();
            renderTable(members, tableRef);
            await waitForBatchedUpdatesWithAct();

            // When the Bank account header is pressed, which sorts descending first
            const [bankAccountHeader] = screen.getAllByLabelText(TestHelper.translateLocal('common.bankAccount'));
            fireEvent.press(bankAccountHeader);

            // Then the last fours go high to low, followed by the member without a last four, and the members without one stay at the bottom
            expect(tableRef.current?.getActiveSorting()).toEqual({columnKey: 'bankAccount', order: 'desc'});
            expect(tableRef.current?.getProcessedData().map((item) => item.name)).toEqual(['Nina', 'Adam', 'Dana', 'Carol', 'Brian']);

            // When the header is pressed again to flip the order
            fireEvent.press(bankAccountHeader);

            // Then the last fours go low to high, followed by the member without a last four, and the members without one are still at the bottom
            expect(tableRef.current?.getActiveSorting()).toEqual({columnKey: 'bankAccount', order: 'asc'});
            expect(tableRef.current?.getProcessedData().map((item) => item.name)).toEqual(['Adam', 'Nina', 'Dana', 'Brian', 'Carol']);
        });
    });

    describe('bank account column', () => {
        it('shows the last four when sent, otherwise whether the member has a bank account', async () => {
            // Given a member with the last four of their bank account, one with a bank account but no last four, and one without a bank account
            const members: WorkspaceMemberRowData[] = [
                buildMember({keyForList: 'nina', login: 'nina@example.com', email: 'nina@example.com', name: 'Nina', accountID: 1, hasBankAccount: true, bankAccountLastFour: '5382'}),
                buildMember({keyForList: 'dana', login: 'dana@example.com', email: 'dana@example.com', name: 'Dana', accountID: 2, hasBankAccount: true}),
                buildMember({keyForList: 'carol', login: 'carol@example.com', email: 'carol@example.com', name: 'Carol', accountID: 3, hasBankAccount: false}),
            ];

            // When the table is rendered
            const tableRef = React.createRef<TableHandle<WorkspaceMemberRowData, WorkspaceMembersTableColumnKey, string>>();
            renderTable(members, tableRef);
            await waitForBatchedUpdatesWithAct();

            // Then the column shows the last four for the first one, and Yes or No for the others
            expect(screen.getByText(`${TestHelper.translateLocal('paymentMethodList.accountLastFour')} 5382`)).toBeOnTheScreen();
            expect(screen.getByText(TestHelper.translateLocal('common.yes'))).toBeOnTheScreen();
            expect(screen.getByText(TestHelper.translateLocal('common.no'))).toBeOnTheScreen();
        });
    });

    describe('owner role', () => {
        it('includes the owner when filtering by Admins, because ownership is no longer a separate role', async () => {
            // Given an owner whose real role is Workspace admin, plus a member and an auditor
            const members: WorkspaceMemberRowData[] = [
                buildMember({keyForList: 'zara', login: 'zara@example.com', email: 'zara@example.com', name: 'Zara', accountID: 1, role: CONST.POLICY.ROLE.ADMIN, isOwner: true}),
                buildMember({keyForList: 'adam', login: 'adam@example.com', email: 'adam@example.com', name: 'Adam', accountID: 2, role: CONST.POLICY.ROLE.ADMIN}),
                buildMember({keyForList: 'mia', login: 'mia@example.com', email: 'mia@example.com', name: 'Mia', accountID: 3, role: CONST.POLICY.ROLE.USER}),
                buildMember({keyForList: 'ben', login: 'ben@example.com', email: 'ben@example.com', name: 'Ben', accountID: 4, role: CONST.POLICY.ROLE.AUDITOR}),
            ];

            const tableRef = React.createRef<TableHandle<WorkspaceMemberRowData, WorkspaceMembersTableColumnKey, string>>();
            renderTable(members, tableRef);
            await waitForBatchedUpdatesWithAct();

            // When the Admins filter is applied
            act(() => {
                tableRef.current?.updateFilter({key: 'role', value: ['admins']});
            });
            await waitForBatchedUpdatesWithAct();

            // Then the owner is kept with the other workspace admins
            expect(tableRef.current?.getProcessedData().map((item) => item.name)).toEqual(['Adam', 'Zara']);
        });

        it('sorts the owner with other workspace admins when sorting by Role', async () => {
            // Given an owner whose real role is Workspace admin, so Role sorting should not isolate them
            const members: WorkspaceMemberRowData[] = [
                buildMember({keyForList: 'zara', login: 'zara@example.com', email: 'zara@example.com', name: 'Zara', accountID: 1, role: CONST.POLICY.ROLE.ADMIN, isOwner: true}),
                buildMember({keyForList: 'adam', login: 'adam@example.com', email: 'adam@example.com', name: 'Adam', accountID: 2, role: CONST.POLICY.ROLE.ADMIN}),
                buildMember({keyForList: 'mia', login: 'mia@example.com', email: 'mia@example.com', name: 'Mia', accountID: 3, role: CONST.POLICY.ROLE.USER}),
                buildMember({keyForList: 'ben', login: 'ben@example.com', email: 'ben@example.com', name: 'Ben', accountID: 4, role: CONST.POLICY.ROLE.AUDITOR}),
            ];

            const tableRef = React.createRef<TableHandle<WorkspaceMemberRowData, WorkspaceMembersTableColumnKey, string>>();
            renderTable(members, tableRef);
            await waitForBatchedUpdatesWithAct();

            // When the Role header is pressed, which sorts descending first
            const [roleHeader] = screen.getAllByLabelText(TestHelper.translateLocal('common.role'));
            fireEvent.press(roleHeader);

            // Then workspace admins (owner included) group together, then members, then auditors
            expect(tableRef.current?.getActiveSorting()).toEqual({columnKey: 'role', order: 'desc'});
            expect(tableRef.current?.getProcessedData().map((item) => item.name)).toEqual(['Zara', 'Adam', 'Mia', 'Ben']);
        });
    });

    describe('row accessibility label', () => {
        it("reads the visible columns in the row's accessible name", async () => {
            // Given visible columns that leave out Custom field 1 and put Role second
            const members = [
                buildMember({
                    keyForList: 'adam',
                    login: 'adam@example.com',
                    email: 'adam@example.com',
                    name: 'Adam',
                    accountID: 1,
                    officeLocationName: 'Auckland',
                    employeeUserID: 'U-1',
                    employeePayrollID: 'P-1',
                }),
            ];

            // When the table renders
            const tableRef = React.createRef<TableHandle<WorkspaceMemberRowData, WorkspaceMembersTableColumnKey, string>>();
            renderTable(members, tableRef, false, ['member', 'role', 'customField2', 'officeLocation']);
            await waitForBatchedUpdatesWithAct();

            // Then the row's accessible name reads those columns in that order, without Custom field 1
            const row = screen.getByRole(CONST.ROLE.BUTTON, {name: /^Adam, /});
            expect(String(row.props.accessibilityLabel).split(', ')).toEqual([
                'Adam',
                'adam@example.com',
                TestHelper.translateLocal('workspace.common.roleName', CONST.POLICY.ROLE.USER),
                `${TestHelper.translateLocal('workspace.common.customField2')}: P-1`,
                `${TestHelper.translateLocal('workspace.people.officeLocation')}: Auckland`,
            ]);
        });
    });

    describe('travel access column', () => {
        it('shows each member travel access in the travel column', async () => {
            // Given one member who can book and one who can't, as the members page builds them
            const members: WorkspaceMemberRowData[] = [
                buildMember({keyForList: 'adam', login: 'adam@example.com', email: 'adam@example.com', name: 'Adam', accountID: 1, canUseTravel: true, canEditTravelAccess: true}),
                buildMember({keyForList: 'brian', login: 'brian@example.com', email: 'brian@example.com', name: 'Brian', accountID: 2, canUseTravel: false, canEditTravelAccess: false}),
            ];

            // When the table renders with the travel column
            const tableRef = React.createRef<TableHandle<WorkspaceMemberRowData, WorkspaceMembersTableColumnKey, string>>();
            renderTable(members, tableRef, true);
            await waitForBatchedUpdatesWithAct();

            // Then the column header shows, and each row reads out whether that member can book travel
            const travelAccessLabel = TestHelper.translateLocal('workspace.moreFeatures.travel.members.travelAccess');
            expect(screen.getAllByLabelText(travelAccessLabel).length).toBeGreaterThan(0);
            expect(screen.getByLabelText(new RegExp(`^Adam,.*${travelAccessLabel}: ${TestHelper.translateLocal('common.yes')}$`))).toBeTruthy();
            expect(screen.getByLabelText(new RegExp(`^Brian,.*${travelAccessLabel}: ${TestHelper.translateLocal('common.no')}$`))).toBeTruthy();
        });

        it('leaves the column out when the workspace has no travel access to show', async () => {
            // Given a member with a travel value, on a workspace where the column is hidden (no beta or travel not set up)
            const members = [
                buildMember({keyForList: 'adam', login: 'adam@example.com', email: 'adam@example.com', name: 'Adam', accountID: 1, canUseTravel: true, canEditTravelAccess: true}),
            ];

            // When the table renders without the travel column
            const tableRef = React.createRef<TableHandle<WorkspaceMemberRowData, WorkspaceMembersTableColumnKey, string>>();
            renderTable(members, tableRef);
            await waitForBatchedUpdatesWithAct();

            // Then neither the header nor the value shows
            expect(screen.queryAllByLabelText(TestHelper.translateLocal('workspace.moreFeatures.travel.members.travelAccess'))).toHaveLength(0);
            expect(screen.queryByLabelText(new RegExp(`${TestHelper.translateLocal('workspace.moreFeatures.travel.members.travelAccess')}: `))).toBeNull();
        });
    });
});
