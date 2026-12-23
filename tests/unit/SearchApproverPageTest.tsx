import {act, render} from '@testing-library/react-native';

import ApproverSelectionList from '@components/ApproverSelectionList';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import useStrictPolicyRules from '@hooks/useStrictPolicyRules';

import {addReportApprover} from '@libs/actions/IOU/ReportWorkflow';
import {getDisplayNameForParticipant} from '@libs/ReportUtils';

import SearchAddApproverPage from '@pages/Search/SearchAddApproverPage';
import SearchReassignApproverPage from '@pages/Search/SearchReassignApproverPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, Rule} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {mergePersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import {buildPersonalDetails} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockTranslate = jest.fn((path: string) => path);
const mockFormatPhoneNumber = jest.fn((value: string) => value);

const SELECTED_REPORT_ID = '737100';
const POLICY_ID = 'search-approver-policy';
const SECOND_REPORT_ID = '737101';
const SECOND_POLICY_ID = 'search-approver-policy-2';
const MANAGER_ACCOUNT_ID = 737002;
let mockSelectedReports = [{reportID: SELECTED_REPORT_ID, policyID: POLICY_ID}];

jest.mock('@hooks/useLocalize', () => () => ({translate: mockTranslate, formatPhoneNumber: mockFormatPhoneNumber}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: MANAGER_ACCOUNT_ID, email: 'manager@test.com'}));
jest.mock('@hooks/useStrictPolicyRules', () => jest.fn(() => ({areStrictPolicyRulesEnabled: false})));

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: () => new Proxy({}, {get: (_, name) => String(name)}),
}));

jest.mock('@components/ApproverSelectionList', () => jest.fn(() => null));

jest.mock('@hooks/usePressLoading', () => () => ({isLoading: false, startWithLoading: (fn: () => void) => fn()}));
jest.mock('@libs/actions/IOU/ReportWorkflow', () => ({addReportApprover: jest.fn()}));

jest.mock('@components/Search/SearchContext', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@components/Search/SearchContext');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        __esModule: true,
        useSearchSelectionActions: () => ({clearSelectedTransactions: jest.fn()}),
        useSearchSelectionContext: () => ({selectedReports: mockSelectedReports}),
    };
});

jest.mock('@libs/ReportUtils', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@libs/ReportUtils');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        __esModule: true,
        getDisplayNameForParticipant: jest.fn(() => 'SPY_NAME'),
        isAllowedToApproveExpenseReport: jest.fn(() => true),
    };
});

const mockGetDisplayNameForParticipant = jest.mocked(getDisplayNameForParticipant);
const mockApproverSelectionList = jest.mocked(ApproverSelectionList);

const APPROVER_ACCOUNT_ID = 737001;
const APPROVER_EMAIL = 'search-approver@test.com';
const RULES = {[`${ONYXKEYS.COLLECTION.RULE}1` as const]: createMock<Rule>({scope: CONST.RULES.SCOPE.POLICY, scopeID: POLICY_ID})};

