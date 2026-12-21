import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import DatePicker from '@components/DatePicker';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type {ChronosScheduleOOONavigatorParamList} from '@navigation/types';

import ChronosScheduleOOOPage from '@pages/ChronosScheduleOOOPage';

import {addComment} from '@userActions/Report';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@userActions/Report', () => ({
    addComment: jest.fn(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    dismissModal: jest.fn(),
}));

jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/HeaderWithBackButton', () => jest.fn(() => null));

const Stack = createPlatformStackNavigator<ChronosScheduleOOONavigatorParamList>();

function renderPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={SCREENS.CHRONOS_SCHEDULE_OOO_ROOT}>
                        <Stack.Screen
                            name={SCREENS.CHRONOS_SCHEDULE_OOO_ROOT}
                            component={ChronosScheduleOOOPage}
                            initialParams={{reportID: '1'}}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
}

describe('ChronosScheduleOOOPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return IntlStore.load(CONST.LOCALES.EN);
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('does not schedule the OOO when the working percentage is empty', async () => {
        // Given the schedule OOO form with no working percentage. Chronos replies to an OOO command without one by
        // asking for it in a follow-up message, which the form can't answer.
        renderPage();
        await waitForBatchedUpdatesWithAct();
        const [startDatePicker] = screen.UNSAFE_getAllByType(DatePicker);
        fireEvent(startDatePicker, 'inputChange', '2026-12-24');
        await waitForBatchedUpdatesWithAct();

        // When the user submits it with a start date, so the percentage is the only thing missing
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: translateLocal('chronos.scheduleOOO')}));
        await waitForBatchedUpdatesWithAct();

        // Then the form asks for the percentage instead of sending the command
        expect(screen.getByText(translateLocal('chronos.workingPercentageRequired'))).toBeOnTheScreen();
        expect(addComment).not.toHaveBeenCalled();
    });
});
