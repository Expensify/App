import {act, renderHook} from '@testing-library/react-native';

import useResetIOUType from '@hooks/useResetIOUType';

import {initMoneyRequest} from '@userActions/IOU/MoneyRequest';
import type * as MoneyRequestActions from '@userActions/IOU/MoneyRequest';
import type * as TransactionActions from '@userActions/Transaction';

import CONST from '@src/CONST';
import type {IOURequestType, IOUType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report} from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';

import type * as ReactNavigation from '@react-navigation/native';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const WORKSPACE_POLICY_ID = 'workspacePolicy1';
const WORKSPACE_CHAT_REPORT_ID = '100';

const workspacePolicy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), id: WORKSPACE_POLICY_ID, outputCurrency: 'GBP'};
const mockPersonalPolicy = {id: 'personalPolicy1', type: CONST.POLICY.TYPE.PERSONAL, autoReporting: true, outputCurrency: 'USD'};

const workspaceChatParticipant: Participant = {
    accountID: 0,
    reportID: WORKSPACE_CHAT_REPORT_ID,
    isPolicyExpenseChat: true,
    selected: true,
    policyID: WORKSPACE_POLICY_ID,
    isSelfDM: false,
};
const selfDMParticipant: Participant = {accountID: 0, reportID: '200', isPolicyExpenseChat: false, selected: true, isSelfDM: true};

let mockDefaultParticipants: Participant[] = [];
let mockDefaultPolicy: Policy | undefined;

// From global create a track expense always defaults to the self DM, whatever the default workspace is.
let mockTrackDefaultParticipants: Participant[] | undefined;
// A mock factory can only read variables named `mock*`, so the constant is held in one.
const mockTrackIOUType = CONST.IOU.TYPE.TRACK;

jest.mock('@hooks/useDefaultParticipants', () => ({
    __esModule: true,
    default: ({iouType}: {iouType?: IOUType}) => ({
        participants: iouType === mockTrackIOUType && mockTrackDefaultParticipants ? mockTrackDefaultParticipants : mockDefaultParticipants,
        defaultPolicy: mockDefaultPolicy,
        isLoading: false,
    }),
}));

jest.mock('@hooks/usePersonalPolicy', () => ({
    __esModule: true,
    default: () => mockPersonalPolicy,
}));

jest.mock('@hooks/useOdometerDraftHydrator', () => ({
    __esModule: true,
    default: () => jest.fn(),
}));

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'),
    useFocusEffect: jest.fn(),
}));

jest.mock('@userActions/IOU/MoneyRequest', () => ({
    ...jest.requireActual<typeof MoneyRequestActions>('@userActions/IOU/MoneyRequest'),
    initMoneyRequest: jest.fn(),
}));

jest.mock('@userActions/Transaction', () => ({
    ...jest.requireActual<typeof TransactionActions>('@userActions/Transaction'),
    setTransactionReport: jest.fn(),
}));

const mockedInitMoneyRequest = jest.mocked(initMoneyRequest);

async function selectManualTabFromGlobalCreate() {
    const {result} = renderHook(() =>
        useResetIOUType({
            reportID: '1',
            report: undefined,
            transaction: undefined,
            transactionRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            iouType: CONST.IOU.TYPE.CREATE,
            policy: undefined,
        }),
    );
    await act(waitForBatchedUpdates);
    act(() => result.current(CONST.IOU.REQUEST_TYPE.MANUAL));
}

const selfDMReport: Report = {reportID: '200', type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM};

type SwitchTabParams = {
    report: Report | undefined;
    initialIOUType: IOUType;
    currentIOUType: IOUType;
    selectedTab?: IOURequestType;
    isTabOfferedForIOUType?: (requestType: IOURequestType, iouType: IOUType) => boolean;
};

/** Renders the hook for a flow started with `initialIOUType`, then moves the form to `currentIOUType` as a Report or To pick does, and switches tab. */
async function switchTabAfterIOUTypeChange({report, initialIOUType, currentIOUType, selectedTab = CONST.IOU.REQUEST_TYPE.SCAN, isTabOfferedForIOUType}: SwitchTabParams) {
    const onIOUTypeReset = jest.fn();
    const {result, rerender} = renderHook(
        ({iouType}: {iouType: IOUType}) =>
            useResetIOUType({
                reportID: report?.reportID ?? '1',
                report,
                transaction: undefined,
                transactionRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                iouType,
                policy: undefined,
                onIOUTypeReset,
                isTabOfferedForIOUType,
            }),
        {initialProps: {iouType: initialIOUType}},
    );
    await act(waitForBatchedUpdates);
    rerender({iouType: currentIOUType});
    act(() => result.current(selectedTab));
    return onIOUTypeReset;
}

