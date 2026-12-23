import {act, fireEvent, render, screen} from '@testing-library/react-native';

import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';
import SelectionList from '@components/SelectionList';

import isReportTopmostSplitNavigator from '@libs/Navigation/helpers/isReportTopmostSplitNavigator';
import Navigation from '@libs/Navigation/Navigation';
import {toIndexMap} from '@libs/RuleUtils';

import RejectExpenseReportPage from '@pages/RejectExpenseReportPage';

import {rejectExpenseReport} from '@userActions/IOU/RejectMoneyRequest';
import {navigateToConciergeChat} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {IntroSelected, Policy, Report, ReportActions, Rule} from '@src/types/onyx';

import type {ReactNode} from 'react';
import type {OnyxCollection} from 'react-native-onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {setPersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const REPORT_ID = '3646885945156113';
const OWNER_ACCOUNT_ID = 155;
const CURRENT_USER_ACCOUNT_ID = 156;
const VENDOR_ACCOUNT_ID = 157;
const CONCIERGE_REPORT_ID = '999';
const INTRO_SELECTED: IntroSelected = {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL};
const RULES: OnyxCollection<Rule> = {
    [`${ONYXKEYS.COLLECTION.RULE}1`]: {
        scope: CONST.RULES.SCOPE.POLICY,
        scopeID: 'A',
        triggers: toIndexMap([CONST.RULES.TRIGGERS.REPORT_SUBMIT]),
        filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, right: 1000},
        actions: toIndexMap([{name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'approver@expensifail.com'}]),
    },
};

const mockCallOrder: string[] = [];

jest.mock('@libs/Navigation/helpers/isReportTopmostSplitNavigator', () => jest.fn(() => true));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        dismissModal: jest.fn(({afterTransition}: {afterTransition?: () => void} = {}) => {
            mockCallOrder.push('dismissModal');
            afterTransition?.();
        }),
        getTopmostReportId: jest.fn(() => '3646885945156113'),
        popToSidebar: jest.fn(() => mockCallOrder.push('popToSidebar')),
        goBack: jest.fn(() => mockCallOrder.push('goBack')),
    },
}));

jest.mock('@libs/Navigation/TransitionTracker', () => ({
    __esModule: true,
    default: {runAfterTransitions: jest.fn(({callback}: {callback: () => void}) => callback())},
}));

jest.mock('@userActions/IOU/RejectMoneyRequest', () => ({
    rejectExpenseReport: jest.fn(() => mockCallOrder.push('rejectExpenseReport')),
}));

jest.mock('@userActions/Report', () => ({
    navigateToConciergeChat: jest.fn(() => mockCallOrder.push('navigateToConciergeChat')),
}));

jest.mock('@components/Form/FormProvider', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access -- A mock factory can't use out-of-scope imports
    const MockPressable = require('react-native').Pressable;
    return ({children, onSubmit}: {children: ReactNode; onSubmit: (values: Record<string, string>) => void}) => (
        <MockPressable
            testID="submit"
            onPress={() => onSubmit({comment: 'test reject'})}
        >
            {children}
        </MockPressable>
    );
});
jest.mock('@components/Form/InputWrapper', () => () => null);
jest.mock('@components/HeaderWithBackButton', () => () => null);
jest.mock('@components/SelectionList', () => jest.fn(() => null));
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: () => ({isDelegateAccessRestricted: false}),
    useDelegateNoAccessActions: () => ({showDelegateNoAccessModal: jest.fn()}),
}));
jest.mock('@hooks/useAutoFocusInput', () => () => ({inputCallbackRef: jest.fn()}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 156, displayName: 'Approver', avatar: ''}));
jest.mock('@hooks/useDelegateAccountID', () => () => undefined);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, formatPhoneNumber: (phone: string) => phone}));

// The submit handler reads Onyx before it rejects, so let that read finish before checking what it did
async function submitRejection() {
    fireEvent.press(screen.getByTestId('submit'));
    await waitForBatchedUpdatesWithAct();
}

function renderPage() {
    render(<RejectExpenseReportPage {...createMock<React.ComponentProps<typeof RejectExpenseReportPage>>({route: {params: {reportID: REPORT_ID}}})} />, {
        wrapper: PersonalDetailsByLoginProvider,
    });
}

