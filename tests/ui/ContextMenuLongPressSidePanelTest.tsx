import {fireEvent, render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {ShowContextMenuActionsContext, ShowContextMenuStateContext} from '@components/ShowContextMenuContext';
import type {ShowContextMenuActionsContextType, ShowContextMenuStateContextType} from '@components/ShowContextMenuContext';
import VideoPlayerThumbnail from '@components/VideoPlayerPreview/VideoPlayerThumbnail';

import PopoverReportActionContextMenu from '@pages/inbox/report/ContextMenu/PopoverReportActionContextMenu';
import {contextMenuRef} from '@pages/inbox/report/ContextMenu/ReportActionContextMenu';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const REPORT_ID = '1';
const REPORT_ACTION_ID = '2';
const THUMBNAIL_LABEL = 'Video';

const mockBaseContextMenuProps: Array<{isInSidePanel?: boolean; reportActionID?: string}> = [];

jest.mock('@components/ActionSheetAwareScrollView', () => ({
    Actions: {CLOSE_POPOVER: 'CLOSE_POPOVER'},
    useActionSheetAwareScrollViewActions: () => ({transitionActionSheetState: jest.fn()}),
}));
jest.mock(
    '@components/PopoverWithMeasuredContent',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@pages/inbox/report/ContextMenu/BaseReportActionContextMenu', () => (props: {isInSidePanel?: boolean; reportActionID?: string}) => {
    mockBaseContextMenuProps.push(props);
    return null;
});
jest.mock('@libs/DeviceCapabilities', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/DeviceCapabilities'),
    canUseTouchScreen: () => true,
}));

const contextMenuActions: ShowContextMenuActionsContextType = {
    checkIfContextMenuActive: () => {},
    onShowContextMenu: (callback) => callback(),
};

async function longPressThumbnail(isInSidePanel: boolean) {
    const contextMenuState: ShowContextMenuStateContextType = {
        anchor: null,
        report: {reportID: REPORT_ID},
        action: {reportActionID: REPORT_ACTION_ID, actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '2025-01-01 00:00:00.000'},
        isDisabled: false,
        shouldDisplayContextMenu: true,
        originalReportID: REPORT_ID,
        isInSidePanel,
    };
    render(
        <OnyxListItemProvider>
            <PopoverReportActionContextMenu ref={contextMenuRef} />
            <ShowContextMenuStateContext.Provider value={contextMenuState}>
                <ShowContextMenuActionsContext.Provider value={contextMenuActions}>
                    <VideoPlayerThumbnail
                        onPress={() => {}}
                        accessibilityLabel={THUMBNAIL_LABEL}
                    />
                </ShowContextMenuActionsContext.Provider>
            </ShowContextMenuStateContext.Provider>
        </OnyxListItemProvider>,
    );
    await waitForBatchedUpdatesWithAct();

    fireEvent(screen.getByLabelText(THUMBNAIL_LABEL), 'longPress', {nativeEvent: {}});
    await waitForBatchedUpdatesWithAct();

    return mockBaseContextMenuProps.findLast((props) => props.reportActionID === REPORT_ACTION_ID);
}

describe('Long press context menu in the side panel', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        mockBaseContextMenuProps.length = 0;
    });

    it('tells the menu it was opened in the side panel', async () => {
        // Given a video in a message shown in the side panel
        // When the user long presses it, which opens the shared popover menu mounted outside the side panel
        const menuProps = await longPressThumbnail(true);

        // Then the menu knows it belongs to the side panel, so Reply in thread opens the thread there
        expect(menuProps?.isInSidePanel).toBe(true);
    });

    it('tells the menu it was opened in the main pane', async () => {
        // Given the same video in a message shown in the main pane
        // When the user long presses it
        const menuProps = await longPressThumbnail(false);

        // Then the menu opens threads in the main pane as before
        expect(menuProps?.isInSidePanel).toBe(false);
    });
});
