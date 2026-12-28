import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as Member from '@libs/actions/Policy/Member';
import * as SpreadsheetUtils from '@libs/importSpreadsheetUtils';
import Navigation from '@libs/Navigation/Navigation';

import ImportedMembersPage from '@pages/workspace/members/ImportedMembersPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ImportedSpreadsheet, Policy} from '@src/types/onyx';

import type ReactNative from 'react-native';

import {PortalProvider} from '@gorhom/portal';
import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {buildPersonalDetails} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const {getApproverColumnRole} = SpreadsheetUtils;
const POLICY_ID = 'imported-members-test-policy';
const ADMIN_EMAIL = 'admin@example.com';
const ADMIN_ACCOUNT_ID = 1;
const PEOPLE_ADMIN_EMAIL = 'people-admin@example.com';
const PEOPLE_ADMIN_ACCOUNT_ID = 2;

// The confirm button on the import page renders `common.import`
const IMPORT_BUTTON_TEXT = 'Import';

jest.mock('@react-navigation/native', () => {
    // jest.requireActual returns `any` for the untyped React Navigation module
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actualNav = jest.requireActual('@react-navigation/native');

    // Spreading the untyped requireActual result is intentional for this navigation mock
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actualNav,
        useNavigation: () => ({
            navigate: jest.fn(),
            goBack: jest.fn(),
            addListener: () => jest.fn(),
            isFocused: () => true,
        }),
        useIsFocused: () => true,
        useFocusEffect: jest.fn(),
        usePreventRemove: jest.fn(),
        useRoute: () => ({key: 'test-route', name: 'Workspace_Members_Imported', params: {policyID: 'imported-members-test-policy'}}),
    };
});

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    getTopmostReportId: jest.fn(() => undefined),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    dismissModal: jest.fn(),
    isTopmostRouteModalScreen: jest.fn(() => false),
}));

// The HTML renderer doesn't run under Jest, so modal copy with links is rendered as its plain text
jest.mock('@components/RenderHTML', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');

    return ({html}: {html: string}) => ReactMock.createElement(Text, null, html.replaceAll(/<[^>]*>/g, ''));
});

// A Submit (non-Control) workspace, so the import gate's "requires Control" check fires.
function buildSubmitPolicy(): Policy {
    return {
        id: POLICY_ID,
        name: 'Test Submit Workspace',
        type: CONST.POLICY.TYPE.SUBMIT,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: ADMIN_EMAIL,
        ownerAccountID: ADMIN_ACCOUNT_ID,
        employeeList: {
            [ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
        },
        outputCurrency: 'USD',
        pendingAction: null,
        errors: {},
    } as Policy;
}

function buildControlPolicyForPeopleAdmin(): Policy {
    return {
        ...buildSubmitPolicy(),
        name: 'Test Control Workspace',
        type: CONST.POLICY.TYPE.CORPORATE,
        role: CONST.POLICY.ROLE.PEOPLE_ADMIN,
        employeeList: {
            [ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
            [PEOPLE_ADMIN_EMAIL]: {email: PEOPLE_ADMIN_EMAIL, role: CONST.POLICY.ROLE.PEOPLE_ADMIN},
        },
    } as Policy;
}

function buildControlPolicy(): Policy {
    return {...buildSubmitPolicy(), name: 'Test Control Workspace', type: CONST.POLICY.TYPE.CORPORATE};
}

// NetSuite imports the employees and sets their approvers, which locks the workspace's approval workflows
function buildControlPolicyWithNetSuiteApprovers(): Policy {
    return {
        ...buildControlPolicy(),
        connections: createMock<Policy>({
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {options: {config: {syncOptions: {syncPeople: true, syncApprovalWorkflow: true, setFinalApprover: false}}}},
            },
        }).connections,
    };
}

function buildSpreadsheet(mappedColumns: string[], data: string[][]): ImportedSpreadsheet {
    const columns: Record<number, string> = {};
    for (const [index, columnName] of mappedColumns.entries()) {
        columns[index] = columnName;
    }
    return {
        data,
        columns,
        containsHeader: true,
        isImportingMultiLevelTags: false,
        isImportingIndependentMultiLevelTags: false,
        isGLAdjacent: false,
    };
}

const mockRoute = {
    key: 'test-route',
    name: 'Workspace_Members_Imported',
    params: {policyID: POLICY_ID},
};

function renderImportedMembersPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <ImportedMembersPage
                        // @ts-expect-error - route type from navigator
                        route={mockRoute}
                    />
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );
}

