import {act, render} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {SidePanelActionsContext} from '@components/SidePanel/SidePanelContextProvider';

import {IsInSidePanelContext} from '@hooks/useIsInSidePanel';

import Navigation from '@libs/Navigation/Navigation';

import ReportNavigateAwayHandler from '@pages/inbox/ReportNavigateAwayHandler';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const THREAD_REPORT_ID = '200';
const PARENT_REPORT_ID = '100';
const CONCIERGE_REPORT_ID = '300';
const PREEXISTING_REPORT_ID = '400';

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<Record<string, unknown>>('@react-navigation/native');
    return {
        ...actualNav,
        useRoute: () => ({key: 'Report-test', name: 'Report', params: {reportID: '200'}}),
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
});
