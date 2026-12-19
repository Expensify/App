import {act, render} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {SidePanelActionsContext} from '@components/SidePanel/SidePanelContextProvider';

import {IsInSidePanelContext} from '@hooks/useIsInSidePanel';

import Navigation from '@libs/Navigation/Navigation';
import {registerMovedReportID} from '@libs/PreexistingReportIDMapping';

import ReportNavigateAwayHandler from '@pages/inbox/ReportNavigateAwayHandler';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomReportAction from '../utils/collections/reportActions';
import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const THREAD_REPORT_ID = '200';
const PARENT_REPORT_ID = '100';
const CONCIERGE_REPORT_ID = '300';
const PREEXISTING_REPORT_ID = '400';
const REPLACED_REPORT_ID = '7400000000000001';
const EXPENSE_ACTION_ID = '1';

let mockReportID = THREAD_REPORT_ID;
const mockSetParams = jest.fn();

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<Record<string, unknown>>('@react-navigation/native');
    return {
        ...actualNav,
        useRoute: () => ({key: 'Report-test', name: 'Report', params: {reportID: mockReportID}}),
        useNavigation: () => ({setParams: mockSetParams}),
        useIsFocused: () => true,
    };
});

const mockOpenSidePanel = jest.fn();

function renderHandler(isInSidePanel: boolean) {
    const sidePanelActions = createMock<React.ContextType<typeof SidePanelActionsContext>>({openSidePanel: mockOpenSidePanel});
    return render(
        <OnyxListItemProvider>
            <SidePanelActionsContext.Provider value={sidePanelActions}>
                <IsInSidePanelContext.Provider value={isInSidePanel}>
                    <ReportNavigateAwayHandler />
                </IsInSidePanelContext.Provider>
            </SidePanelActionsContext.Provider>
        </OnyxListItemProvider>,
    );
}