async function seedOnyx(spreadsheet: ImportedSpreadsheet, policy = buildSubmitPolicy(), login = ADMIN_EMAIL, accountID = ADMIN_ACCOUNT_ID) {
    await act(async () => {
        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[accountID]: buildPersonalDetails(login, accountID, 'admin')});
        await Onyx.merge(ONYXKEYS.SESSION, {email: login, accountID});
        await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: false});
        await Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET, spreadsheet);
        await waitForBatchedUpdatesWithAct();
    });
}

describe('ImportedMembersPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    it.each([
        [CONST.CSV_IMPORT_COLUMNS.APPROVE_TO, 'Forward to'],
        [CONST.CSV_IMPORT_COLUMNS.REPORT_THRESHOLD, 'Approval limit'],
        [CONST.CSV_IMPORT_COLUMNS.APPROVE_TO_ALTERNATE, 'Over limit forward to'],
    ])('shows the display label for duplicate %s mappings', async (value, label) => {
        // Given a valid email mapping and two columns mapped to the same member field
        await seedOnyx(
            buildSpreadsheet(
                [CONST.CSV_IMPORT_COLUMNS.EMAIL, value, value],
                [
                    ['Email', 'user@example.com'],
                    [label, ''],
                    [label, ''],
                ],
            ),
        );
        const importPolicyMembersSpy = jest.spyOn(Member, 'importPolicyMembers');
        renderImportedMembersPage();
        await waitForBatchedUpdatesWithAct();

        // When the user tries to import the duplicate mapping
        fireEvent.press(screen.getByText(IMPORT_BUTTON_TEXT));
        await waitForBatchedUpdatesWithAct();

        // Then the error names the displayed field, not its internal key, and prevents importing
        expect(screen.getByText(new RegExp(`single field.*"${label}"`))).toBeTruthy();
        expect(screen.queryByText(new RegExp(`single field.*"${value}"`))).toBeNull();
        expect(importPolicyMembersSpy).not.toHaveBeenCalled();
    });

    it('routes the Submit upgrade to Control when importing Control-only columns (approvals branch)', async () => {
        // Map email + a Control-only column (submitTo) but no Control-only role, so the gate takes the `approvals` branch
        await seedOnyx(
            buildSpreadsheet(
                [CONST.CSV_IMPORT_COLUMNS.EMAIL, CONST.CSV_IMPORT_COLUMNS.SUBMIT_TO],
                [
                    ['Email', 'user@example.com'],
                    ['Submit to', 'manager@example.com'],
                ],
            ),
        );

        renderImportedMembersPage();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByText(IMPORT_BUTTON_TEXT));
        await waitForBatchedUpdatesWithAct();

        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith(expect.stringContaining(`upgrade/${CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.alias}`));
        expect(Navigation.navigate).toHaveBeenCalledWith(expect.stringContaining(`upgradePlanType=${CONST.POLICY.TYPE.CORPORATE}`));
    });

    it('routes the Submit upgrade to Control when importing a Control-only role (controlPolicyRoles branch)', async () => {
        // Map email + a role column containing an auditor, so the gate takes the `controlPolicyRoles` branch
        await seedOnyx(
            buildSpreadsheet(
                [CONST.CSV_IMPORT_COLUMNS.EMAIL, CONST.CSV_IMPORT_COLUMNS.ROLE],
                [
                    ['Email', 'user@example.com'],
                    ['Role', CONST.POLICY.ROLE.AUDITOR],
                ],
            ),
        );

        renderImportedMembersPage();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByText(IMPORT_BUTTON_TEXT));
        await waitForBatchedUpdatesWithAct();

        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith(expect.stringContaining(`upgrade/${CONST.UPGRADE_FEATURE_INTRO_MAPPING.controlPolicyRoles.alias}`));
        expect(Navigation.navigate).toHaveBeenCalledWith(expect.stringContaining(`upgradePlanType=${CONST.POLICY.TYPE.CORPORATE}`));
    });

    it('imports restricted roles as members and includes a permission warning', async () => {
        await seedOnyx(
            buildSpreadsheet(
                [CONST.CSV_IMPORT_COLUMNS.EMAIL, CONST.CSV_IMPORT_COLUMNS.ROLE],
                [
                    ['Email', 'new-member@example.com'],
                    ['Role', CONST.POLICY.ROLE.ADMIN],
                ],
            ),
            buildControlPolicyForPeopleAdmin(),
            PEOPLE_ADMIN_EMAIL,
            PEOPLE_ADMIN_ACCOUNT_ID,
        );
        const importPolicyMembersSpy = jest.spyOn(Member, 'importPolicyMembers').mockResolvedValue({
            titleKey: 'spreadsheet.importSuccessfulTitle',
            promptKey: 'spreadsheet.importMembersAdded',
            promptKeyParams: {count: 1},
            pendingMessageKey: 'spreadsheet.importMembersRolePermissionWarning',
        });

        renderImportedMembersPage();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByText(IMPORT_BUTTON_TEXT));
        await waitForBatchedUpdatesWithAct();

        expect(importPolicyMembersSpy).toHaveBeenCalledWith(
            expect.objectContaining({id: POLICY_ID}),
            [expect.objectContaining({email: 'new-member@example.com', role: CONST.POLICY.ROLE.USER})],
            true,
            {},
            expect.any(String),
        );
        expect(Navigation.navigate).not.toHaveBeenCalledWith(expect.stringContaining('/imported/confirmation'));
    });

    it('imports the approvers each row lists, adding the approvers who are not members yet', async () => {
        // Given multiple approvers, and a row whose first approver is followed by two new over limit approvers, for the reports
        // over $100 and over $200
        await seedOnyx(
            buildSpreadsheet(
                [
                    CONST.CSV_IMPORT_COLUMNS.EMAIL,
                    getApproverColumnRole(1, 'approver'),
                    getApproverColumnRole(2, 'approver'),
                    getApproverColumnRole(2, 'approvalType'),
                    getApproverColumnRole(2, 'limit'),
                    getApproverColumnRole(3, 'approver'),
                    getApproverColumnRole(3, 'approvalType'),
                    getApproverColumnRole(3, 'limit'),
                ],
                [
                    ['Email', 'member@example.com'],
                    ['Approver 1', ADMIN_EMAIL],
                    ['Approver 2', 'director@example.com'],
                    ['Approver 2 approval type', 'Over limit'],
                    ['Approver 2 over amount', '100'],
                    ['Approver 3', 'cfo@example.com'],
                    ['Approver 3 approval type', 'Over limit'],
                    ['Approver 3 over amount', '200'],
                ],
            ),
            buildControlPolicy(),
        );
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
            await waitForBatchedUpdatesWithAct();
        });
        const setImportedSpreadsheetMemberDataSpy = jest.spyOn(Member, 'setImportedSpreadsheetMemberData');

        renderImportedMembersPage();
        await waitForBatchedUpdatesWithAct();

        // When the spreadsheet is imported
        fireEvent.press(screen.getByText(IMPORT_BUTTON_TEXT));
        await waitForBatchedUpdatesWithAct();

        // Then the member gets the approvers in order, with the limits in cents, and the new approvers join the workspace too
        expect(setImportedSpreadsheetMemberDataSpy).toHaveBeenCalledWith(
            [
                {
                    email: 'member@example.com',
                    role: '',
                    approvers: [{email: ADMIN_EMAIL}, {email: 'director@example.com', overLimitAmount: 10000}, {email: 'cfo@example.com', overLimitAmount: 20000}],
                },
                {email: 'director@example.com', role: ''},
                {email: 'cfo@example.com', role: ''},
            ],
            false,
        );

        // And the admin confirms the role of the new members first
        expect(Navigation.navigate).toHaveBeenCalledWith(expect.stringContaining('/imported/confirmation'));
    });

    it('imports the approvers right away when every row has a role', async () => {
        // Given multiple approvers, and a row with a role whose approvers are already members, so there's no role left to confirm
        const directorEmail = 'director@example.com';
        await seedOnyx(
            buildSpreadsheet(
                [
                    CONST.CSV_IMPORT_COLUMNS.EMAIL,
                    CONST.CSV_IMPORT_COLUMNS.ROLE,
                    getApproverColumnRole(1, 'approver'),
                    getApproverColumnRole(2, 'approver'),
                    getApproverColumnRole(2, 'approvalType'),
                    getApproverColumnRole(2, 'limit'),
                ],
                [
                    ['Email', 'member@example.com'],
                    ['Role', CONST.POLICY.ROLE.USER],
                    ['Approver 1', ADMIN_EMAIL],
                    ['Approver 2', directorEmail],
                    ['Approver 2 approval type', 'Over limit'],
                    ['Approver 2 over amount', '100'],
                ],
            ),
            {
                ...buildControlPolicy(),
                employeeList: {
                    [ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
                    [directorEmail]: {email: directorEmail, role: CONST.POLICY.ROLE.USER},
                },
            },
        );
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
            await waitForBatchedUpdatesWithAct();
        });
        const importPolicyMembersSpy = jest
            .spyOn(Member, 'importPolicyMembers')
            .mockResolvedValueOnce({titleKey: 'spreadsheet.importSuccessfulTitle', promptKey: 'spreadsheet.importSuccessfulTitle'});

        renderImportedMembersPage();
        await waitForBatchedUpdatesWithAct();

        // When the spreadsheet is imported
        fireEvent.press(screen.getByText(IMPORT_BUTTON_TEXT));
        await waitForBatchedUpdatesWithAct();

        // Then the member is imported with their approvers, without a role confirmation step
        expect(importPolicyMembersSpy).toHaveBeenCalledWith(
            expect.objectContaining({id: POLICY_ID}),
            [{email: 'member@example.com', role: CONST.POLICY.ROLE.USER, approvers: [{email: ADMIN_EMAIL}, {email: directorEmail, overLimitAmount: 10000}]}],
            false,
            expect.anything(),
            expect.anything(),
        );
        expect(Navigation.navigate).not.toHaveBeenCalledWith(expect.stringContaining('/imported/confirmation'));
    });

    it('blocks the import of a row that skips an approver', async () => {
        // Given multiple approvers, and a row with a second approver but no first one
        await seedOnyx(
            buildSpreadsheet(
                [CONST.CSV_IMPORT_COLUMNS.EMAIL, getApproverColumnRole(1, 'approver'), getApproverColumnRole(2, 'approver')],
                [
                    ['Email', 'member@example.com'],
                    ['Approver 1', ''],
                    ['Approver 2', 'cfo@example.com'],
                ],
            ),
            buildControlPolicy(),
        );
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
            await waitForBatchedUpdatesWithAct();
        });
        const importPolicyMembersSpy = jest.spyOn(Member, 'importPolicyMembers');
        const setImportedSpreadsheetMemberDataSpy = jest.spyOn(Member, 'setImportedSpreadsheetMemberData');

        renderImportedMembersPage();
        await waitForBatchedUpdatesWithAct();

        // When the spreadsheet is imported
        fireEvent.press(screen.getByText(IMPORT_BUTTON_TEXT));
        await waitForBatchedUpdatesWithAct();

        // Then nothing is imported and the admin is told which row to fix
        expect(screen.getByText('Oops! Row 2 is missing an approver. Please list approvers in order, starting with Approver 1, and try again.')).toBeTruthy();
        expect(importPolicyMembersSpy).not.toHaveBeenCalled();
        expect(setImportedSpreadsheetMemberDataSpy).not.toHaveBeenCalled();
    });

    it('blocks the import of an over amount that is not a valid amount', async () => {
        // Given multiple approvers, and a row whose over limit approver has an over amount that isn't an amount
        await seedOnyx(
            buildSpreadsheet(
                [
                    CONST.CSV_IMPORT_COLUMNS.EMAIL,
                    getApproverColumnRole(1, 'approver'),
                    getApproverColumnRole(2, 'approver'),
                    getApproverColumnRole(2, 'approvalType'),
                    getApproverColumnRole(2, 'limit'),
                ],
                [
                    ['Email', 'member@example.com'],
                    ['Approver 1', ADMIN_EMAIL],
                    ['Approver 2', 'director@example.com'],
                    ['Approver 2 approval type', 'Over limit'],
                    ['Approver 2 over amount', 'a lot'],
                ],
            ),
            buildControlPolicy(),
        );
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
            await waitForBatchedUpdatesWithAct();
        });
        const importPolicyMembersSpy = jest.spyOn(Member, 'importPolicyMembers');
        const setImportedSpreadsheetMemberDataSpy = jest.spyOn(Member, 'setImportedSpreadsheetMemberData');

        renderImportedMembersPage();
        await waitForBatchedUpdatesWithAct();

        // When the spreadsheet is imported
        fireEvent.press(screen.getByText(IMPORT_BUTTON_TEXT));
        await waitForBatchedUpdatesWithAct();

        // Then nothing is imported, since the over amount can't be read as an amount in the workspace currency
        expect(screen.getByText('Over amounts must be valid amounts for the workspace currency.')).toBeTruthy();
        expect(importPolicyMembersSpy).not.toHaveBeenCalled();
        expect(setImportedSpreadsheetMemberDataSpy).not.toHaveBeenCalled();
    });

    it('reuses validated approval limits when importing members without multiple approvers', async () => {
        // Given two members with the same formatted limit, a zero limit and a blank limit
        await seedOnyx(
            buildSpreadsheet(
                [CONST.CSV_IMPORT_COLUMNS.EMAIL, CONST.CSV_IMPORT_COLUMNS.REPORT_THRESHOLD],
                [
                    ['Email', 'first@example.com', 'second@example.com', 'third@example.com', 'fourth@example.com'],
                    ['Approval limit', ' $1,250.50 ', '$1,250.50', '0', ''],
                ],
            ),
            buildControlPolicy(),
        );
        const saveMembers = jest.spyOn(Member, 'importPolicyMembers').mockResolvedValueOnce({
            titleKey: 'spreadsheet.importSuccessfulTitle',
            promptKey: 'spreadsheet.importMembersAdded',
            promptKeyParams: {count: 4},
        });
        renderImportedMembersPage();
        await waitForBatchedUpdatesWithAct();
        const normalizeAmount = jest.spyOn(SpreadsheetUtils, 'normalizeImportedAmount');

        // When the admin imports the file without a role column
        fireEvent.press(screen.getByText(IMPORT_BUTTON_TEXT));
        await waitForBatchedUpdatesWithAct();

        // Then each distinct nonblank amount is normalized once and the import preserves zero and blank limits
        expect(normalizeAmount).toHaveBeenCalledTimes(2);
        normalizeAmount.mockRestore();
        expect(saveMembers).toHaveBeenCalledWith(
            expect.objectContaining({id: POLICY_ID}),
            [
                expect.objectContaining({approvalLimit: '125050'}),
                expect.objectContaining({approvalLimit: '125050'}),
                expect.objectContaining({approvalLimit: '0'}),
                expect.objectContaining({approvalLimit: ''}),
            ],
            false,
            {},
            expect.any(String),
        );
    });

    it('blocks the import of an approval limit that is not a valid amount, naming the approval limit column', async () => {
        // Given a workspace without multiple approvers, and a row whose approval limit isn't an amount
        await seedOnyx(
            buildSpreadsheet(
                [CONST.CSV_IMPORT_COLUMNS.EMAIL, CONST.CSV_IMPORT_COLUMNS.REPORT_THRESHOLD],
                [
                    ['Email', 'member@example.com'],
                    ['Approval limit', 'a lot'],
                ],
            ),
            buildControlPolicy(),
        );
        const importPolicyMembersSpy = jest.spyOn(Member, 'importPolicyMembers');
        const setImportedSpreadsheetMemberDataSpy = jest.spyOn(Member, 'setImportedSpreadsheetMemberData');

        renderImportedMembersPage();
        await waitForBatchedUpdatesWithAct();

        // When the spreadsheet is imported
        fireEvent.press(screen.getByText(IMPORT_BUTTON_TEXT));
        await waitForBatchedUpdatesWithAct();

        // Then nothing is imported, and the error talks about approval limits, since that's the column the admin mapped
        expect(screen.getByText('Approval limits must be valid amounts for the workspace currency.')).toBeTruthy();
        expect(importPolicyMembersSpy).not.toHaveBeenCalled();
        expect(setImportedSpreadsheetMemberDataSpy).not.toHaveBeenCalled();
    });

    it('clears a validation error when the invalid amount column is ignored', async () => {
        // Given an invalid approval limit that has already failed validation
        const data = [
            ['Email', 'member@example.com'],
            ['Custom amount', 'a lot'],
        ];
        await seedOnyx(buildSpreadsheet([CONST.CSV_IMPORT_COLUMNS.EMAIL, CONST.CSV_IMPORT_COLUMNS.REPORT_THRESHOLD], data), buildControlPolicy());
        renderImportedMembersPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText(IMPORT_BUTTON_TEXT));
        await waitForBatchedUpdatesWithAct();
        const message = 'Approval limits must be valid amounts for the workspace currency.';
        expect(screen.getByText(message)).toBeTruthy();

        // When the admin ignores that column without replacing the file
        await act(async () => {
            await Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET, buildSpreadsheet([CONST.CSV_IMPORT_COLUMNS.EMAIL, CONST.CSV_IMPORT_COLUMNS.IGNORE], data));
            await waitForBatchedUpdatesWithAct();
        });

        // Then validation uses the new mapping without requiring a second import click
        expect(screen.queryByText(message)).toBeNull();
    });

    it('lists every approver whose approval type and limit do not match in a modal, without importing anything', async () => {
        // Given multiple approvers, and rows with a second approver who gets every report but has a limit, and one who is an over
        // limit approver without one
        await seedOnyx(
            buildSpreadsheet(
                [
                    CONST.CSV_IMPORT_COLUMNS.EMAIL,
                    getApproverColumnRole(1, 'approver'),
                    getApproverColumnRole(2, 'approver'),
                    getApproverColumnRole(2, 'approvalType'),
                    getApproverColumnRole(2, 'limit'),
                ],
                [
                    ['Email', 'member@example.com', 'other@example.com'],
                    ['Approver 1', ADMIN_EMAIL, ADMIN_EMAIL],
                    ['Approver 2', 'director@example.com', 'cfo@example.com'],
                    ['Approver 2 approval type', 'Always', 'Over limit'],
                    ['Approver 2 over amount', '100', ''],
                ],
            ),
            buildControlPolicy(),
        );
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
            await waitForBatchedUpdatesWithAct();
        });
        const importPolicyMembersSpy = jest.spyOn(Member, 'importPolicyMembers');
        const setImportedSpreadsheetMemberDataSpy = jest.spyOn(Member, 'setImportedSpreadsheetMemberData');

        const parseApprovers = jest.spyOn(SpreadsheetUtils, 'getImportedApprovers');
        renderImportedMembersPage();
        await waitForBatchedUpdatesWithAct();

        // When the first import enables inline validation
        fireEvent.press(screen.getByText(IMPORT_BUTTON_TEXT));
        await waitForBatchedUpdatesWithAct();

        // Then rendering the mismatch dialog does not parse the spreadsheet again
        expect(parseApprovers).toHaveBeenCalledTimes(1);
        parseApprovers.mockRestore();
        expect(screen.getByText('Import failed')).toBeTruthy();
        expect(
            screen.getByText(
                `There's a mismatch between the approval type and over amount for these approvers. "Over limit" approvers need an over amount, and "Always" approvers can't have one. Please fix it and try again. Learn more.`,
            ),
        ).toBeTruthy();
        expect(screen.getByText(`${CONST.DOT_SEPARATOR} director@example.com\n${CONST.DOT_SEPARATOR} cfo@example.com`)).toBeTruthy();
        expect(importPolicyMembersSpy).not.toHaveBeenCalled();
        expect(setImportedSpreadsheetMemberDataSpy).not.toHaveBeenCalled();
    });

    it('leaves the approver columns unmapped while approvals are off', async () => {
        // Given multiple approvers on a workspace with approvals off, and a spreadsheet whose approver column isn't mapped yet
        await seedOnyx(
            buildSpreadsheet(
                [CONST.CSV_IMPORT_COLUMNS.EMAIL],
                [
                    ['Email', 'member@example.com'],
                    ['Approver 1', 'cfo@example.com'],
                ],
            ),
            {...buildControlPolicy(), approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL},
        );
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
            await waitForBatchedUpdatesWithAct();
        });
        const importPolicyMembersSpy = jest.spyOn(Member, 'importPolicyMembers').mockResolvedValue({
            titleKey: 'spreadsheet.importSuccessfulTitle',
            promptKey: 'spreadsheet.importMembersAdded',
            promptKeyParams: {count: 1},
        });

        renderImportedMembersPage();
        await waitForBatchedUpdatesWithAct();

        // When the spreadsheet is imported
        fireEvent.press(screen.getByText(IMPORT_BUTTON_TEXT));
        await waitForBatchedUpdatesWithAct();

        // Then the approver header isn't mapped, because the workflow it would set up couldn't route anything yet, so the
        // member is imported right away without approvers
        expect(importPolicyMembersSpy).toHaveBeenCalledWith(expect.objectContaining({id: POLICY_ID}), [{email: 'member@example.com', role: ''}], false, {}, expect.any(String));
    });

    it('leaves the approver columns unmapped while NetSuite sets the approvers', async () => {
        // Given multiple approvers on a workspace whose approvers NetSuite sets, and a spreadsheet whose approver column isn't mapped yet
        await seedOnyx(
            buildSpreadsheet(
                [CONST.CSV_IMPORT_COLUMNS.EMAIL],
                [
                    ['Email', 'member@example.com'],
                    ['Custom field 1', 'EMP-1'],
                    ['Approver 1', 'cfo@example.com'],
                ],
            ),
            buildControlPolicyWithNetSuiteApprovers(),
        );
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
            await waitForBatchedUpdatesWithAct();
        });
        const importPolicyMembersSpy = jest.spyOn(Member, 'importPolicyMembers').mockResolvedValue({
            titleKey: 'spreadsheet.importSuccessfulTitle',
            promptKey: 'spreadsheet.importMembersAdded',
            promptKeyParams: {count: 1},
        });

        renderImportedMembersPage();
        await waitForBatchedUpdatesWithAct();

        // When the spreadsheet is imported
        fireEvent.press(screen.getByText(IMPORT_BUTTON_TEXT));
        await waitForBatchedUpdatesWithAct();

        // Then the approver header isn't mapped, because NetSuite's next sync would overwrite the approvers, while the
        // custom field is still imported with the member
        expect(importPolicyMembersSpy).toHaveBeenCalledWith(
            expect.objectContaining({id: POLICY_ID}),
            [{email: 'member@example.com', role: '', customField1: 'EMP-1', customField2: undefined, approvers: undefined}],
            false,
            {},
            expect.any(String),
        );
    });

    it('leaves the submit to column unmapped while NetSuite sets the approvers, without the multiple approvers beta', async () => {
        // Given a workspace whose approvers NetSuite sets, and a spreadsheet whose submit to column isn't mapped yet
        await seedOnyx(
            buildSpreadsheet(
                [CONST.CSV_IMPORT_COLUMNS.EMAIL],
                [
                    ['Email', 'member@example.com'],
                    ['Custom field 1', 'EMP-1'],
                    ['Submit to', ADMIN_EMAIL],
                ],
            ),
            buildControlPolicyWithNetSuiteApprovers(),
        );
        const importPolicyMembersSpy = jest.spyOn(Member, 'importPolicyMembers').mockResolvedValue({
            titleKey: 'spreadsheet.importSuccessfulTitle',
            promptKey: 'spreadsheet.importMembersAdded',
            promptKeyParams: {count: 1},
        });

        renderImportedMembersPage();
        await waitForBatchedUpdatesWithAct();

        // When the spreadsheet is imported
        fireEvent.press(screen.getByText(IMPORT_BUTTON_TEXT));
        await waitForBatchedUpdatesWithAct();

        // Then the member is imported with the custom field but without an approver, because NetSuite's next sync would
        // overwrite it
        expect(importPolicyMembersSpy).toHaveBeenCalledWith(
            expect.objectContaining({id: POLICY_ID}),
            [expect.objectContaining({email: 'member@example.com', customField1: 'EMP-1', submitsTo: ''})],
            false,
            {},
            expect.any(String),
        );
    });
});
