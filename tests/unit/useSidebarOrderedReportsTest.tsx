import {act, renderHook} from '@testing-library/react-native';

import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import {SidebarOrderedReportsContextProvider, useSidebarOrderedReports, useSidebarOrderedReportsActions, useSidebarOrderedReportsState} from '@hooks/useSidebarOrderedReports';

import SidebarUtils from '@libs/SidebarUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAttentionDerivedValue, ReportEmptinessDerivedValue} from '@src/types/onyx';
import type {ReportAttention} from '@src/types/onyx/DerivedValues';

import type {OnyxMultiSetInput} from 'react-native-onyx';

import React from 'react';
import {DeviceEventEmitter} from 'react-native';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// Mock dependencies
jest.mock('@libs/SidebarUtils', () => ({
    sortReportsToDisplayInLHN: jest.fn(),
    getReportsToDisplayInLHN: jest.fn(),
    updateReportsToDisplayInLHN: jest.fn(),
    filterReportsForInboxTab: jest.fn((reportIDs: string[]) => reportIDs),
    getInboxTabSummary: jest.fn(() => ({counts: {}, hasStaleUnreadReport: false})),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    getTopmostReportId: jest.fn(),
}));
jest.mock('@libs/ReportUtils', () => ({
    parseReportRouteParams: jest.fn(() => ({reportID: undefined})),
    getReportIDFromLink: jest.fn(() => ''),
}));

// The report attention and emptiness are inputs of the hook under test, so the tests hand them in directly instead of computing them.
let mockReportAttention: ReportAttentionDerivedValue = {};
let mockReportEmptiness: ReportEmptinessDerivedValue = {};
const mockReportPartsListeners = new Set<() => void>();
const mockSubscribeToReportParts = (listener: () => void) => {
    mockReportPartsListeners.add(listener);
    return () => mockReportPartsListeners.delete(listener);
};
jest.mock('@hooks/useReportAttention', () => {
    const {useSyncExternalStore} = jest.requireActual<typeof React>('react');
    return {
        ...jest.requireActual<Record<string, unknown>>('@hooks/useReportAttention'),
        __esModule: true,
        default: function useMockReportAttention() {
            return useSyncExternalStore(mockSubscribeToReportParts, () => mockReportAttention);
        },
    };
});
jest.mock('@hooks/useReportEmptiness', () => {
    const {useSyncExternalStore} = jest.requireActual<typeof React>('react');
    return {
        ...jest.requireActual<Record<string, unknown>>('@hooks/useReportEmptiness'),
        __esModule: true,
        default: function useMockReportEmptiness() {
            return useSyncExternalStore(mockSubscribeToReportParts, () => mockReportEmptiness);
        },
    };
});
const mockReportNames = {};
const mockReportStatuses = {};
jest.mock('@hooks/useReportNames', () => ({
    ...jest.requireActual<Record<string, unknown>>('@hooks/useReportNames'),
    useAllReportNames: () => mockReportNames,
}));
jest.mock('@hooks/useReportStatus', () => ({
    ...jest.requireActual<Record<string, unknown>>('@hooks/useReportStatus'),
    useReportStatuses: () => mockReportStatuses,
}));

/** Hands the hook new attention and emptiness maps. Pass the same entry objects to keep a report unchanged, as the real parts do. */
function setReportParts(reportAttention: ReportAttentionDerivedValue, reportEmptiness: ReportEmptinessDerivedValue) {
    mockReportAttention = reportAttention;
    mockReportEmptiness = reportEmptiness;
    for (const listener of mockReportPartsListeners) {
        listener();
    }
}

function buildReportAttention(overrides: Partial<ReportAttention> = {}): ReportAttention {
    return {requiresAttention: false, reportErrors: {}, areErrorsShownOnParentChat: false, hasViolationsToDisplayInLHN: false, ...overrides};
}

const mockSidebarUtils = jest.mocked(SidebarUtils);
const CURRENT_USER_ACCOUNT_ID = 12345;
const OTHER_ACCOUNT_ID = 54321;

