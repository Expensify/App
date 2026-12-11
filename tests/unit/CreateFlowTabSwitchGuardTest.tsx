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

const mockUnregister = jest.fn();
const mockRegister = jest.fn<() => void, [TabSwitchGuard]>(() => mockUnregister);

function renderGuard(hasUnsavedChanges: boolean) {
    return render(
        <TabSwitchGuardContext.Provider value={mockRegister}>
            <CreateFlowTabSwitchGuard hasUnsavedChanges={hasUnsavedChanges} />
        </TabSwitchGuardContext.Provider>,
    );
}

function getRegisteredGuard(): TabSwitchGuard | undefined {
    return mockRegister.mock.calls.at(0)?.[0];
}

describe('CreateFlowTabSwitchGuard', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockUseRoute.mockReturnValue({key: 'scan-tab', name: CONST.TAB_REQUEST.SCAN});
    });

    it('registers its guard under the tab it is rendered in', () => {
        // Given the guard rendered inside the Scan tab of the create expense page

        // When it mounts
        renderGuard(false);

        // Then it registers once under the Scan tab's route name, since the tab navigator looks up the guard of the tab the user is leaving
        expect(mockRegister).toHaveBeenCalledTimes(1);
        expect(getRegisteredGuard()?.tabName).toBe(CONST.TAB_REQUEST.SCAN);
    });

    it('reports the latest unsaved changes without registering again', () => {
        // Given the guard registered while the flow holds no user input, so a tab switch wouldn't ask
        const {rerender} = renderGuard(false);
        expect(getRegisteredGuard()?.getHasUnsavedChanges()).toBe(false);

        // When the user enters input and the page rerenders the guard as dirty
        rerender(
            <TabSwitchGuardContext.Provider value={mockRegister}>
                <CreateFlowTabSwitchGuard hasUnsavedChanges />
            </TabSwitchGuardContext.Provider>,
        );

        // Then the guard registered at mount now reports the changes, so the next tab switch asks first,
        // and it isn't registered a second time, which would leave the tab navigator holding a stale guard
        expect(getRegisteredGuard()?.getHasUnsavedChanges()).toBe(true);
        expect(mockRegister).toHaveBeenCalledTimes(1);
    });

    it('unregisters its guard when the tab unmounts', () => {
        // Given the guard registered inside a tab
        const {unmount} = renderGuard(true);
        expect(mockUnregister).not.toHaveBeenCalled();

        // When the tab unmounts, such as when the create expense page closes
        unmount();

        // Then the guard is removed, so the tab navigator doesn't ask about input that no longer exists
        expect(mockUnregister).toHaveBeenCalledTimes(1);
    });
});
