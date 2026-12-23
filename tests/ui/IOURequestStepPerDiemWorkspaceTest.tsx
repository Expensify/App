import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import SelectionList from '@components/SelectionList';

import useRequestStepWorkspaceList from '@hooks/useRequestStepWorkspaceList';

import {fetchPerDiemRates} from '@libs/actions/Policy/PerDiem';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MoneyRequestNavigatorParamList} from '@libs/Navigation/types';

import {IOURequestStepPerDiemWorkspaceContent as IOURequestStepPerDiemWorkspace} from '@pages/iou/request/step/IOURequestStepPerDiemWorkspace';

import {setCustomUnitID, setMoneyRequestParticipantsFromReport} from '@userActions/IOU/MoneyRequest';
import {resetPerDiemCustomUnit} from '@userActions/IOU/PerDiem';
import {setTransactionReport} from '@userActions/Transaction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Policy, Report, Transaction} from '@src/types/onyx';

import type {NavigationProp, ParamListBase} from '@react-navigation/native';
import type {OnyxEntry} from 'react-native-onyx';

import {NavigationContext} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {createRandomReport} from '../utils/collections/reports';
import createMock from '../utils/createMock';
import {signInWithTestUser, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// The list and its hook have their own tests. The hook stub only hands the page's select handler back to the test.
jest.mock('@components/SelectionList', () => jest.fn(() => null));
jest.mock('@hooks/useRequestStepWorkspaceList', () => jest.fn());
jest.mock('@hooks/useOpenRecipientPicker', () => jest.fn());

// The workspace chats are looked up from a report cache filled outside of render, so the test hands them over directly
const mockPolicyExpenseChats: Record<string, Report> = {};
jest.mock('@libs/ReportUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/ReportUtils'),
    getPolicyExpenseChat: jest.fn((_ownerAccountID: number | undefined, policyID: string | undefined) => (policyID ? mockPolicyExpenseChats[policyID] : undefined)),
}));

// The test plays the server's part by setting the loading flag and the workspace's per diem unit itself
jest.mock('@libs/actions/Policy/PerDiem', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Policy/PerDiem'),
    fetchPerDiemRates: jest.fn(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    // The offline view reads the active route for its telemetry span
    getActiveRoute: jest.fn(() => ''),
}));

jest.mock('@userActions/IOU/MoneyRequest', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/IOU/MoneyRequest'),
    setCustomUnitID: jest.fn(),
    setMoneyRequestCategory: jest.fn(),
    setMoneyRequestParticipants: jest.fn(),
    setMoneyRequestParticipantsFromReport: jest.fn(),
}));

jest.mock('@userActions/IOU/PerDiem', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/IOU/PerDiem'),
    resetPerDiemCustomUnit: jest.fn(),
}));

jest.mock('@userActions/Transaction', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/Transaction'),
    setTransactionReport: jest.fn(),
}));

const ACCOUNT_ID = 1;
const ACCOUNT_LOGIN = 'test@user.com';
const TRANSACTION_ID = CONST.IOU.OPTIMISTIC_TRANSACTION_ID;
const POLICY_A_ID = 'policy-a';
const POLICY_B_ID = 'policy-b';
const UNIT_A_ID = 'per-diem-unit-a';
const UNIT_B_ID = 'per-diem-unit-b';
const SELF_DM_REPORT_ID = 'self-dm';

function createPerDiemPolicy(id: string, customUnitID: string, hasRates = true): Policy {
    return {
        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE, id),
        id,
        role: CONST.POLICY.ROLE.USER,
        customUnits: {
            [customUnitID]: {
                customUnitID,
                name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                enabled: true,
                rates: hasRates ? {destination: {customUnitRateID: 'destination', name: 'Paris', rate: 100, currency: CONST.CURRENCY.USD}} : {},
            },
        },
    };
}