describe('useSidebarOrderedReports', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        // Set up basic session data
        await act(async () => {
            await Onyx.set(ONYXKEYS.SESSION, {
                accountID: 12345,
                email: 'test@example.com',
                authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS,
            });
        });
        return waitForBatchedUpdatesWithAct();
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        setReportParts({}, {});
        await act(async () => {
            await Onyx.clear();

            // Set up basic session data for each test
            await Onyx.set(ONYXKEYS.SESSION, {
                accountID: 12345,
                email: 'test@example.com',
                authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS,
            });

            // Set up required Onyx data that the hook depends on
            await Onyx.multiSet({
                [ONYXKEYS.NVP_PRIORITY_MODE]: CONST.PRIORITY_MODE.DEFAULT,
                [ONYXKEYS.COLLECTION.REPORT]: {},
                [ONYXKEYS.COLLECTION.POLICY]: {},
                [ONYXKEYS.COLLECTION.TRANSACTION]: {},
                [ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS]: {},
                [ONYXKEYS.BETAS]: [],
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {},
            } satisfies OnyxMultiSetInput);
        });

        await waitForBatchedUpdatesWithAct();

        // Default mock implementations
        mockSidebarUtils.getReportsToDisplayInLHN.mockImplementation(() => ({}));
        mockSidebarUtils.updateReportsToDisplayInLHN.mockImplementation(({displayedReports}) => displayedReports);
        mockSidebarUtils.sortReportsToDisplayInLHN.mockReturnValue([]);

        await waitForBatchedUpdatesWithAct();
    });

    afterAll(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    const createMockReports = (reports: Record<string, Partial<Report>>) => {
        const mockReports: Record<string, Report> = {};
        for (const [key, report] of Object.entries(reports)) {
            const reportId = key.replace('report', '');
            mockReports[reportId] = {
                reportID: reportId,
                reportName: `Report ${reportId}`,
                lastVisibleActionCreated: '2024-01-01 10:00:00',
                type: CONST.REPORT.TYPE.CHAT,
                ...report,
            } as Report;
        }
        return mockReports;
    };

    let currentReportIDForTestsValue: string | undefined;

    function TestWrapper({children}: {children: React.ReactNode}) {
        return (
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsProvider>
                    <CurrentReportIDContextProvider>
                        <SidebarOrderedReportsContextProvider currentReportIDForTests={currentReportIDForTestsValue}>{children}</SidebarOrderedReportsContextProvider>
                    </CurrentReportIDContextProvider>
                </CurrentUserPersonalDetailsProvider>
            </OnyxListItemProvider>
        );
    }

    it('should prevent unnecessary re-renders when reports have same content but different references', async () => {
        // Given reports with same content but different object references
        const reportsContent = {
            report1: {
                reportName: 'Chat 1',
                lastVisibleActionCreated: '2024-01-01 10:00:00',
            },
            report2: {
                reportName: 'Chat 2',
                lastVisibleActionCreated: '2024-01-01 11:00:00',
            },
        };

        // When the initial reports are set
        const initialReports = createMockReports(reportsContent);
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(initialReports);
        mockSidebarUtils.updateReportsToDisplayInLHN.mockImplementation(({displayedReports}) => displayedReports);
        currentReportIDForTestsValue = '1';

        // When the hook is rendered
        const {rerender} = renderHook(() => useSidebarOrderedReports(), {
            wrapper: TestWrapper,
        });

        await waitForBatchedUpdatesWithAct();

        const fullScanCall = mockSidebarUtils.getReportsToDisplayInLHN.mock.calls.at(0);
        if (!fullScanCall) {
            throw new Error('SidebarUtils.getReportsToDisplayInLHN was not called');
        }
        const [{transactionViolations, draftComments}] = fullScanCall;
        expect(Object.keys(transactionViolations ?? {})).toHaveLength(0);
        expect(Object.keys(draftComments ?? {})).toHaveLength(0);

        // Then the mock calls are cleared
        mockSidebarUtils.sortReportsToDisplayInLHN.mockClear();

        // When the reports are updated
        const newReportsWithSameContent = createMockReports(reportsContent);
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(newReportsWithSameContent);

        rerender({});

        await waitForBatchedUpdatesWithAct();

        // Then sortReportsToDisplayInLHN should not be called again since deep comparison shows no change
        expect(mockSidebarUtils.sortReportsToDisplayInLHN).not.toHaveBeenCalled();
    });

    it('should trigger re-render when reports content actually changes', async () => {
        // Given the initial reports are set
        const initialReports = createMockReports({
            report1: {reportName: 'Chat 1'},
            report2: {reportName: 'Chat 2'},
        });

        // When the reports are updated
        const updatedReports = createMockReports({
            report1: {reportName: 'Chat 1 Updated'}, // Content changed
            report2: {reportName: 'Chat 2'},
            report3: {reportName: 'Chat 3'}, // New report added
        });

        // Then the initial reports are set
        await act(async () => {
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.REPORT}1` as const]: initialReports['1'],
                [`${ONYXKEYS.COLLECTION.REPORT}2` as const]: initialReports['2'],
            } satisfies OnyxMultiSetInput);
        });

        await waitForBatchedUpdatesWithAct();

        // When the mock is updated
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(initialReports);

        // When the hook is rendered
        const {rerender} = renderHook(() => useSidebarOrderedReports(), {
            wrapper: TestWrapper,
        });

        await waitForBatchedUpdatesWithAct();

        // Then the mock calls are cleared
        mockSidebarUtils.sortReportsToDisplayInLHN.mockClear();

        // When the mocks are updated to reflect the new content
        // getReportsToDisplayInLHN covers the full-scan path; updateReportsToDisplayInLHN covers
        // the incremental path (taken when priority mode changes and the cache is already populated).
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(updatedReports);
        mockSidebarUtils.updateReportsToDisplayInLHN.mockReturnValue(updatedReports);

        // When the priority mode is changed
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PRIORITY_MODE, CONST.PRIORITY_MODE.GSD);
        });

        rerender({});

        await waitForBatchedUpdatesWithAct();

        // Then sortReportsToDisplayInLHN should be called with the updated reports
        expect(mockSidebarUtils.sortReportsToDisplayInLHN).toHaveBeenCalledWith(
            updatedReports,
            expect.any(String), // priorityMode
            expect.any(Function), // localeCompare
            expect.any(Object), // reportsDrafts
            expect.any(Object), // reportNameValuePairs
            expect.anything(), // reportNames
        );
    });

    it('should handle empty reports correctly with deep comparison', async () => {
        // Given the initial reports are set
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue({});

        // When the hook is rendered
        const {rerender} = renderHook(() => useSidebarOrderedReports(), {
            wrapper: TestWrapper,
        });

        await waitForBatchedUpdatesWithAct();

        // Then the mock calls are cleared
        mockSidebarUtils.sortReportsToDisplayInLHN.mockClear();

        // When the mock is updated
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue({});

        rerender({});

        await waitForBatchedUpdatesWithAct();

        // Then sortReportsToDisplayInLHN should not be called again since reports are empty
        expect(mockSidebarUtils.sortReportsToDisplayInLHN).not.toHaveBeenCalled();
    });

    it('should maintain referential stability across multiple renders with same content', async () => {
        // Given the initial reports are set
        const reportsContent = {
            report1: {reportName: 'Stable Chat'},
        };

        // When the initial reports are set
        const initialReports = createMockReports(reportsContent);
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(initialReports);
        mockSidebarUtils.sortReportsToDisplayInLHN.mockReturnValue(['1']);
        currentReportIDForTestsValue = '1';

        const {rerender} = renderHook(() => useSidebarOrderedReports(), {
            wrapper: TestWrapper,
        });

        await waitForBatchedUpdatesWithAct();

        // When the mock is updated
        const newReportsWithSameContent = createMockReports(reportsContent);
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(newReportsWithSameContent);

        rerender({});
        await waitForBatchedUpdatesWithAct();
        currentReportIDForTestsValue = '2';

        // When the mock is updated
        const thirdReportsWithSameContent = createMockReports(reportsContent);
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(thirdReportsWithSameContent);

        rerender({});
        await waitForBatchedUpdatesWithAct();
        currentReportIDForTestsValue = '3';

        // Then sortReportsToDisplayInLHN should be called only once (initial render)
        expect(mockSidebarUtils.sortReportsToDisplayInLHN).toHaveBeenCalledTimes(1);
    });

    it('should handle priority mode changes correctly with deep comparison', async () => {
        // Given the initial reports are set
        const reports = createMockReports({
            report1: {reportName: 'Chat A'},
            report2: {reportName: 'Chat B'},
        });

        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(reports);
        currentReportIDForTestsValue = '1';

        // When the hook is rendered
        const {rerender} = renderHook(() => useSidebarOrderedReports(), {
            wrapper: TestWrapper,
        });

        await waitForBatchedUpdatesWithAct();

        // Then the mock calls are cleared
        mockSidebarUtils.sortReportsToDisplayInLHN.mockClear();
        currentReportIDForTestsValue = '2';

        // When the priority mode is changed
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PRIORITY_MODE, CONST.PRIORITY_MODE.GSD);
        });

        await waitForBatchedUpdatesWithAct();

        rerender({});

        await waitForBatchedUpdatesWithAct();

        // Then sortReportsToDisplayInLHN should be called when priority mode changes
        expect(mockSidebarUtils.sortReportsToDisplayInLHN).toHaveBeenCalled();
    });

    it('should recompute all reports when guide accountIDs hydrate and guide emails become available', async () => {
        const guideAccountID = '8';
        const displayedReports = createMockReports({
            report1: {reportName: 'Chat A'},
        });
        const domainRoomReport = {
            reportID: '2',
            reportName: 'Domain Room',
            lastVisibleActionCreated: '2024-01-01 10:00:00',
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.DOMAIN_ALL,
            participants: {
                [guideAccountID]: {
                    notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                },
            },
        } as Report;

        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(displayedReports);
        mockSidebarUtils.updateReportsToDisplayInLHN.mockImplementation(({displayedReports: reports}) => reports);

        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, displayedReports['1']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, domainRoomReport);
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {});
        });

        renderHook(() => useSidebarOrderedReports(), {
            wrapper: TestWrapper,
        });

        await waitForBatchedUpdatesWithAct();

        mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();

        // The guide's personal details arriving is what turns the selected guide accountIDs from empty into a populated list.
        await act(async () => {
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[guideAccountID]: {accountID: Number(guideAccountID), login: `guide@${CONST.EMAIL.GUIDES_DOMAIN}`}});
        });

        await waitForBatchedUpdatesWithAct();

        expect(mockSidebarUtils.updateReportsToDisplayInLHN).toHaveBeenCalledWith(
            expect.objectContaining({
                updatedReportsKeys: expect.arrayContaining([`${ONYXKEYS.COLLECTION.REPORT}1`, `${ONYXKEYS.COLLECTION.REPORT}2`]),
            }),
        );
    });

    it('should not recompute all reports when an unrelated personal-details change keeps the same guide accountIDs', async () => {
        const participantAccountID = '8';
        const displayedReports = createMockReports({
            report1: {reportName: 'Chat A'},
        });

        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(displayedReports);
        mockSidebarUtils.updateReportsToDisplayInLHN.mockImplementation(({displayedReports: reports}) => reports);

        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, {
                ...displayedReports['1'],
                participants: {
                    [participantAccountID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                },
            });
            // A second report that is not displayed, so a full re-scan would name more than one report key
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, {reportID: '2', reportName: 'Chat B', type: CONST.REPORT.TYPE.CHAT});
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[participantAccountID]: {accountID: Number(participantAccountID), login: `guide@${CONST.EMAIL.GUIDES_DOMAIN}`}});
        });

        renderHook(() => useSidebarOrderedReports(), {
            wrapper: TestWrapper,
        });

        await waitForBatchedUpdatesWithAct();

        mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();

        // An unrelated personal-details change (a new avatar) selects a fresh but deep-equal array.
        // That must not look like guide hydration and force a full LHN re-scan.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[participantAccountID]: {avatar: 'https://example.com/avatar.png'}});
        });

        await waitForBatchedUpdatesWithAct();

        const updateCalls = mockSidebarUtils.updateReportsToDisplayInLHN.mock.calls;
        const fullRecomputeCall = updateCalls.find((call) => {
            const updatedReportsKeys = call[0]?.updatedReportsKeys ?? [];
            return updatedReportsKeys.length > 1;
        });

        expect(fullRecomputeCall).toBeUndefined();
    });

    it('should keep the chat opened from the Unread tab listed after it is read, until Mark all as read reads it', async () => {
        // Given two chats where only chat 2 is still unread, and the user is on the Unread tab
        const reports = createMockReports({
            report1: {reportName: 'Opened chat'},
            report2: {reportName: 'Unread chat'},
        });
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(reports);
        mockSidebarUtils.sortReportsToDisplayInLHN.mockReturnValue(['1', '2']);
        mockSidebarUtils.filterReportsForInboxTab.mockImplementation((reportIDs, _reports, tab) =>
            tab === CONST.INBOX_TAB.UNREAD ? reportIDs.filter((reportID) => reportID === '2') : reportIDs,
        );

        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, reports['1']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, reports['2']);
            await Onyx.set(ONYXKEYS.NVP_INBOX_TAB, CONST.INBOX_TAB.UNREAD);
        });

        const {result} = renderHook(() => ({state: useSidebarOrderedReportsState(), actions: useSidebarOrderedReportsActions()}), {
            wrapper: TestWrapper,
        });
        await waitForBatchedUpdatesWithAct();
        const getListedReportIDs = () => result.current.state.filteredReportIDs;

        // When the user opens chat 1 from the Unread tab, it stays listed even though it's read
        act(() => {
            result.current.actions.setStickyReportID('1');
        });
        await waitForBatchedUpdatesWithAct();
        expect(getListedReportIDs()).toEqual(['1', '2']);

        // A mark-all that doesn't cover it keeps it listed
        const readUpToTime = '2026-01-01 00:00:00.000';
        const otherReportID = '3';
        const openedReportID = '1';
        act(() => {
            DeviceEventEmitter.emit(CONST.EVENTS.MARK_ALL_AS_READ, {[otherReportID]: readUpToTime});
        });
        await waitForBatchedUpdatesWithAct();
        expect(getListedReportIDs()).toEqual(['1', '2']);

        // Then "Mark all as read" (from the tab or the keyboard shortcut) reads it, so it's removed from the tab
        act(() => {
            DeviceEventEmitter.emit(CONST.EVENTS.MARK_ALL_AS_READ, {[openedReportID]: readUpToTime});
        });
        await waitForBatchedUpdatesWithAct();
        expect(getListedReportIDs()).toEqual(['2']);
    });

    it("should include the chat opened from the To-do tab in that tab's report IDs", async () => {
        // Given chat 2 is a To-do and chat 1 was a To-do until the user opened it
        const reports = createMockReports({
            report1: {reportName: 'Opened To-do'},
            report2: {reportName: 'To-do'},
        });
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(reports);
        mockSidebarUtils.sortReportsToDisplayInLHN.mockReturnValue(['1', '2']);
        mockSidebarUtils.filterReportsForInboxTab.mockImplementation((reportIDs, _reports, tab) =>
            tab === CONST.INBOX_TAB.TODO ? reportIDs.filter((reportID) => reportID === '2') : reportIDs,
        );

        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, reports['1']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, reports['2']);
            await Onyx.set(ONYXKEYS.NVP_INBOX_TAB, CONST.INBOX_TAB.TODO);
        });

        const {result} = renderHook(() => useSidebarOrderedReportsActions(), {wrapper: TestWrapper});
        await waitForBatchedUpdatesWithAct();
        expect(result.current.getReportIDsForTab(CONST.INBOX_TAB.TODO)).toEqual(['2']);

        // When the user opens chat 1 from the To-do tab
        act(() => {
            result.current.setStickyReportID('1');
        });
        await waitForBatchedUpdatesWithAct();

        // Then "Mark all as read" on that tab covers it too (so its "New" line clears), and other tabs are unaffected
        expect(result.current.getReportIDsForTab(CONST.INBOX_TAB.TODO)).toEqual(['2', '1']);
        expect(result.current.getReportIDsForTab(CONST.INBOX_TAB.UNREAD)).toEqual(['1', '2']);
    });

    it('should recheck a hidden report when only its derived attributes change', async () => {
        // Given a displayed chat and a chat thread that is hidden from the LHN because its derived attributes still mark it as empty
        const displayedReports = createMockReports({
            report1: {reportName: 'Chat A'},
        });
        const threadReport = {
            reportID: '2',
            reportName: 'Thread',
            lastVisibleActionCreated: '2024-01-01 10:00:00',
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: '1',
            parentReportActionID: '100',
        } as Report;
        const threadAttention = buildReportAttention();

        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(displayedReports);
        mockSidebarUtils.updateReportsToDisplayInLHN.mockImplementation(({displayedReports: reports}) => reports);

        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, displayedReports['1']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, threadReport);
            setReportParts({[threadReport.reportID]: threadAttention}, {[threadReport.reportID]: true});
        });

        renderHook(() => useSidebarOrderedReports(), {
            wrapper: TestWrapper,
        });

        await waitForBatchedUpdatesWithAct();

        mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();

        // When the attributes change without the reports collection changing in the same render (e.g. a first reply in the thread)
        await act(async () => {
            setReportParts({[threadReport.reportID]: threadAttention}, {[threadReport.reportID]: false});
        });

        await waitForBatchedUpdatesWithAct();

        // Then the hidden thread is rechecked with the fresh attributes, instead of only the already-displayed reports
        expect(mockSidebarUtils.updateReportsToDisplayInLHN).toHaveBeenCalledWith(
            expect.objectContaining({
                updatedReportsKeys: expect.arrayContaining([`${ONYXKEYS.COLLECTION.REPORT}2`]),
            }),
        );
    });

    it('should recheck the parent report when only its one-transaction thread changes', async () => {
        // Given a displayed IOU report whose derived attributes point at its one-transaction thread
        const displayedReports = createMockReports({
            report1: {reportName: 'IOU', type: CONST.REPORT.TYPE.IOU},
        });
        const transactionThread = {
            reportID: '2',
            reportName: 'Transaction thread',
            lastVisibleActionCreated: '2024-01-01 10:00:00',
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: '1',
        } as Report;
        const iouReportAttention = buildReportAttention({oneTransactionThreadReportID: transactionThread.reportID});

        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(displayedReports);
        mockSidebarUtils.updateReportsToDisplayInLHN.mockImplementation(({displayedReports: reports}) => reports);

        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, displayedReports['1']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, transactionThread);
            setReportParts({[displayedReports['1'].reportID]: iouReportAttention}, {[displayedReports['1'].reportID]: false});
        });

        renderHook(() => useSidebarOrderedReports(), {
            wrapper: TestWrapper,
        });

        await waitForBatchedUpdatesWithAct();

        mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();

        // When a comment lands in the thread, which moves only the thread's timestamp and leaves the IOU report untouched
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}2`, {lastVisibleActionCreated: '2024-01-01 11:00:00'});
        });

        await waitForBatchedUpdatesWithAct();

        // Then the IOU report is rechecked too, since its Unread tab flag folds in the thread
        expect(mockSidebarUtils.updateReportsToDisplayInLHN).toHaveBeenCalledWith(
            expect.objectContaining({
                updatedReportsKeys: expect.arrayContaining([`${ONYXKEYS.COLLECTION.REPORT}1`, `${ONYXKEYS.COLLECTION.REPORT}2`]),
            }),
        );
    });

    it('should not recheck the parent report when a child thread that is not its one-transaction thread changes', async () => {
        // Given a displayed report whose derived attributes point at a different one-transaction thread than its child
        const displayedReports = createMockReports({
            report1: {reportName: 'Expense report', type: CONST.REPORT.TYPE.EXPENSE},
        });
        const childThread = {
            reportID: '2',
            reportName: 'Child thread',
            lastVisibleActionCreated: '2024-01-01 10:00:00',
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: '1',
        } as Report;
        const parentAttention = buildReportAttention({oneTransactionThreadReportID: '3'});

        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(displayedReports);
        mockSidebarUtils.updateReportsToDisplayInLHN.mockImplementation(({displayedReports: reports}) => reports);

        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, displayedReports['1']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, childThread);
            setReportParts({[displayedReports['1'].reportID]: parentAttention}, {[displayedReports['1'].reportID]: false});
        });

        renderHook(() => useSidebarOrderedReports(), {
            wrapper: TestWrapper,
        });

        await waitForBatchedUpdatesWithAct();

        mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();

        // When a comment lands in the child thread
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}2`, {lastVisibleActionCreated: '2024-01-01 11:00:00'});
        });

        await waitForBatchedUpdatesWithAct();

        // Then only the child is rechecked, since the parent's unread state does not fold in this thread
        const updatedReportsKeys = mockSidebarUtils.updateReportsToDisplayInLHN.mock.calls.flatMap((call) => call[0]?.updatedReportsKeys ?? []);
        expect(updatedReportsKeys).toContain(`${ONYXKEYS.COLLECTION.REPORT}2`);
        expect(updatedReportsKeys).not.toContain(`${ONYXKEYS.COLLECTION.REPORT}1`);
    });

    it('should drop the report opened from the Unread tab once the user navigates away from it', async () => {
        // Given the Unread tab, where report 1 was already read and only report 2 is still unread
        const reports = createMockReports({report1: {reportName: 'Read chat'}, report2: {reportName: 'Unread chat'}});
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(reports);
        mockSidebarUtils.sortReportsToDisplayInLHN.mockReturnValue(['1', '2']);
        mockSidebarUtils.filterReportsForInboxTab.mockImplementation((reportIDs: string[], _reports, tab) =>
            tab === CONST.INBOX_TAB.UNREAD ? reportIDs.filter((id) => id !== '1') : reportIDs,
        );
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_INBOX_TAB, CONST.INBOX_TAB.UNREAD);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, reports['1']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, reports['2']);
        });
        currentReportIDForTestsValue = '';
        const {result, rerender} = renderHook(() => useSidebarOrderedReports(), {wrapper: TestWrapper});
        await waitForBatchedUpdatesWithAct();

        // When report 1 is opened from the tab, it stays listed while it's open even though it's read
        act(() => result.current.setStickyReportID('1'));
        currentReportIDForTestsValue = '1';
        rerender({});
        await waitForBatchedUpdatesWithAct();
        expect(result.current.filteredReportIDs).toEqual(['1', '2']);

        // Then going back to the list removes it, since it's no longer open
        currentReportIDForTestsValue = '';
        rerender({});
        await waitForBatchedUpdatesWithAct();
        expect(result.current.filteredReportIDs).toEqual(['2']);
    });

    it('should only recheck reports whose derived attributes actually changed', async () => {
        // Given two reports whose derived attributes are stored in Onyx, with report 1 remaining unchanged
        const displayedReports = createMockReports({
            report1: {reportName: 'Chat A'},
        });
        const report2 = createMockReports({
            report2: {reportName: 'Chat B'},
        })['2'];
        const unchangedAttention = buildReportAttention();
        const report2Attention = buildReportAttention();

        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(displayedReports);
        mockSidebarUtils.updateReportsToDisplayInLHN.mockImplementation(({displayedReports: reports}) => reports);

        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, displayedReports['1']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, report2);
            setReportParts({[displayedReports['1'].reportID]: unchangedAttention, [report2.reportID]: report2Attention}, {[displayedReports['1'].reportID]: false, [report2.reportID]: true});
        });

        renderHook(() => useSidebarOrderedReports(), {
            wrapper: TestWrapper,
        });
        await waitForBatchedUpdatesWithAct();
        mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();

        // When only report 2's emptiness changes, while report 1 keeps the same attention object and emptiness
        await act(async () => {
            setReportParts(
                {[displayedReports['1'].reportID]: unchangedAttention, [report2.reportID]: report2Attention},
                {[displayedReports['1'].reportID]: false, [report2.reportID]: false},
            );
        });
        await waitForBatchedUpdatesWithAct();

        // Then the incremental LHN update should recheck report 2 only
        const callForReport2 = mockSidebarUtils.updateReportsToDisplayInLHN.mock.calls.find((call) => call[0]?.updatedReportsKeys.includes(`${ONYXKEYS.COLLECTION.REPORT}2`));
        expect(callForReport2?.[0]?.updatedReportsKeys).toEqual([`${ONYXKEYS.COLLECTION.REPORT}2`]);
    });

    describe('one-transaction thread changes', () => {
        const expenseReportID = '1';
        const threadReportID = '2';

        // Renders the LHN with a read expense report and its transaction thread, neither of which is displayed.
        const renderWithHiddenExpenseReport = async (oneTransactionThreadReportID: string | undefined) => {
            const otherReports = createMockReports({
                report3: {reportName: 'Chat A'},
            });
            mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue({[`${ONYXKEYS.COLLECTION.REPORT}3`]: otherReports['3']});
            mockSidebarUtils.updateReportsToDisplayInLHN.mockImplementation(({displayedReports: reports}) => reports);

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}3`, otherReports['3']);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {
                    reportID: expenseReportID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    lastVisibleActionCreated: '2024-01-01 10:00:00',
                    lastReadTime: '2024-01-01 10:00:00',
                });
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, {
                    reportID: threadReportID,
                    type: CONST.REPORT.TYPE.CHAT,
                    parentReportID: expenseReportID,
                    parentReportActionID: '100',
                    lastVisibleActionCreated: '2024-01-01 10:00:00',
                    lastReadTime: '2024-01-01 10:00:00',
                });
                setReportParts({[expenseReportID]: buildReportAttention({oneTransactionThreadReportID})}, {[expenseReportID]: false});
            });

            renderHook(() => useSidebarOrderedReports(), {
                wrapper: TestWrapper,
            });
            await waitForBatchedUpdatesWithAct();
            mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();
        };

        const getUpdatedReportsKeys = () => mockSidebarUtils.updateReportsToDisplayInLHN.mock.calls.flatMap((call) => call[0]?.updatedReportsKeys ?? []);

        it('should recheck the expense report when only its one-transaction thread changes', async () => {
            // Given a single-expense report whose transaction thread is hidden from the LHN in favor of the expense report
            await renderWithHiddenExpenseReport(threadReportID);

            // When a new comment lands on the transaction thread, which changes the thread but not the expense report
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, {lastVisibleActionCreated: '2024-01-02 10:00:00'});
            });
            await waitForBatchedUpdatesWithAct();

            // Then the expense report is rechecked too, because its unread state in Focus mode depends on the thread
            expect(getUpdatedReportsKeys()).toEqual(expect.arrayContaining([`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, `${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`]));
        });

        it('should not recheck the parent when a thread that is not its one-transaction thread changes', async () => {
            // Given a report with a child thread that is not its one-transaction thread (e.g. a report with several expenses)
            await renderWithHiddenExpenseReport(undefined);

            // When a new comment lands on the child thread
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, {lastVisibleActionCreated: '2024-01-02 10:00:00'});
            });
            await waitForBatchedUpdatesWithAct();

            // Then only the thread is rechecked, since the parent's LHN state does not depend on it
            expect(getUpdatedReportsKeys()).toEqual([`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`]);
        });
    });

    describe('report attention changes', () => {
        const displayedReportAttention = buildReportAttention();

        const displayedReportID = '1';
        const newDMReportID = '2';

        // Renders the LHN with one displayed report and a new DM that is filtered out because its attributes are not ready yet.
        const renderWithExcludedReport = async () => {
            const displayedReports = createMockReports({
                report1: {reportName: 'Chat A'},
            });
            // The LHN cache is keyed by the report's Onyx key
            mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue({[`${ONYXKEYS.COLLECTION.REPORT}${displayedReportID}`]: displayedReports[displayedReportID]});
            mockSidebarUtils.updateReportsToDisplayInLHN.mockImplementation(({displayedReports: reports}) => reports);

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${displayedReportID}`, displayedReports[displayedReportID]);
                setReportParts({[displayedReportID]: displayedReportAttention}, {[displayedReportID]: false});
            });

            renderHook(() => useSidebarOrderedReports(), {
                wrapper: TestWrapper,
            });
            await waitForBatchedUpdatesWithAct();

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${newDMReportID}`, {reportID: newDMReportID, type: CONST.REPORT.TYPE.CHAT} as Report);
            });
            await waitForBatchedUpdatesWithAct();
        };

        const getUpdatedReportsKeys = () => mockSidebarUtils.updateReportsToDisplayInLHN.mock.calls.flatMap((call) => call[0]?.updatedReportsKeys ?? []);

        it('should recheck a report that is not displayed when its attributes make it require attention', async () => {
            // Given the LHN cache is built and a new DM was filtered out before its attributes were calculated
            await renderWithExcludedReport();
            mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();

            // When the derived attributes later mark the DM as requiring attention, with no change to the report itself
            await act(async () => {
                setReportParts(
                    {[displayedReportID]: displayedReportAttention, [newDMReportID]: buildReportAttention({requiresAttention: true})},
                    {[displayedReportID]: false, [newDMReportID]: false},
                );
            });
            await waitForBatchedUpdatesWithAct();

            // Then only the DM is rechecked, so it can be added to the LHN without a full rebuild. The displayed report's
            // attention kept its object, so it is not rechecked
            expect(getUpdatedReportsKeys()).toEqual([`${ONYXKEYS.COLLECTION.REPORT}${newDMReportID}`]);
        });

        it('should not recompute, re-sort or republish the LHN when the report parts come back as new maps with the same entries', async () => {
            // Given a settled LHN whose report attention and emptiness are known
            const displayedReports = createMockReports({report1: {reportName: 'Chat A'}});
            mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue({[`${ONYXKEYS.COLLECTION.REPORT}${displayedReportID}`]: displayedReports[displayedReportID]});
            mockSidebarUtils.updateReportsToDisplayInLHN.mockImplementation(({displayedReports: reports}) => reports);
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${displayedReportID}`, displayedReports[displayedReportID]);
                setReportParts({[displayedReportID]: displayedReportAttention}, {[displayedReportID]: false});
            });
            let providerPublishes = 0;
            let lastOrderedReportIDs: string[] | undefined;
            renderHook(
                () => {
                    const {orderedReportIDs} = useSidebarOrderedReports();
                    if (orderedReportIDs !== lastOrderedReportIDs) {
                        lastOrderedReportIDs = orderedReportIDs;
                        providerPublishes++;
                    }
                },
                {wrapper: TestWrapper},
            );
            await waitForBatchedUpdatesWithAct();
            mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();
            mockSidebarUtils.sortReportsToDisplayInLHN.mockClear();
            providerPublishes = 0;

            // When the parts are handed in again as new maps that keep the same entries, as they do when another report changes.
            // The parts keep an entry's object while its value is unchanged, so the hook compares entries by reference
            await act(async () => {
                setReportParts({[displayedReportID]: displayedReportAttention}, {[displayedReportID]: false});
            });
            await waitForBatchedUpdatesWithAct();

            // Then nothing about the LHN could have changed, so the set is not rechecked, the list is not re-sorted and
            // consumers are not handed a new orderedReportIDs
            expect(mockSidebarUtils.updateReportsToDisplayInLHN).not.toHaveBeenCalled();
            expect(mockSidebarUtils.sortReportsToDisplayInLHN).not.toHaveBeenCalled();
            expect(providerPublishes).toBe(0);
        });
    });

    it('should commit the LHN cache without scheduling a second render', async () => {
        // Given a settled LHN with one displayed report, and a consumer that counts how many times the provider renders it
        const displayedReports = createMockReports({report1: {reportName: 'Chat A'}});
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}1` as const;
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue({[reportKey]: displayedReports['1']});
        // Every recheck returns a new map, as it does for an unread, GBR or RBR chat whose report changed
        mockSidebarUtils.updateReportsToDisplayInLHN.mockImplementation(({displayedReports: reports}) => ({...reports}));
        await act(async () => {
            await Onyx.set(reportKey, displayedReports['1']);
        });
        let consumerRenders = 0;
        renderHook(
            () => {
                useSidebarOrderedReports();
                consumerRenders++;
            },
            {wrapper: TestWrapper},
        );
        await waitForBatchedUpdatesWithAct();
        consumerRenders = 0;
        mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();

        // When the displayed report changes once
        await act(async () => {
            await Onyx.merge(reportKey, {lastVisibleActionCreated: '2024-01-02 10:00:00'});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the LHN set is updated in the render caused by that write, and storing the result as the next
        // incremental baseline does not cause a render of its own (which would recheck the whole set again)
        expect(mockSidebarUtils.updateReportsToDisplayInLHN).toHaveBeenCalledTimes(1);
        expect(consumerRenders).toBe(1);
    });

    it('should re-sort the LHN when the priority mode changes even though the same reports stay eligible', async () => {
        // Given a settled LHN whose recheck finds nothing to change (the same map comes back), as it does for a set of
        // chats that are all still eligible in Focus mode
        const reports = createMockReports({
            report1: {reportName: 'Zed', lastVisibleActionCreated: '2024-01-02 10:00:00'},
            report2: {reportName: 'Alpha', lastVisibleActionCreated: '2024-01-01 10:00:00'},
        });
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue({[`${ONYXKEYS.COLLECTION.REPORT}1`]: reports['1'], [`${ONYXKEYS.COLLECTION.REPORT}2`]: reports['2']});
        mockSidebarUtils.updateReportsToDisplayInLHN.mockImplementation(({displayedReports}) => displayedReports);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, reports['1']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, reports['2']);
        });
        renderHook(() => useSidebarOrderedReports(), {wrapper: TestWrapper});
        await waitForBatchedUpdatesWithAct();
        mockSidebarUtils.sortReportsToDisplayInLHN.mockClear();

        // When the user switches to Focus mode
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PRIORITY_MODE, CONST.PRIORITY_MODE.GSD);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the list is sorted again with the Focus-mode rule (alphabetical), even though the set of reports did not change
        expect(mockSidebarUtils.sortReportsToDisplayInLHN).toHaveBeenCalled();
        expect(mockSidebarUtils.sortReportsToDisplayInLHN.mock.calls.at(-1)?.[1]).toBe(CONST.PRIORITY_MODE.GSD);
    });

    it('should not re-sort the LHN when a report name value pair changes without changing the archived state', async () => {
        // Given a settled LHN whose recheck finds nothing to change (the same map comes back)
        const reports = createMockReports({report1: {reportName: 'Chat'}});
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}1` as const;
        const reportNameValuePairsKey = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1` as const;
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue({[reportKey]: reports['1']});
        mockSidebarUtils.updateReportsToDisplayInLHN.mockImplementation(({displayedReports}) => displayedReports);
        await act(async () => {
            await Onyx.set(reportKey, reports['1']);
            await Onyx.set(reportNameValuePairsKey, {private_isArchived: '2024-01-01 10:00:00'});
        });
        renderHook(() => useSidebarOrderedReports(), {wrapper: TestWrapper});
        await waitForBatchedUpdatesWithAct();
        mockSidebarUtils.sortReportsToDisplayInLHN.mockClear();

        // When a name value pair that does not affect the order is written for the archived report
        await act(async () => {
            await Onyx.merge(reportNameValuePairsKey, {origin: 'chat'});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the LHN is not sorted again
        expect(mockSidebarUtils.sortReportsToDisplayInLHN).not.toHaveBeenCalled();
    });

    it('should re-sort the LHN when a displayed report is archived even though the same reports stay displayed', async () => {
        // Given a settled LHN whose recheck finds nothing to change (the same map comes back)
        const reports = createMockReports({report1: {reportName: 'Chat'}});
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}1` as const;
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue({[reportKey]: reports['1']});
        mockSidebarUtils.updateReportsToDisplayInLHN.mockImplementation(({displayedReports}) => displayedReports);
        await act(async () => {
            await Onyx.set(reportKey, reports['1']);
        });
        renderHook(() => useSidebarOrderedReports(), {wrapper: TestWrapper});
        await waitForBatchedUpdatesWithAct();
        mockSidebarUtils.sortReportsToDisplayInLHN.mockClear();

        // When the report is archived
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1`, {private_isArchived: '2024-01-01 10:00:00'});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the LHN is sorted again with the report in the archived set, so it moves to the archived group
        expect(mockSidebarUtils.sortReportsToDisplayInLHN).toHaveBeenCalled();
        expect(mockSidebarUtils.sortReportsToDisplayInLHN.mock.calls.at(-1)?.[4]).toEqual(new Set(['1']));
    });

    it('should recheck the parent of a thread when the thread is opened and when it is left', async () => {
        // Given a chat shown in the LHN and a thread under it. The chat stays in the LHN while its thread is the focused
        // report (shouldHideReport keeps the parent of the current report), so it has to be rechecked on both transitions.
        const parentReportID = '1';
        const threadReportID = '2';
        const reports = createMockReports({
            report1: {reportName: 'Parent chat'},
            report2: {reportName: 'Thread', parentReportID, parentReportActionID: '100'},
        });
        const parentKey = `${ONYXKEYS.COLLECTION.REPORT}${parentReportID}` as const;
        const threadKey = `${ONYXKEYS.COLLECTION.REPORT}${threadReportID}` as const;
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue({[parentKey]: reports[parentReportID]});
        mockSidebarUtils.updateReportsToDisplayInLHN.mockImplementation(({displayedReports}) => displayedReports);
        await act(async () => {
            await Onyx.set(parentKey, reports[parentReportID]);
            await Onyx.set(threadKey, reports[threadReportID]);
        });
        currentReportIDForTestsValue = undefined;
        const {rerender} = renderHook(() => useSidebarOrderedReports(), {wrapper: TestWrapper});
        await waitForBatchedUpdatesWithAct();
        const keysOfLastCall = () => mockSidebarUtils.updateReportsToDisplayInLHN.mock.calls.at(-1)?.[0]?.updatedReportsKeys ?? [];

        // When the thread is opened
        mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();
        currentReportIDForTestsValue = threadReportID;
        rerender({});
        await waitForBatchedUpdatesWithAct();

        // Then the thread and its parent are both rechecked in that pass
        expect(keysOfLastCall()).toEqual(expect.arrayContaining([threadKey, parentKey]));

        // When the thread is left for a report that has nothing to do with it
        mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();
        currentReportIDForTestsValue = '3';
        rerender({});
        await waitForBatchedUpdatesWithAct();

        // Then the parent is rechecked again, so it can drop out of the LHN now that its thread is no longer open. The cache
        // no longer triggers a render of its own, so nothing else would recheck it
        expect(keysOfLastCall()).toEqual(expect.arrayContaining([threadKey, parentKey]));
    });

    it('should recheck the report an expense moved away from', async () => {
        // Given two displayed expense reports and an expense on the first one
        const displayedReports = createMockReports({
            report1: {type: CONST.REPORT.TYPE.EXPENSE},
            report2: {type: CONST.REPORT.TYPE.EXPENSE},
        });
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(displayedReports);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, displayedReports['1']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, displayedReports['2']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}10`, {
                transactionID: '10',
                reportID: '1',
                amount: 100,
                currency: CONST.CURRENCY.USD,
                created: '2024-01-01',
                merchant: 'Merchant',
            });
        });
        renderHook(() => useSidebarOrderedReports(), {wrapper: TestWrapper});
        await waitForBatchedUpdatesWithAct();
        mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();

        // When the expense moves to the second report
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}10`, {reportID: '2'});
        });
        await waitForBatchedUpdatesWithAct();

        // Then both reports are rechecked, because the report it left can lose its to-do or red dot too
        expect(mockSidebarUtils.updateReportsToDisplayInLHN).toHaveBeenCalledWith(
            expect.objectContaining({updatedReportsKeys: expect.arrayContaining([`${ONYXKEYS.COLLECTION.REPORT}1`, `${ONYXKEYS.COLLECTION.REPORT}2`])}),
        );
    });

    it('should recheck the workspace chat when one of its expense reports changes', async () => {
        // Given a displayed workspace chat and an expense report in it
        const displayedReports = createMockReports({
            report3: {chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT},
            report4: {type: CONST.REPORT.TYPE.EXPENSE, chatReportID: '3'},
        });
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(displayedReports);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}3`, displayedReports['3']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}4`, displayedReports['4']);
        });
        renderHook(() => useSidebarOrderedReports(), {wrapper: TestWrapper});
        await waitForBatchedUpdatesWithAct();
        mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();

        // When only the expense report changes, e.g. it gets submitted
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}4`, {stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the workspace chat is rechecked too, because it shows the expense report's to-do and red dot
        expect(mockSidebarUtils.updateReportsToDisplayInLHN).toHaveBeenCalledWith(
            expect.objectContaining({updatedReportsKeys: expect.arrayContaining([`${ONYXKEYS.COLLECTION.REPORT}3`, `${ONYXKEYS.COLLECTION.REPORT}4`])}),
        );
    });

    it('should not recheck the expense reports of a workspace chat when the chat changes', async () => {
        // Given a displayed workspace chat and two expense reports in it
        const displayedReports = createMockReports({
            report3: {chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT},
            report4: {type: CONST.REPORT.TYPE.EXPENSE, parentReportID: '3', chatReportID: '3'},
            report5: {type: CONST.REPORT.TYPE.EXPENSE, parentReportID: '3', chatReportID: '3'},
        });
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(displayedReports);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}3`, displayedReports['3']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}4`, displayedReports['4']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}5`, displayedReports['5']);
        });
        renderHook(() => useSidebarOrderedReports(), {wrapper: TestWrapper});
        await waitForBatchedUpdatesWithAct();
        mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();

        // When a new message arrives in the workspace chat
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}3`, {lastMessageText: 'new message', lastVisibleActionCreated: '2024-01-02 10:00:00'});
        });
        await waitForBatchedUpdatesWithAct();

        // Then only the chat is rechecked, because a chat can have thousands of expense reports and its messages don't change how they show
        expect(mockSidebarUtils.updateReportsToDisplayInLHN).toHaveBeenCalledTimes(1);
        expect(mockSidebarUtils.updateReportsToDisplayInLHN).toHaveBeenCalledWith(expect.objectContaining({updatedReportsKeys: [`${ONYXKEYS.COLLECTION.REPORT}3`]}));
    });

    it('should recheck every report when the session changes', async () => {
        // Given one displayed report and one that is not displayed
        const displayedReports = createMockReports({report5: {}});
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(displayedReports);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}5`, displayedReports['5']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}6`, createMockReports({report6: {}})['6']);
        });
        renderHook(() => useSidebarOrderedReports(), {wrapper: TestWrapper});
        await waitForBatchedUpdatesWithAct();
        mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();

        // When the session changes, which no single report records
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT});
        });
        await waitForBatchedUpdatesWithAct();

        // Then every report is rechecked, including the hidden one, because who is signed in decides what every row shows
        expect(mockSidebarUtils.updateReportsToDisplayInLHN).toHaveBeenCalledWith(
            expect.objectContaining({updatedReportsKeys: expect.arrayContaining([`${ONYXKEYS.COLLECTION.REPORT}5`, `${ONYXKEYS.COLLECTION.REPORT}6`])}),
        );
    });

    it('should recheck every report when the signed-in login changes', async () => {
        // Given one displayed report and one that is not displayed, for a signed-in user with a login
        const displayedReports = createMockReports({report9: {}});
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(displayedReports);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: 'test@example.com'}});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}9`, displayedReports['9']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}10`, createMockReports({report10: {}})['10']);
        });
        renderHook(() => useSidebarOrderedReports(), {wrapper: TestWrapper});
        await waitForBatchedUpdatesWithAct();
        mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();

        // When only the login changes, which no single report records
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CURRENT_USER_ACCOUNT_ID]: {login: 'new@example.com'}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then every report is rechecked, including the hidden one, because the login decides which chats are the user's own
        expect(mockSidebarUtils.updateReportsToDisplayInLHN).toHaveBeenCalledWith(
            expect.objectContaining({updatedReportsKeys: expect.arrayContaining([`${ONYXKEYS.COLLECTION.REPORT}9`, `${ONYXKEYS.COLLECTION.REPORT}10`])}),
        );
    });

    it('should recheck every report when the signed-in accountID changes', async () => {
        // Given one displayed report and one that is not displayed, and two accounts with the same login
        const displayedReports = createMockReports({report11: {}});
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(displayedReports);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: 'test@example.com'},
                [OTHER_ACCOUNT_ID]: {accountID: OTHER_ACCOUNT_ID, login: 'test@example.com'},
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}11`, displayedReports['11']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}12`, createMockReports({report12: {}})['12']);
        });
        renderHook(() => useSidebarOrderedReports(), {wrapper: TestWrapper});
        await waitForBatchedUpdatesWithAct();
        mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();

        // When only the accountID changes, so the login and the session's token type stay the same
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: OTHER_ACCOUNT_ID});
        });
        await waitForBatchedUpdatesWithAct();

        // Then every report is rechecked, including the hidden one, because the accountID decides which reports are the user's own
        expect(mockSidebarUtils.updateReportsToDisplayInLHN).toHaveBeenCalledWith(
            expect.objectContaining({updatedReportsKeys: expect.arrayContaining([`${ONYXKEYS.COLLECTION.REPORT}11`, `${ONYXKEYS.COLLECTION.REPORT}12`])}),
        );
    });

    it('should keep the LHN list without rechecking when no report changed', async () => {
        // Given a displayed report and a workspace that no report belongs to
        const displayedReports = createMockReports({report7: {}});
        mockSidebarUtils.getReportsToDisplayInLHN.mockReturnValue(displayedReports);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}7`, displayedReports['7']);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}8`, {id: '8', name: 'Workspace'});
        });
        renderHook(() => useSidebarOrderedReports(), {wrapper: TestWrapper});
        await waitForBatchedUpdatesWithAct();
        mockSidebarUtils.updateReportsToDisplayInLHN.mockClear();
        mockSidebarUtils.getReportsToDisplayInLHN.mockClear();

        // When that workspace changes, which no report in the LHN depends on
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}8`, {name: 'Renamed workspace'});
        });
        await waitForBatchedUpdatesWithAct();

        // Then no report is rechecked and the list isn't built again, because none of them changed
        expect(mockSidebarUtils.updateReportsToDisplayInLHN).not.toHaveBeenCalled();
        expect(mockSidebarUtils.getReportsToDisplayInLHN).not.toHaveBeenCalled();
    });
});
