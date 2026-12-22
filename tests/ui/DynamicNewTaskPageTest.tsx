import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as TaskActions from '@libs/actions/Task';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import DynamicNewTaskPage from '@pages/tasks/DynamicNewTaskPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {QuickAction} from '@src/types/onyx';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import {createRandomReport} from '../utils/collections/reports';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => ''));

const Stack = createPlatformStackNavigator<Record<string, undefined>>();

TestHelper.setupGlobalFetchMock();

const CURRENT_USER_ACCOUNT_ID = 1;
const CURRENT_USER_EMAIL = 'creator@test.com';
const SHARE_DESTINATION_REPORT_ID = '7777';
const TASK_TITLE = 'Buy printer paper';
const storedQuickAction: QuickAction = {
    action: CONST.QUICK_ACTIONS.REQUEST_MANUAL,
    chatReportID: '8888',
};

describe('DynamicNewTaskPage', () => {
    let createTaskAndNavigateSpy: jest.SpyInstance;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        createTaskAndNavigateSpy = jest.spyOn(TaskActions, 'createTaskAndNavigate').mockImplementation(jest.fn());
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_EMAIL});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SHARE_DESTINATION_REPORT_ID}`, {
                ...createRandomReport(Number(SHARE_DESTINATION_REPORT_ID)),
                reportID: SHARE_DESTINATION_REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: undefined,
                permissions: [CONST.REPORT.PERMISSIONS.READ, CONST.REPORT.PERMISSIONS.WRITE],
            });
            await Onyx.set(ONYXKEYS.TASK, {title: TASK_TITLE, shareDestination: SHARE_DESTINATION_REPORT_ID});
            await Onyx.set(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, storedQuickAction);
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(() => {
        createTaskAndNavigateSpy.mockRestore();
    });

    it('creates the task with the stored quick action', async () => {
        // Given the confirmation page of a task with a title and a share destination, and a saved quick action
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator>
                        <Stack.Screen
                            name={SCREENS.NEW_TASK.DYNAMIC_ROOT}
                            component={DynamicNewTaskPage}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user confirms the task
        const confirmButton = screen.getAllByText(TestHelper.translateLocal('newTaskPage.confirmTask')).at(-1);
        if (!confirmButton) {
            throw new Error('Expected the Confirm task button');
        }
        fireEvent.press(confirmButton);
        await waitForBatchedUpdatesWithAct();

        // Then the stored quick action reaches the task creation, so a failed request restores it instead of replacing it with an empty one
        expect(createTaskAndNavigateSpy).toHaveBeenCalledTimes(1);
        expect(createTaskAndNavigateSpy).toHaveBeenCalledWith(expect.objectContaining({title: TASK_TITLE, quickAction: storedQuickAction}));
    });
});
