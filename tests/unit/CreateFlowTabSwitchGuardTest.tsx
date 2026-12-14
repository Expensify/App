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
});
