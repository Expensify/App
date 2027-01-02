import {render} from '@testing-library/react-native';

import TabSwitchGuardContext from '@libs/Navigation/TabSwitchGuardContext';
import type {TabSwitchGuard} from '@libs/Navigation/TabSwitchGuardContext';

import CreateFlowTabSwitchGuard from '@pages/iou/request/CreateFlowTabSwitchGuard';

import CONST from '@src/CONST';

import type * as NativeNavigation from '@react-navigation/native';

import React from 'react';

const mockUseRoute = jest.fn<ReturnType<typeof NativeNavigation.useRoute>, []>();
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useRoute: () => mockUseRoute(),
}));

describe('CreateFlowTabSwitchGuard', () => {
    it('registers a guard for its tab that reports the unsaved changes of the flow', () => {
        // Given the guard rendered inside the Scan tab of the create expense page
        const registerTabSwitchGuard = jest.fn<() => void, [TabSwitchGuard]>(() => () => {});
        mockUseRoute.mockReturnValue({key: 'scan-tab', name: CONST.TAB_REQUEST.SCAN});

        // When it mounts while the flow holds user input
        render(
            <TabSwitchGuardContext.Provider value={registerTabSwitchGuard}>
                <CreateFlowTabSwitchGuard hasUnsavedChanges />
            </TabSwitchGuardContext.Provider>,
        );

        // Then it registers under the Scan tab's name, since the tab navigator asks the guard of the tab the user is leaving,
        // and that guard reports the changes, so a switch to another tab asks first
        const guard = registerTabSwitchGuard.mock.calls.at(0)?.[0];
        expect(registerTabSwitchGuard).toHaveBeenCalledTimes(1);
        expect(guard?.tabName).toBe(CONST.TAB_REQUEST.SCAN);
        expect(guard?.getHasUnsavedChanges()).toBe(true);
    });

    it('hands Cancel on the prompt to the page', () => {
        // Given the guard rendered inside the Manual tab, on a page that puts the cursor back in the field the user was typing in on Cancel
        const registerTabSwitchGuard = jest.fn<() => void, [TabSwitchGuard]>(() => () => {});
        const refocusActiveField = jest.fn();
        mockUseRoute.mockReturnValue({key: 'manual-tab', name: CONST.TAB_REQUEST.MANUAL});
        render(
            <TabSwitchGuardContext.Provider value={registerTabSwitchGuard}>
                <CreateFlowTabSwitchGuard
                    hasUnsavedChanges
                    onCancel={refocusActiveField}
                />
            </TabSwitchGuardContext.Provider>,
        );

        // When the user presses another tab and picks Cancel on the prompt
        registerTabSwitchGuard.mock.calls.at(0)?.[0].onCancel?.();

        // Then the page gets to put the cursor back, since the tab navigator took focus away from the field to show the prompt
        expect(refocusActiveField).toHaveBeenCalledTimes(1);
    });
});