describe('RejectExpenseReportPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
        mockCallOrder.length = 0;
    });

    it('leaves a bill and opens Concierge before it rejects the bill back to the vendor', async () => {
        // Given a submitted bill with no previous approver, so the reject goes back to the vendor
        const bill = {
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.BILL,
            ownerAccountID: OWNER_ACCOUNT_ID,
            billSenderAccountID: VENDOR_ACCOUNT_ID,
            managerID: CURRENT_USER_ACCOUNT_ID,
            policyID: 'A',
            stateNum: 1,
            statusNum: 1,
        } as Report;
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, bill);
        await waitForBatchedUpdates();
        renderPage();
        await waitForBatchedUpdates();

        // When the approver submits the rejection
        await submitRejection();

        // Then the app leaves the bill and opens Concierge, and only then rejects it, because the bill screen can't follow the removal
        expect(Navigation.dismissModal).toHaveBeenCalled();
        expect(mockCallOrder).toEqual(['dismissModal', 'popToSidebar', 'navigateToConciergeChat', 'rejectExpenseReport']);
        expect(rejectExpenseReport).toHaveBeenCalledWith(
            expect.objectContaining({reportID: REPORT_ID}),
            VENDOR_ACCOUNT_ID,
            'test reject',
            CURRENT_USER_ACCOUNT_ID,
            'Approver',
            '',
            false,
            undefined,
            {},
        );
        expect(navigateToConciergeChat).toHaveBeenCalledWith(expect.objectContaining({currentUserAccountID: CURRENT_USER_ACCOUNT_ID}));
    });

    it('keeps going back to the report for an expense report', async () => {
        // Given a submitted expense report
        const expenseReport = {
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: OWNER_ACCOUNT_ID,
            managerID: CURRENT_USER_ACCOUNT_ID,
            policyID: 'A',
            stateNum: 1,
            statusNum: 1,
        } as Report;
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, expenseReport);
        await waitForBatchedUpdates();
        renderPage();
        await waitForBatchedUpdates();

        // When the approver submits the rejection
        await submitRejection();

        // Then the report is rejected and the modal closes, without opening Concierge
        expect(mockCallOrder).toEqual(['rejectExpenseReport', 'goBack']);
        expect(navigateToConciergeChat).not.toHaveBeenCalled();
    });

    it('rejects an expense report with the stored rules and track intent', async () => {
        // Given a submitted expense report, a workspace rule and a track onboarding choice, because rejectExpenseReport
        // builds the report's optimistic next step from both the rules and the track intent
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const]: createMock<Report>({
                reportID: REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: OWNER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                policyID: 'A',
                stateNum: 1,
                statusNum: 1,
            }),
            [ONYXKEYS.NVP_INTRO_SELECTED]: INTRO_SELECTED,
            ...RULES,
        });
        await waitForBatchedUpdates();
        renderPage();
        await waitForBatchedUpdates();

        // When the approver submits the rejection
        await submitRejection();

        // Then the page goes back only after rejectExpenseReport ran
        expect(mockCallOrder).toEqual(['rejectExpenseReport', 'goBack']);
        // And the stored track intent is its isTrackIntentUser argument
        expect(jest.mocked(rejectExpenseReport).mock.lastCall?.[6]).toBe(true);
        // And the stored rules are its rules argument
        expect(jest.mocked(rejectExpenseReport).mock.lastCall?.[8]).toEqual(RULES);
    });

    it('opens the stored Concierge chat with the stored tour status when it rejects a bill back to the vendor', async () => {
        // Given a submitted bill and a stored Concierge chat, onboarding choice and viewed tour, because Concierge
        // opens with them after the app leaves the bill
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const]: createMock<Report>({
                reportID: REPORT_ID,
                type: CONST.REPORT.TYPE.BILL,
                ownerAccountID: OWNER_ACCOUNT_ID,
                billSenderAccountID: VENDOR_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                policyID: 'A',
                stateNum: 1,
                statusNum: 1,
            }),
            [ONYXKEYS.CONCIERGE_REPORT_ID]: CONCIERGE_REPORT_ID,
            [ONYXKEYS.NVP_INTRO_SELECTED]: INTRO_SELECTED,
            [ONYXKEYS.NVP_ONBOARDING]: {selfTourViewed: true, hasCompletedGuidedSetupFlow: false},
        });
        await waitForBatchedUpdates();
        renderPage();
        await waitForBatchedUpdates();

        // When the approver submits the rejection
        await submitRejection();

        // Then Concierge opens with the stored chat, onboarding choice and tour status
        expect(navigateToConciergeChat).toHaveBeenCalledWith(
            expect.objectContaining({conciergeReportID: CONCIERGE_REPORT_ID, introSelected: INTRO_SELECTED, isSelfTourViewed: true, hasCompletedGuidedSetupFlow: false}),
        );
    });

    it('returns to Search before rejecting a bill opened from Search', async () => {
        // Given Search is active and the same bill is still in the inactive Inbox stack
        const bill = {
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.BILL,
            ownerAccountID: OWNER_ACCOUNT_ID,
            billSenderAccountID: VENDOR_ACCOUNT_ID,
            managerID: CURRENT_USER_ACCOUNT_ID,
            policyID: 'A',
            stateNum: 1,
            statusNum: 1,
        } as Report;
        jest.mocked(isReportTopmostSplitNavigator).mockReturnValueOnce(false);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, bill);
        await waitForBatchedUpdates();
        renderPage();
        await waitForBatchedUpdates();

        // When the approver submits the rejection to the vendor
        await submitRejection();

        // Then the app returns to Search before deleting the bill, without opening Concierge
        expect(mockCallOrder).toEqual(['dismissModal', 'rejectExpenseReport']);
        expect(Navigation.popToSidebar).not.toHaveBeenCalled();
        expect(navigateToConciergeChat).not.toHaveBeenCalled();
    });

    it.each([
        {stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED, showsPicker: true},
        {stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.CLOSED, showsPicker: true},
        {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.CLOSED, showsPicker: false},
    ])('sends the vendor ID for vendor rejection from state $stateNum and status $statusNum', async ({stateNum, statusNum, showsPicker}) => {
        // Given a bill forwarded by a policy member who is not the bill owner
        const vendorAccountID = VENDOR_ACCOUNT_ID;
        const previousApproverAccountID = 158;
        const vendorLogin = 'vendor@example.com';
        const previousApproverLogin = 'approver@example.com';
        const policyID = 'A';
        const forwardedActionID = '1';
        await Onyx.set(
            `${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`,
            createMock<Report>({
                reportID: REPORT_ID,
                type: CONST.REPORT.TYPE.BILL,
                ownerAccountID: OWNER_ACCOUNT_ID,
                billSenderAccountID: vendorAccountID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                policyID,
                stateNum,
                statusNum,
            }),
        );
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, createMock<Policy>({employeeList: {[previousApproverLogin]: {email: previousApproverLogin}}}));
        await setPersonalDetailsList({
            [vendorAccountID]: {accountID: vendorAccountID, login: vendorLogin, displayName: 'Vendor'},
            [previousApproverAccountID]: {accountID: previousApproverAccountID, login: previousApproverLogin, displayName: 'First approver'},
        });
        await Onyx.set(
            `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
            createMock<ReportActions>({
                [forwardedActionID]: {
                    reportActionID: forwardedActionID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED,
                    actorAccountID: previousApproverAccountID,
                    created: '2026-12-09 00:00:00.000',
                },
            }),
        );
        await waitForBatchedUpdates();
        renderPage();
        await waitForBatchedUpdates();

        // When the current approver rejects to the vendor, they choose it if the bill still allows a previous approver
        const picker = jest.mocked(SelectionList).mock.lastCall?.[0];
        const vendor = picker?.data.find((item) => item.alternateText === vendorLogin);
        expect(!!picker).toBe(showsPicker);
        if (vendor) {
            act(() => picker?.onSelectRow?.(vendor));
        }
        await submitRejection();

        // Then any picker lists the previous approver and the vendor, and Auth gets the vendor ID
        if (showsPicker) {
            expect(picker?.data).toEqual([
                expect.objectContaining({accountID: previousApproverAccountID, alternateText: previousApproverLogin}),
                expect.objectContaining({accountID: vendorAccountID, alternateText: vendorLogin, text: 'Vendor (iou.rejectReport.submitter)'}),
            ]);
        }
        expect(jest.mocked(rejectExpenseReport).mock.lastCall?.[1]).toBe(VENDOR_ACCOUNT_ID);
    });

    it.each([
        {autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY, showsVendor: true},
        {autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT, showsVendor: false},
    ])('offers the bill receiver as the last approver with $autoReportingFrequency submit', async ({autoReportingFrequency, showsVendor}) => {
        // Given a bill that its receiver submitted and approved before it reached the current approver
        const ownerLogin = 'owner@example.com';
        const vendorLogin = 'vendor@example.com';
        const policyID = 'A';
        await Onyx.set(
            `${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`,
            createMock<Report>({
                reportID: REPORT_ID,
                type: CONST.REPORT.TYPE.BILL,
                ownerAccountID: OWNER_ACCOUNT_ID,
                billSenderAccountID: VENDOR_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            }),
        );
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, createMock<Policy>({autoReporting: true, autoReportingFrequency, employeeList: {[ownerLogin]: {email: ownerLogin}}}));
        await setPersonalDetailsList({
            [OWNER_ACCOUNT_ID]: {accountID: OWNER_ACCOUNT_ID, login: ownerLogin, displayName: 'Owner'},
            [VENDOR_ACCOUNT_ID]: {accountID: VENDOR_ACCOUNT_ID, login: vendorLogin, displayName: 'Vendor'},
        });
        await Onyx.set(
            `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
            createMock<ReportActions>({
                submitted: {reportActionID: 'submitted', actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED, actorAccountID: OWNER_ACCOUNT_ID, created: '2026-12-09 00:00:00.000'},
                forwarded: {reportActionID: 'forwarded', actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED, actorAccountID: OWNER_ACCOUNT_ID, created: '2026-12-09 00:01:00.000'},
            }),
        );
        await waitForBatchedUpdates();
        renderPage();
        await waitForBatchedUpdates();

        // When the current approver rejects the bill
        await submitRejection();

        // Then the bill receiver is the last approver. Instant submit hides the invoice sender like Classic, so the bill goes to the bill receiver without a picker.
        const picker = jest.mocked(SelectionList).mock.lastCall?.[0];
        if (showsVendor) {
            expect(picker?.data).toEqual([
                expect.objectContaining({accountID: OWNER_ACCOUNT_ID, alternateText: ownerLogin}),
                expect.objectContaining({accountID: VENDOR_ACCOUNT_ID, alternateText: vendorLogin}),
            ]);
            expect(rejectExpenseReport).not.toHaveBeenCalled();
            return;
        }
        expect(picker).toBeUndefined();
        expect(jest.mocked(rejectExpenseReport).mock.lastCall?.[1]).toBe(OWNER_ACCOUNT_ID);
    });
});