describe('useResetIOUType', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockedInitMoneyRequest.mockClear();
        mockTrackDefaultParticipants = undefined;
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('passes the default workspace policy to initMoneyRequest when the expense starts from global create', async () => {
        // Given an expense started from global create (no report) whose default participant is a GBP workspace chat
        mockDefaultParticipants = [workspaceChatParticipant];
        mockDefaultPolicy = workspacePolicy;

        // When the member selects the Manual tab
        await selectManualTabFromGlobalCreate();

        // Then the draft is built with the workspace policy, so its currency is the workspace currency (GBP) and not the Payment currency (USD)
        expect(mockedInitMoneyRequest).toHaveBeenCalledTimes(1);
        expect(mockedInitMoneyRequest.mock.calls.at(0)?.at(0)?.policy?.outputCurrency).toBe('GBP');
    });

    it('passes no policy to initMoneyRequest when the default participant is the self DM', async () => {
        // Given an expense started from global create whose default participant is the self DM
        mockDefaultParticipants = [selfDMParticipant];
        mockDefaultPolicy = undefined;

        // When the member selects the Manual tab
        await selectManualTabFromGlobalCreate();

        // Then no workspace policy is passed, so the draft keeps the Payment currency from the personal policy
        expect(mockedInitMoneyRequest).toHaveBeenCalledTimes(1);
        expect(mockedInitMoneyRequest.mock.calls.at(0)?.at(0)?.policy).toBeUndefined();
    });

    it('sets the IOU type back to the one the flow started with when a tab switch rebuilds the draft', async () => {
        // Given a track expense started in the self DM, which became a regular expense when a workspace report was picked
        // in the Report row
        mockDefaultParticipants = [selfDMParticipant];
        mockDefaultPolicy = undefined;

        // When the member switches tab, which rebuilds the draft for the self DM and drops the picked report
        const onIOUTypeReset = await switchTabAfterIOUTypeChange({report: selfDMReport, initialIOUType: CONST.IOU.TYPE.TRACK, currentIOUType: CONST.IOU.TYPE.CREATE});

        // Then the form is a track expense again, because a regular expense on the self DM hides the category and
        // reimbursable fields
        expect(onIOUTypeReset).toHaveBeenCalledTimes(1);
        expect(onIOUTypeReset).toHaveBeenCalledWith(CONST.IOU.TYPE.TRACK);
    });

    it('takes the starting IOU type again when the page is reused for another report', async () => {
        // Given a track expense started in the self DM, whose page stays mounted while another flow opens it for a
        // workspace chat as a regular expense
        mockDefaultParticipants = [];
        mockDefaultPolicy = undefined;
        const onIOUTypeReset = jest.fn();
        const workspaceChatReport: Report = {reportID: WORKSPACE_CHAT_REPORT_ID, type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT};
        const selfDMFlow: {report: Report; iouType: IOUType} = {report: selfDMReport, iouType: CONST.IOU.TYPE.TRACK};
        const {result, rerender} = renderHook(
            ({report, iouType}: {report: Report; iouType: IOUType}) =>
                useResetIOUType({
                    reportID: report.reportID,
                    report,
                    transaction: undefined,
                    transactionRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                    iouType,
                    policy: undefined,
                    onIOUTypeReset,
                }),
            {initialProps: selfDMFlow},
        );
        await act(waitForBatchedUpdates);
        rerender({report: workspaceChatReport, iouType: CONST.IOU.TYPE.SUBMIT});

        // When the member switches tab in the new flow
        act(() => result.current(CONST.IOU.REQUEST_TYPE.SCAN));

        // Then the IOU type is not set back to the track expense of the flow before, because the new flow started as
        // a regular expense and nothing changed it since
        expect(onIOUTypeReset).not.toHaveBeenCalled();
    });

    it('leaves the IOU type alone on a tab switch when nothing changed it', async () => {
        // Given a track expense started in the self DM whose destination was never changed
        mockDefaultParticipants = [selfDMParticipant];
        mockDefaultPolicy = undefined;

        // When the member switches tab
        const onIOUTypeReset = await switchTabAfterIOUTypeChange({report: selfDMReport, initialIOUType: CONST.IOU.TYPE.TRACK, currentIOUType: CONST.IOU.TYPE.TRACK});

        // Then the IOU type is not touched, since it already matches the rebuilt draft
        expect(onIOUTypeReset).not.toHaveBeenCalled();
    });

    it('leaves the IOU type to the confirmation when global create defaults to the self DM', async () => {
        // Given an expense from global create that the confirmation turned into a track expense, as its default
        // participant is the self DM
        mockDefaultParticipants = [selfDMParticipant];
        mockDefaultPolicy = undefined;

        // When the member switches tab
        const onIOUTypeReset = await switchTabAfterIOUTypeChange({report: undefined, initialIOUType: CONST.IOU.TYPE.CREATE, currentIOUType: CONST.IOU.TYPE.TRACK});

        // Then the IOU type is not set back, because the rebuilt draft still defaults to the self DM and the
        // confirmation keeps it a track expense
        expect(onIOUTypeReset).not.toHaveBeenCalled();
    });

    it('rebuilds the draft for the default workspace when Report > None turned a global create expense into a track expense', async () => {
        // Given an expense from global create that defaults to a workspace chat, which Report > None in the Manual tab
        // moved to the self DM and turned into a track expense
        mockDefaultParticipants = [workspaceChatParticipant];
        mockTrackDefaultParticipants = [selfDMParticipant];
        mockDefaultPolicy = workspacePolicy;

        // When the member switches to another tab, e.g. Per diem
        const onIOUTypeReset = await switchTabAfterIOUTypeChange({report: undefined, initialIOUType: CONST.IOU.TYPE.CREATE, currentIOUType: CONST.IOU.TYPE.TRACK});

        // Then the new draft goes to the workspace chat as a regular expense again, because the None picked for the
        // previous draft must not send every other tab to the self DM, which the per diem recipient list does not offer
        expect(mockedInitMoneyRequest.mock.calls.at(0)?.at(0)?.defaultParticipants).toEqual([workspaceChatParticipant]);
        expect(onIOUTypeReset).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE);
    });

    describe('when a tab is only offered for the IOU type a pick set', () => {
        const workspaceChatReport: Report = {reportID: WORKSPACE_CHAT_REPORT_ID, type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT};
        // The workspace the flow started in has no per diem, so its tab shows for a track expense only
        const isTabOfferedForIOUType = (requestType: IOURequestType, iouType: IOUType) => requestType !== CONST.IOU.REQUEST_TYPE.PER_DIEM || iouType === CONST.IOU.TYPE.TRACK;

        beforeEach(() => {
            mockDefaultParticipants = [workspaceChatParticipant];
            mockDefaultPolicy = workspacePolicy;
        });

        it('keeps the IOU type when that tab is opened', async () => {
            // Given an expense started in a workspace chat without per diem, which Report > None turned into a track
            // expense, so the per diem tab appeared
            // When the member opens the per diem tab
            const onIOUTypeReset = await switchTabAfterIOUTypeChange({
                report: workspaceChatReport,
                initialIOUType: CONST.IOU.TYPE.SUBMIT,
                currentIOUType: CONST.IOU.TYPE.TRACK,
                selectedTab: CONST.IOU.REQUEST_TYPE.PER_DIEM,
                isTabOfferedForIOUType,
            });

            // Then the form stays a track expense, because the type the flow started with has no per diem tab and
            // setting it back would remove the tab the member just opened
            expect(onIOUTypeReset).not.toHaveBeenCalled();
        });

        it('sets the IOU type back when a tab offered for the starting type is opened', async () => {
            // Given the same expense, turned into a track expense by Report > None
            // When the member opens the scan tab, which every IOU type offers
            const onIOUTypeReset = await switchTabAfterIOUTypeChange({
                report: workspaceChatReport,
                initialIOUType: CONST.IOU.TYPE.SUBMIT,
                currentIOUType: CONST.IOU.TYPE.TRACK,
                selectedTab: CONST.IOU.REQUEST_TYPE.SCAN,
                isTabOfferedForIOUType,
            });

            // Then the form goes back to the type it started with, as the rebuilt draft is on the workspace chat again
            expect(onIOUTypeReset).toHaveBeenCalledWith(CONST.IOU.TYPE.SUBMIT);
        });
    });
});
