import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {WorkspaceNavigatorParamList} from '@libs/Navigation/types';

import WorkspacesListPage from '@pages/workspace/WorkspacesListPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockScrollToOffset = jest.fn();
const mockScrollToIndex = jest.fn();
const mockTableMounted = jest.fn();
const SKELETON_TEST_ID = 'WorkspaceListTableSkeleton';

jest.mock('@components/Tables/WorkspaceListTable', () => {
    const ReactLocal = jest.requireActual<typeof React>('react');

    type MockTableProps = {
        workspaces: Array<{policyID: string}>;
        ref?: React.Ref<{getProcessedData: () => Array<{policyID: string}>; scrollToOffset: typeof mockScrollToOffset; scrollToIndex: typeof mockScrollToIndex}>;
    };

    function MockWorkspaceListTable({workspaces, ref}: MockTableProps) {
        ReactLocal.useImperativeHandle(ref, () => ({getProcessedData: () => workspaces, scrollToOffset: mockScrollToOffset, scrollToIndex: mockScrollToIndex}));
        ReactLocal.useEffect(() => {
            mockTableMounted();
        }, []);
        return null;
    }

    return {__esModule: true, default: MockWorkspaceListTable};
});

const Stack = createPlatformStackNavigator<WorkspaceNavigatorParamList>();

function renderPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={SCREENS.WORKSPACES_LIST}>
                        <Stack.Screen
                            name={SCREENS.WORKSPACES_LIST}
                            component={WorkspacesListPage}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
}

async function addWorkspace(policyID: string) {
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
            id: policyID,
            name: policyID,
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
        });
    });
    await waitForBatchedUpdatesWithAct();
}

describe('WorkspaceListDeferredTable', () => {
    const frames = new Map<number, FrameRequestCallback>();

    function runFrames() {
        act(() => {
            const callbacks = [...frames.values()];
            frames.clear();
            for (const callback of callbacks) {
                callback(0);
            }
        });
    }

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        let nextFrameID = 1;
        jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => {
            const frameID = nextFrameID++;
            frames.set(frameID, callback);
            return frameID;
        });
        jest.spyOn(global, 'cancelAnimationFrame').mockImplementation((frameID) => {
            frames.delete(Number(frameID));
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        frames.clear();
        jest.restoreAllMocks();
        mockScrollToOffset.mockClear();
        mockScrollToIndex.mockClear();
        mockTableMounted.mockClear();
    });

    it('shows the loading rows for one frame before the table', async () => {
        // Given an account with a workspace
        await addWorkspace('first-policy');

        // When the page opens
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the loading rows show first, because rendering the whole table in the tap would delay the response to it
        expect(screen.getByTestId(SKELETON_TEST_ID)).toBeOnTheScreen();
        expect(mockTableMounted).not.toHaveBeenCalled();

        // When the next frame runs
        runFrames();

        // Then the table replaces them, because nothing else should hold it back
        expect(mockTableMounted).toHaveBeenCalledTimes(1);
        expect(screen.queryByTestId(SKELETON_TEST_ID)).not.toBeOnTheScreen();
    });

    it('does not mount the table when the page closes first', async () => {
        // Given a page that still shows the loading rows
        await addWorkspace('first-policy');
        const {unmount} = renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user leaves before the next frame
        unmount();

        // Then the frame is cancelled, because the table mount would be work for a page nobody sees
        expect(frames.size).toBe(0);
    });

    it('scrolls to the top once the table mounts when the first workspace arrived before it', async () => {
        // Given an empty list whose table has not mounted yet
        renderPage();
        await waitForBatchedUpdatesWithAct();
        expect(mockTableMounted).not.toHaveBeenCalled();

        // When the first workspace arrives and only then the table mounts
        await addWorkspace('first-policy');
        expect(mockScrollToOffset).not.toHaveBeenCalled();
        runFrames();
        await waitForBatchedUpdatesWithAct();

        // Then the list still scrolls to the top, because a scroll requested without a table would be lost
        expect(mockTableMounted).toHaveBeenCalledTimes(1);
        expect(mockScrollToOffset).toHaveBeenCalledWith({offset: 0, animated: false});
        expect(mockScrollToOffset).toHaveBeenCalledTimes(1);

        // When another workspace arrives
        await addWorkspace('second-policy');

        // Then the list stays where the user left it, because only the first workspace needs the reset
        expect(mockScrollToOffset).toHaveBeenCalledTimes(1);
    });

    it('scrolls to a duplicated workspace only once the table mounts', async () => {
        // Given a workspace that was just duplicated
        await addWorkspace('first-policy');
        await addWorkspace('duplicate-policy');
        await act(async () => {
            await Onyx.set(ONYXKEYS.DUPLICATE_WORKSPACE, {policyID: 'duplicate-policy', name: 'duplicate-policy'});
        });

        // When the page opens
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then nothing scrolls yet, because there is no table to scroll
        expect(mockScrollToIndex).not.toHaveBeenCalled();

        // When the next frame mounts the table
        runFrames();
        await waitForBatchedUpdatesWithAct();

        // Then the list scrolls to the duplicate, because the user should see the workspace they just made
        expect(mockScrollToIndex).toHaveBeenCalledTimes(1);
    });
});