function createPolicyExpenseChat(reportID: string, policyID: string): Report {
    return {
        ...createRandomReport(Number(reportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
        reportID,
        policyID,
        type: CONST.REPORT.TYPE.CHAT,
        parentReportID: undefined,
        parentReportActionID: undefined,
        ownerAccountID: ACCOUNT_ID,
        isOwnPolicyExpenseChat: true,
    };
}

/** A draft already filled in for workspace A, with a destination and a subrate from A's rates */
function createDraftFilledForWorkspaceA(): Transaction {
    return {
        transactionID: TRANSACTION_ID,
        reportID: '1',
        amount: 0,
        currency: CONST.CURRENCY.USD,
        created: '',
        merchant: '',
        iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
        participants: [{policyID: POLICY_A_ID, isPolicyExpenseChat: true, selected: true, reportID: '1'}],
        comment: {
            customUnit: {
                customUnitID: UNIT_A_ID,
                customUnitRateID: 'rate-a',
                name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                subRates: [{id: 'subrate-a', name: 'Breakfast', quantity: 1, rate: 10}],
            },
        },
    };
}

/** Workspace A before its per diem rates are loaded, so it has no per diem unit yet */
function createPolicyWithoutRates(id: string): Policy {
    return {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE, id), id, customUnits: {}};
}

/** A draft from global create without auto reporting, filled in for workspace A while it sits on the self DM */
function createSelfDMDraftFilledForWorkspaceA(): Transaction {
    return {
        ...createDraftFilledForWorkspaceA(),
        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
        isFromGlobalCreate: true,
        participants: [{accountID: ACCOUNT_ID, reportID: SELF_DM_REPORT_ID, selected: true}],
    };
}

/** A new draft that no workspace was picked for yet */
function createEmptyDraft(): Transaction {
    return {
        transactionID: TRANSACTION_ID,
        reportID: '1',
        amount: 0,
        currency: CONST.CURRENCY.USD,
        created: '',
        merchant: '',
        iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
    };
}

async function setPerDiemRatesLoading(policyID: string, isLoading: boolean) {
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_IS_LOADING_PER_DIEM_RATES}${policyID}`, isLoading);
    });
    await waitForBatchedUpdatesWithAct();
}

async function setOffline(isOffline: boolean) {
    await act(async () => {
        await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: isOffline});
    });
    await waitForBatchedUpdatesWithAct();
}

type WorkspaceScreenProps = PlatformStackScreenProps<MoneyRequestNavigatorParamList, typeof SCREENS.MONEY_REQUEST.CREATE>;

/** The page inside the providers it reads from, so a test can render it again with an updated draft */
function buildPage(transaction: Transaction, isTabFocused = () => true) {
    return (
        <NavigationContext.Provider value={createMock<NavigationProp<ParamListBase>>({isFocused: isTabFocused, addListener: () => () => {}})}>
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsProvider>
                    <LocaleContextProvider>
                        <IOURequestStepPerDiemWorkspace
                            route={createMock<WorkspaceScreenProps['route']>({
                                key: 'IOURequestStepPerDiemWorkspace',
                                name: SCREENS.MONEY_REQUEST.CREATE,
                                params: {iouType: CONST.IOU.TYPE.CREATE, transactionID: TRANSACTION_ID, reportID: '1'},
                            })}
                            navigation={createMock<WorkspaceScreenProps['navigation']>({isFocused: () => true, addListener: () => () => {}})}
                            transaction={transaction}
                        />
                    </LocaleContextProvider>
                </CurrentUserPersonalDetailsProvider>
            </OnyxListItemProvider>
        </NavigationContext.Provider>
    );
}

/** Renders the page and returns the handler it gives the workspace list, which runs when a workspace is confirmed */
async function renderPage(transaction: Transaction, shouldUseActualPicker = false, isTabFocused = () => true) {
    let onSelectWorkspace: ((policy: Policy) => void | Promise<void>) | undefined;
    const actualHook = jest.requireActual<{default: typeof useRequestStepWorkspaceList}>('@hooks/useRequestStepWorkspaceList').default;
    jest.mocked(useRequestStepWorkspaceList).mockImplementation((params) => {
        if (shouldUseActualPicker) {
            return actualHook(params);
        }
        onSelectWorkspace = params.onSelectWorkspace;
        return {
            initiallyFocusedKey: undefined,
            selectedPolicyID: undefined,
            workspaceOptions: [],
            filteredWorkspaceOptions: [],
            inputValue: '',
            setInputValue: jest.fn(),
            selectWorkspace: jest.fn(),
        };
    });

    render(buildPage(transaction, isTabFocused));
    await waitForBatchedUpdatesWithAct();
    return (policy: Policy) => act(async () => onSelectWorkspace?.(policy));
}

describe('IOURequestStepPerDiemWorkspace', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        mockPolicyExpenseChats[POLICY_A_ID] = createPolicyExpenseChat('1', POLICY_A_ID);
        mockPolicyExpenseChats[POLICY_B_ID] = createPolicyExpenseChat('2', POLICY_B_ID);
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('requires an eligible workspace before enabling Next', async () => {
        // Given the draft points to a workspace with per diem disabled and another workspace is eligible
        const ineligiblePolicy = {...createPerDiemPolicy(POLICY_A_ID, UNIT_A_ID), arePerDiemRatesEnabled: false};
        const eligiblePolicy = createPerDiemPolicy(POLICY_B_ID, UNIT_B_ID);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_A_ID}`, ineligiblePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_B_ID}`, eligiblePolicy);
        });
        await renderPage(createDraftFilledForWorkspaceA(), true);
        const picker = jest.mocked(SelectionList).mock.lastCall?.[0];
        expect(picker?.confirmButtonOptions?.isDisabled).toBe(true);

        // When the user selects the eligible row
        const eligibleRow = picker?.data.find((row) => row.keyForList === POLICY_B_ID);
        if (!eligibleRow) {
            throw new Error('Expected an eligible workspace row');
        }
        await act(async () => picker?.onSelectRow?.(eligibleRow));

        // Then the footer allows the workspace selection to be confirmed
        expect(jest.mocked(SelectionList).mock.lastCall?.[0].confirmButtonOptions?.isDisabled).toBe(false);
    });

    it.each([{policyIDs: [POLICY_B_ID]}, {policyIDs: [POLICY_A_ID, POLICY_B_ID]}])('selects A after confirming $policyIDs and switching to A on the form', async ({policyIDs}) => {
        // Given the picker stays mounted while the user confirms workspaces and returns from the form
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_A_ID}`, createPerDiemPolicy(POLICY_A_ID, UNIT_A_ID));
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_B_ID}`, createPerDiemPolicy(POLICY_B_ID, UNIT_B_ID));
        });
        const draftOnWorkspaceA: Transaction = {...createEmptyDraft(), participants: [{policyID: POLICY_A_ID, isPolicyExpenseChat: true, selected: true, reportID: '1'}]};
        const draftOnWorkspaceB: Transaction = {...createEmptyDraft(), participants: [{policyID: POLICY_B_ID, isPolicyExpenseChat: true, selected: true, reportID: '2'}]};
        await renderPage(createEmptyDraft(), true);
        for (const policyID of policyIDs) {
            const picker = jest.mocked(SelectionList).mock.lastCall?.[0];
            const row = picker?.data.find((item) => item.keyForList === policyID);
            if (!row) {
                throw new Error(`Expected a row for workspace ${policyID}`);
            }
            await act(async () => picker?.onSelectRow?.(row));
            await act(async () => jest.mocked(SelectionList).mock.lastCall?.[0].confirmButtonOptions?.onConfirm?.());
            expect(resetPerDiemCustomUnit).toHaveBeenLastCalledWith(TRANSACTION_ID, policyID === POLICY_A_ID ? UNIT_A_ID : UNIT_B_ID, policyID);
            screen.rerender(buildPage(policyID === POLICY_A_ID ? draftOnWorkspaceA : draftOnWorkspaceB));
            await waitForBatchedUpdatesWithAct();
        }

        // When the user changes "To" from B to A on the form and goes back
        screen.rerender(buildPage(draftOnWorkspaceA));
        await waitForBatchedUpdatesWithAct();

        // Then only A is selected, even if the user marked B while the draft was on A
        const selectedRows = jest.mocked(SelectionList).mock.lastCall?.[0].data.filter((row) => row.isSelected);
        expect(selectedRows?.map((row) => row.keyForList)).toEqual([POLICY_A_ID]);
    });

    it('clears the destination and subrates when the user goes back and picks another workspace', async () => {
        // Given a draft filled in for workspace A
        const selectWorkspace = await renderPage(createDraftFilledForWorkspaceA());

        // When the user goes back to the workspace list and picks workspace B
        await selectWorkspace(createPerDiemPolicy(POLICY_B_ID, UNIT_B_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the draft moves to B's per diem unit with A's destination and subrates cleared, since they are A's rates
        expect(resetPerDiemCustomUnit).toHaveBeenCalledWith(TRANSACTION_ID, UNIT_B_ID, POLICY_B_ID);
        expect(setCustomUnitID).not.toHaveBeenCalled();
    });

    it('keeps the destination and subrates when the user picks the same workspace again', async () => {
        // Given a draft filled in for workspace A
        const selectWorkspace = await renderPage(createDraftFilledForWorkspaceA());

        // When the user goes back to the workspace list and confirms workspace A again
        await selectWorkspace(createPerDiemPolicy(POLICY_A_ID, UNIT_A_ID));
        await waitForBatchedUpdatesWithAct();

        // Then what they filled in stays, since A's rates still apply
        expect(resetPerDiemCustomUnit).not.toHaveBeenCalled();
        expect(setCustomUnitID).toHaveBeenCalledWith(TRANSACTION_ID, UNIT_A_ID, POLICY_A_ID);
    });

    it('keeps the destination and subrates when the user picks the same workspace again for a draft on the self DM', async () => {
        // Given a draft from global create without auto reporting, filled in for workspace A, which sits on the self DM
        // so its participant has no policyID to tell the workspace from
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, {
                reportID: SELF_DM_REPORT_ID,
                chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                type: CONST.REPORT.TYPE.CHAT,
            });
        });
        const selectWorkspace = await renderPage(createSelfDMDraftFilledForWorkspaceA());

        // When the user goes back to the workspace list and confirms workspace A again
        await selectWorkspace(createPerDiemPolicy(POLICY_A_ID, UNIT_A_ID));
        await waitForBatchedUpdatesWithAct();

        // Then what they filled in stays, since the per diem unit still belongs to A
        expect(resetPerDiemCustomUnit).not.toHaveBeenCalled();
        expect(setCustomUnitID).toHaveBeenCalledWith(TRANSACTION_ID, UNIT_A_ID, POLICY_A_ID);
    });

    it('puts a draft from global create on the self DM whose stored ID arrives after the page opens', async () => {
        // Given the page opened before the self DM report ID was stored
        const selectWorkspace = await renderPage(createSelfDMDraftFilledForWorkspaceA());

        // When the stored self DM report ID and its report arrive, and the user picks a workspace
        await act(async () => {
            await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, SELF_DM_REPORT_ID);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, {
                reportID: SELF_DM_REPORT_ID,
                chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                type: CONST.REPORT.TYPE.CHAT,
            });
        });
        await selectWorkspace(createPerDiemPolicy(POLICY_A_ID, UNIT_A_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the draft is tracked on that self DM
        expect(setTransactionReport).toHaveBeenCalledWith(TRANSACTION_ID, {reportID: CONST.REPORT.UNREPORTED_REPORT_ID}, true);
        expect(setMoneyRequestParticipantsFromReport).toHaveBeenCalledWith(TRANSACTION_ID, expect.objectContaining({reportID: SELF_DM_REPORT_ID}), ACCOUNT_ID, false);
    });

    it('saves the participants of a new draft on the self DM before opening confirmation', async () => {
        // Given a new draft from global create without auto reporting, which has no participants yet
        const draft: Transaction = {...createEmptyDraft(), isFromGlobalCreate: true};
        const draftKey = `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}` as const;
        await act(async () => {
            await Onyx.set(draftKey, draft);
            await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, SELF_DM_REPORT_ID);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, {
                reportID: SELF_DM_REPORT_ID,
                chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                type: CONST.REPORT.TYPE.CHAT,
            });
        });
        const {setMoneyRequestParticipantsFromReport: saveParticipants} = jest.requireActual<{
            setMoneyRequestParticipantsFromReport: typeof setMoneyRequestParticipantsFromReport;
        }>('@userActions/IOU/MoneyRequest');
        jest.mocked(setMoneyRequestParticipantsFromReport).mockImplementationOnce(saveParticipants);
        let draftWhenConfirmationOpens: Promise<OnyxEntry<Transaction>> | undefined;
        jest.mocked(Navigation.navigate).mockImplementationOnce(() => {
            draftWhenConfirmationOpens = Onyx.get(draftKey);
        });
        const selectWorkspace = await renderPage(draft);

        // When the user picks a workspace
        await selectWorkspace(createPerDiemPolicy(POLICY_A_ID, UNIT_A_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the draft already has the self DM as its participant when the confirmation page opens, since that page
        // starts the flow over when there are none
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect((await draftWhenConfirmationOpens)?.participants).toEqual([expect.objectContaining({reportID: SELF_DM_REPORT_ID, isSelfDM: true})]);
    });

    it('does not open confirmation for a draft from global create while no self DM is known', async () => {
        // Given a draft from global create without auto reporting, and no self DM stored or loaded
        const selectWorkspace = await renderPage(createSelfDMDraftFilledForWorkspaceA());

        // When the user picks a workspace
        await selectWorkspace(createPerDiemPolicy(POLICY_A_ID, UNIT_A_ID));
        await waitForBatchedUpdatesWithAct();

        // Then nothing is written, because the draft has no self DM to sit on yet
        expect(setTransactionReport).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('stops waiting on a workspace whose rates fetch failed', async () => {
        // Given a workspace whose per diem rates aren't loaded yet
        const policy = createPolicyWithoutRates(POLICY_A_ID);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_A_ID}`, policy);
        });
        const selectWorkspace = await renderPage(createEmptyDraft());

        // When the user confirms it and the fetch for its rates ends without giving it a per diem unit
        await selectWorkspace(policy);
        await setPerDiemRatesLoading(POLICY_A_ID, true);
        expect(fetchPerDiemRates).toHaveBeenCalledWith(POLICY_A_ID);
        jest.mocked(SelectionList).mockClear();
        await setPerDiemRatesLoading(POLICY_A_ID, false);

        // Then the list shows again so the user can pick a workspace
        expect(SelectionList).toHaveBeenCalled();

        // When the user goes offline
        jest.mocked(SelectionList).mockClear();
        await setOffline(true);

        // Then the list stays instead of the offline view, since the page no longer waits on that workspace
        expect(SelectionList).toHaveBeenCalled();

        // When the user comes back online and the workspace gets its rates some other way
        jest.mocked(fetchPerDiemRates).mockClear();
        await setOffline(false);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_A_ID}`, createPerDiemPolicy(POLICY_A_ID, UNIT_A_ID));
        });
        await waitForBatchedUpdatesWithAct();

        // Then the page neither retries the fetch nor opens that workspace, because the user may have marked another one by now
        expect(fetchPerDiemRates).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('keeps waiting for the selected workspace when another workspace finishes loading', async () => {
        // Given another workspace is still fetching rates when the user starts a new draft
        await setPerDiemRatesLoading(POLICY_A_ID, true);
        const policy = createPolicyWithoutRates(POLICY_B_ID);
        await act(async () => Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_B_ID}`, policy));
        const selectWorkspace = await renderPage(createEmptyDraft());
        await selectWorkspace(policy);
        await setPerDiemRatesLoading(POLICY_B_ID, true);
        jest.mocked(SelectionList).mockClear();

        // When the first workspace's request finishes without rates
        await setPerDiemRatesLoading(POLICY_A_ID, false);

        // Then the picker keeps waiting for the selected workspace
        expect(SelectionList).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
        await act(async () => Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_B_ID}`, createPerDiemPolicy(POLICY_B_ID, UNIT_B_ID)));
        await setPerDiemRatesLoading(POLICY_B_ID, false);
        await waitFor(() => expect(resetPerDiemCustomUnit).toHaveBeenCalledWith(TRANSACTION_ID, UNIT_B_ID, POLICY_B_ID));
    });

    it('does not open confirmation when rates arrive after the user switches to another tab', async () => {
        // Given the Per Diem tab is waiting for the selected workspace's rates
        const policy = createPolicyWithoutRates(POLICY_A_ID);
        await act(async () => Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_A_ID}`, policy));
        let isTabFocused = true;
        const selectWorkspace = await renderPage(createEmptyDraft(), false, () => isTabFocused);
        await selectWorkspace(policy);
        await setPerDiemRatesLoading(POLICY_A_ID, true);

        // When the user switches tabs before the rates arrive
        isTabFocused = false;
        await act(async () => Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_A_ID}`, createPerDiemPolicy(POLICY_A_ID, UNIT_A_ID)));
        await setPerDiemRatesLoading(POLICY_A_ID, false);

        // Then the response cannot overwrite the other tab's draft or navigate away from it
        expect(resetPerDiemCustomUnit).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('shows the empty state immediately after confirming a workspace with no rates', async () => {
        // Given the workspace holds an empty set of rates
        const policy = createPerDiemPolicy(POLICY_A_ID, UNIT_A_ID, false);
        await act(async () => Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_A_ID}`, policy));
        const selectWorkspace = await renderPage(createEmptyDraft());

        // When the user confirms the workspace
        await selectWorkspace(policy);

        // Then the empty state appears in the workspace step, and the rates are still asked for in case some were added since
        expect(await screen.findByText(translateLocal('workspace.perDiem.requestEmptyList.title'))).toBeTruthy();
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(fetchPerDiemRates).toHaveBeenCalledWith(POLICY_A_ID);

        // When the user chooses to change workspaces
        jest.mocked(SelectionList).mockClear();
        fireEvent.press(screen.getByText(translateLocal('iou.changeWorkspace')));

        // Then they return to the workspace picker
        expect(SelectionList).toHaveBeenCalled();
    });

    it('fetches the rates again once back online and opens the workspace when they load', async () => {
        // Given the user is offline and picks a workspace whose per diem rates aren't loaded yet
        const policy = createPolicyWithoutRates(POLICY_A_ID);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_A_ID}`, policy);
        });
        const selectWorkspace = await renderPage(createEmptyDraft());
        await setOffline(true);
        jest.mocked(SelectionList).mockClear();
        await selectWorkspace(policy);
        await waitForBatchedUpdatesWithAct();

        // When the fetch is dropped because the user is offline
        await setPerDiemRatesLoading(POLICY_A_ID, true);
        await setPerDiemRatesLoading(POLICY_A_ID, false);

        // Then the page keeps waiting on the workspace rather than showing the list, since the rates were never asked for
        expect(SelectionList).not.toHaveBeenCalled();

        // When the user comes back online
        jest.mocked(fetchPerDiemRates).mockClear();
        await setOffline(false);

        // Then the rates are asked for again
        expect(fetchPerDiemRates).toHaveBeenCalledWith(POLICY_A_ID);

        // When they load
        await setPerDiemRatesLoading(POLICY_A_ID, true);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_A_ID}`, createPerDiemPolicy(POLICY_A_ID, UNIT_A_ID));
        });
        await setPerDiemRatesLoading(POLICY_A_ID, false);

        // Then the draft moves to the workspace's per diem unit and the confirmation page opens
        await waitFor(() => expect(Navigation.navigate).toHaveBeenCalled());
        expect(resetPerDiemCustomUnit).toHaveBeenCalledWith(TRANSACTION_ID, UNIT_A_ID, POLICY_A_ID);
    });
});