describe('ReportNavigateAwayHandler', () => {
    let navigateSpy: jest.SpyInstance;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        jest.spyOn(Navigation, 'isNavigationReady').mockResolvedValue(undefined);
        jest.spyOn(Navigation, 'getTopmostReportId').mockReturnValue(undefined);
        jest.spyOn(Navigation, 'popToSidebar').mockReturnValue(true);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, {
                reportID: THREAD_REPORT_ID,
                parentReportID: PARENT_REPORT_ID,
                parentReportActionID: '1',
                type: CONST.REPORT.TYPE.CHAT,
            });
        });
    });

    afterEach(async () => {
        jest.restoreAllMocks();
        mockOpenSidePanel.mockClear();
        mockSetParams.mockClear();
        mockReportID = THREAD_REPORT_ID;
        await Onyx.clear();
    });

    it('opens the parent in Help when the thread Help shows is deleted', async () => {
        // Given a reply thread open in Help
        renderHandler(true);
        await waitForBatchedUpdatesWithAct();

        // When the thread is deleted
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, null);
        });
        await waitForBatchedUpdatesWithAct();

        // Then Help moves to the parent, and the main pane stays where it was because it never showed the thread
        expect(mockOpenSidePanel).toHaveBeenCalledWith({reportID: PARENT_REPORT_ID});
        expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('opens the preexisting report in Help when the optimistic report Help shows is replaced', async () => {
        // Given an optimistic Concierge thread open in Help
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, {parentReportID: CONCIERGE_REPORT_ID});
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
        });
        renderHandler(true);
        await waitForBatchedUpdatesWithAct();

        // When the server says the thread already exists and the optimistic report is removed
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, {preexistingReportID: PREEXISTING_REPORT_ID});
        });
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, null);
        });
        await waitForBatchedUpdatesWithAct();

        // Then Help follows to the existing thread, because the replace action only moves the main pane
        expect(mockOpenSidePanel).toHaveBeenCalledWith({reportID: PREEXISTING_REPORT_ID});
        expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('opens the parent in the main pane when the thread it shows is deleted', async () => {
        // Given a reply thread open in the main pane
        renderHandler(false);
        await waitForBatchedUpdatesWithAct();

        // When the thread is deleted
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, null);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the main pane moves to the parent and Help is left alone
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(PARENT_REPORT_ID));
        expect(mockOpenSidePanel).not.toHaveBeenCalled();
    });

    it.each([
        {title: 'the main pane', isInSidePanel: false},
        {title: 'Help', isInSidePanel: true},
    ])('shows the preexisting chat in $title when a screen still has the ID of a replaced one', async ({isInSidePanel}) => {
        // Given a screen with an optimistic chat whose messages already moved, while the chat itself is still stored
        registerMovedReportID(REPLACED_REPORT_ID, PREEXISTING_REPORT_ID);
        mockReportID = REPLACED_REPORT_ID;
        await act(async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPLACED_REPORT_ID}`, {reportID: REPLACED_REPORT_ID, type: CONST.REPORT.TYPE.CHAT});
        });
        renderHandler(isInSidePanel);
        await waitForBatchedUpdatesWithAct();
        expect(mockSetParams).not.toHaveBeenCalled();
        expect(mockOpenSidePanel).not.toHaveBeenCalled();

        // When the optimistic chat is removed
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPLACED_REPORT_ID}`, null);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the screen moves to the preexisting chat, because nothing is loaded under the old ID anymore
        const moveScreen = isInSidePanel ? mockOpenSidePanel : mockSetParams;
        expect(moveScreen.mock.calls).toEqual([[{reportID: PREEXISTING_REPORT_ID}]]);

        // Then the user isn't sent to Concierge, because the chat wasn't deleted
        expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('shows the preexisting expense report when the optimistic one on the screen is replaced', async () => {
        // Given an optimistic expense report on the screen
        registerMovedReportID(REPLACED_REPORT_ID, PREEXISTING_REPORT_ID);
        mockReportID = REPLACED_REPORT_ID;
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPLACED_REPORT_ID}`, {
                reportID: REPLACED_REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                parentReportID: PARENT_REPORT_ID,
                parentReportActionID: '1',
            });
        });
        renderHandler(false);
        await waitForBatchedUpdatesWithAct();

        // When the server replaces it and it is removed
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPLACED_REPORT_ID}`, null);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the screen moves to the preexisting expense report instead of the parent chat, where a deleted one sends the user
        expect(mockSetParams.mock.calls).toEqual([[{reportID: PREEXISTING_REPORT_ID}]]);
        expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('shows the preexisting expense thread without closing modals when the optimistic one is replaced', async () => {
        // Given an optimistic thread of an expense
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModal').mockImplementation(() => {});
        registerMovedReportID(REPLACED_REPORT_ID, PREEXISTING_REPORT_ID);
        mockReportID = REPLACED_REPORT_ID;
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, {reportID: PARENT_REPORT_ID, type: CONST.REPORT.TYPE.IOU});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`, {
                [EXPENSE_ACTION_ID]: {
                    ...createRandomReportAction(1),
                    reportActionID: EXPENSE_ACTION_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUReportID: PARENT_REPORT_ID, IOUTransactionID: '1'},
                },
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPLACED_REPORT_ID}`, {
                reportID: REPLACED_REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                parentReportID: PARENT_REPORT_ID,
                parentReportActionID: EXPENSE_ACTION_ID,
            });
        });
        renderHandler(false);
        await waitForBatchedUpdatesWithAct();

        // When the server replaces it and it is removed
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPLACED_REPORT_ID}`, null);
        });
        await waitForBatchedUpdatesWithAct();

        // Then only the thread moves, because closing the hold page over it would lose the reason the user typed
        expect(mockSetParams.mock.calls).toEqual([[{reportID: PREEXISTING_REPORT_ID}]]);
        expect(dismissModalSpy).not.toHaveBeenCalled();
        expect(navigateSpy).not.toHaveBeenCalled();
    });
});