describe('SearchApproverPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        jest.mocked(useStrictPolicyRules).mockReturnValue({areStrictPolicyRulesEnabled: false});
        mockSelectedReports = [{reportID: SELECTED_REPORT_ID, policyID: POLICY_ID}];
        const policy = createMock<Policy>({
            id: POLICY_ID,
            role: CONST.POLICY.ROLE.ADMIN,
            employeeList: {
                [APPROVER_EMAIL]: {email: APPROVER_EMAIL, role: CONST.POLICY.ROLE.USER},
            },
        });
        const secondPolicy = createMock<Policy>({
            id: SECOND_POLICY_ID,
            role: CONST.POLICY.ROLE.ADMIN,
            employeeList: {
                [APPROVER_EMAIL]: {email: APPROVER_EMAIL, role: CONST.POLICY.ROLE.USER},
            },
        });
        const report = createMock<Report>({reportID: SELECTED_REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, policyID: POLICY_ID, managerID: MANAGER_ACCOUNT_ID});
        const secondReport = createMock<Report>({reportID: SECOND_REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, policyID: SECOND_POLICY_ID, managerID: MANAGER_ACCOUNT_ID});
        await mergePersonalDetailsList({[APPROVER_ACCOUNT_ID]: buildPersonalDetails(APPROVER_EMAIL, APPROVER_ACCOUNT_ID, 'Approver')});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${SECOND_POLICY_ID}`, secondPolicy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${SELECTED_REPORT_ID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${SECOND_REPORT_ID}`, secondReport);
        await waitForBatchedUpdates();
    });

    it('resolves candidate approver names through the translate function from useLocalize', async () => {
        render(
            <OnyxListItemProvider>
                <PersonalDetailsByLoginProvider>
                    <SearchAddApproverPage />
                </PersonalDetailsByLoginProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdates();

        // Each candidate approver's name resolves via getDisplayNameForParticipant, which must receive the translate from useLocalize.
        expect(mockGetDisplayNameForParticipant).toHaveBeenCalledWith(expect.objectContaining({accountID: APPROVER_ACCOUNT_ID, hiddenTranslation: 'common.hidden'}));
    });

    it.each([SearchAddApproverPage, SearchReassignApproverPage])('blocks an open %p picker when any selected workspace switches to DEW', async (Page) => {
        // Given an open picker with an eligible approver selected across two workspaces
        mockSelectedReports = [
            {reportID: SELECTED_REPORT_ID, policyID: POLICY_ID},
            {reportID: SECOND_REPORT_ID, policyID: SECOND_POLICY_ID},
        ];
        render(
            <OnyxListItemProvider>
                <PersonalDetailsByLoginProvider>
                    <Page />
                </PersonalDetailsByLoginProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdates();
        const props = mockApproverSelectionList.mock.calls.at(-1)?.[0];
        const option = props?.allApprovers.at(0);
        if (!props || !option) {
            throw new Error('Expected an eligible approver');
        }
        expect(props.shouldShowNotFoundView).toBe(false);
        act(() => props.onSelectApprover?.([option]));

        // When a workspace changes its workflow while the picker remains open
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${SECOND_POLICY_ID}`, {approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL});
            await waitForBatchedUpdates();
        });

        // Then the picker becomes unavailable and submitting the selected approver cannot write changes
        const updatedProps = mockApproverSelectionList.mock.calls.at(-1)?.[0];
        expect(updatedProps?.shouldShowNotFoundView).toBe(true);
        const footer = updatedProps?.footerContent;
        if (!React.isValidElement<{onSubmit: () => void}>(footer)) {
            throw new Error('Expected a submit button');
        }
        await act(async () => {
            footer.props.onSubmit();
            await waitForBatchedUpdates();
        });
        expect(addReportApprover).not.toHaveBeenCalled();
    });

    it('passes the stored rules and track intent to the approver added on save', async () => {
        // Given stored workspace rules and a user who picked a track intent during onboarding, since both shape the approval chain
        await Onyx.multiSet({...RULES, [ONYXKEYS.NVP_INTRO_SELECTED]: {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL}});
        render(
            <OnyxListItemProvider>
                <PersonalDetailsByLoginProvider>
                    <SearchAddApproverPage />
                </PersonalDetailsByLoginProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdates();
        const props = mockApproverSelectionList.mock.calls.at(-1)?.[0];
        act(() => props?.onSelectApprover?.(props.allApprovers ?? []));
        await waitForBatchedUpdates();

        // When the user saves the selected approver
        const footer = mockApproverSelectionList.mock.calls.at(-1)?.[0].footerContent;
        if (!React.isValidElement<{onSubmit: () => void}>(footer)) {
            throw new Error('Expected a submit button');
        }
        await act(async () => {
            footer.props.onSubmit();
            await waitForBatchedUpdates();
        });

        // Then the stored rules and the track intent still reach the new approver for the selected report
        expect(addReportApprover).toHaveBeenCalledWith(expect.objectContaining({newApproverEmail: APPROVER_EMAIL, rules: RULES, isTrackIntentUser: true}));
    });

    it('renders the bulk reassignment picker with eligible workspace members', async () => {
        render(
            <OnyxListItemProvider>
                <PersonalDetailsByLoginProvider>
                    <SearchReassignApproverPage />
                </PersonalDetailsByLoginProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdates();

        expect(mockApproverSelectionList).toHaveBeenLastCalledWith(
            expect.objectContaining({
                testID: 'SearchReassignApproverPage',
                headerTitle: 'iou.changeApprover.actions.reassignApprover',
                allApprovers: [expect.objectContaining({login: APPROVER_EMAIL, value: APPROVER_ACCOUNT_ID})],
                shouldShowNotFoundView: false,
            }),
            undefined,
        );
    });

    it('allows reassignment to a member who already manages only some selected reports', async () => {
        mockSelectedReports = [
            {reportID: SELECTED_REPORT_ID, policyID: POLICY_ID},
            {reportID: SECOND_REPORT_ID, policyID: SECOND_POLICY_ID},
        ];
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${SELECTED_REPORT_ID}`, {managerID: APPROVER_ACCOUNT_ID});
        await waitForBatchedUpdates();

        render(
            <OnyxListItemProvider>
                <PersonalDetailsByLoginProvider>
                    <SearchReassignApproverPage />
                </PersonalDetailsByLoginProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdates();

        expect(mockApproverSelectionList).toHaveBeenLastCalledWith(
            expect.objectContaining({allApprovers: [expect.objectContaining({login: APPROVER_EMAIL, value: APPROVER_ACCOUNT_ID})]}),
            undefined,
        );
        // Given a selected approver who still needs to take over the second report.
        const props = mockApproverSelectionList.mock.calls.at(-1)?.[0];
        act(() => props?.onSelectApprover?.(props.allApprovers ?? []));
        await waitForBatchedUpdates();
        const footer = () => mockApproverSelectionList.mock.calls.at(-1)?.[0].footerContent;
        expect(footer()).toHaveProperty('props.isDisabled', false);
        // When another admin assigns the remaining report to that person while the picker is open.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${SECOND_REPORT_ID}`, {managerID: APPROVER_ACCOUNT_ID});
            await waitForBatchedUpdates();
        });
        // Then the unavailable selection cannot leave an enabled, ineffective Save action.
        expect(footer()).toHaveProperty('props.isDisabled', true);
        expect(mockApproverSelectionList.mock.calls.at(-1)?.[0].allApprovers).toEqual([]);
    });

    it('excludes a member who is pending deletion in any selected workspace', async () => {
        mockSelectedReports = [
            {reportID: SELECTED_REPORT_ID, policyID: POLICY_ID},
            {reportID: SECOND_REPORT_ID, policyID: SECOND_POLICY_ID},
        ];
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${SECOND_POLICY_ID}`, {
            employeeList: {
                [APPROVER_EMAIL]: {email: APPROVER_EMAIL, role: CONST.POLICY.ROLE.USER, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            },
        });
        await waitForBatchedUpdates();

        render(
            <OnyxListItemProvider>
                <PersonalDetailsByLoginProvider>
                    <SearchReassignApproverPage />
                </PersonalDetailsByLoginProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdates();

        expect(mockApproverSelectionList).toHaveBeenLastCalledWith(expect.objectContaining({allApprovers: []}), undefined);
    });

    it.each([
        {secondRole: CONST.POLICY.ROLE.USER, strictRules: false, isCurrentApprover: true, isAllowed: true},
        {secondRole: CONST.POLICY.ROLE.ADMIN, strictRules: false, isCurrentApprover: true, isAllowed: true},
        {secondRole: CONST.POLICY.ROLE.USER, strictRules: true, isCurrentApprover: true, isAllowed: false},
        {secondRole: CONST.POLICY.ROLE.USER, strictRules: false, isCurrentApprover: false, isAllowed: false},
    ])(
        'checks member reassignment with second role=$secondRole, strict rules=$strictRules, current approver=$isCurrentApprover',
        async ({secondRole, strictRules, isCurrentApprover, isAllowed}) => {
            // Given a member selecting reports across two workspaces
            mockSelectedReports = [
                {reportID: SELECTED_REPORT_ID, policyID: POLICY_ID},
                {reportID: SECOND_REPORT_ID, policyID: SECOND_POLICY_ID},
            ];
            jest.mocked(useStrictPolicyRules).mockReturnValue({areStrictPolicyRulesEnabled: strictRules});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {role: CONST.POLICY.ROLE.USER});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${SECOND_POLICY_ID}`, {role: secondRole});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${SECOND_REPORT_ID}`, {managerID: isCurrentApprover ? MANAGER_ACCOUNT_ID : APPROVER_ACCOUNT_ID});
            await waitForBatchedUpdates();

            // When the member opens Search reassignment directly
            render(
                <OnyxListItemProvider>
                    <PersonalDetailsByLoginProvider>
                        <SearchReassignApproverPage />
                    </PersonalDetailsByLoginProvider>
                </OnyxListItemProvider>,
            );
            await waitForBatchedUpdates();

            // Then both the page and shared picker allow only eligible reassignment
            expect(mockApproverSelectionList).toHaveBeenLastCalledWith(expect.objectContaining({shouldShowNotFoundView: !isAllowed, shouldRequirePolicyAdmin: !isAllowed}), undefined);
        },
    );

    it('still requires admin access to add an approver', async () => {
        // Given a non-admin current approver with strict rules disabled
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {role: CONST.POLICY.ROLE.USER});
        await waitForBatchedUpdates();

        // When they open Add approver instead of Reassign
        render(
            <OnyxListItemProvider>
                <PersonalDetailsByLoginProvider>
                    <SearchAddApproverPage />
                </PersonalDetailsByLoginProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdates();

        // Then the shared picker continues to require admin access
        expect(mockApproverSelectionList).toHaveBeenLastCalledWith(expect.objectContaining({shouldRequirePolicyAdmin: true}), undefined);
    });

    it('shows a loading placeholder when a selected report is missing from Onyx', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELECTED_REPORT_ID}`, null);
        await waitForBatchedUpdates();

        render(
            <OnyxListItemProvider>
                <PersonalDetailsByLoginProvider>
                    <SearchReassignApproverPage />
                </PersonalDetailsByLoginProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdates();

        expect(mockApproverSelectionList).toHaveBeenLastCalledWith(expect.objectContaining({isLoadingReportData: true, shouldShowLoadingPlaceholder: true}), undefined);
    });
});
