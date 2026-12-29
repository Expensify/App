import {act, cleanup, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Debug from '@libs/actions/Debug';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {DebugParamList} from '@libs/Navigation/types';

import DebugDetails from '@pages/Debug/DebugDetails';
import DebugTransactionViolationPage from '@pages/Debug/TransactionViolation/DebugTransactionViolationPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const Stack = createPlatformStackNavigator<DebugParamList>();

describe('DebugTransactionViolationPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        cleanup();
        jest.restoreAllMocks();
        await Onyx.clear();
    });

    it('keeps a rejected edit from affecting a replacement violation at the same index', async () => {
        // Given the editor stays open while Onyx can replace the first violation
        const transactionID = '123';
        const key = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}` as const;
        const violation = {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.MISSING_COMMENT};
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        await Onyx.set(key, [violation]);
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <PortalProvider>
                    <NavigationContainer>
                        <Stack.Navigator>
                            <Stack.Screen
                                name={SCREENS.DEBUG.TRANSACTION_VIOLATION}
                                component={DebugTransactionViolationPage}
                                initialParams={{transactionID, index: '0'}}
                            />
                        </Stack.Navigator>
                    </NavigationContainer>
                </PortalProvider>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When Details submits a legacy string that passed the boolean field's text check
        const save = jest.spyOn(Debug, 'setDebugData');
        fireEvent(screen.UNSAFE_getByType(DebugDetails), 'save', {...violation, showInReview: 'true'});
        const error = 'Invalid value - Expected: Transaction Violation';
        expect(await screen.findByText(error)).toBeOnTheScreen();
        expect(save).not.toHaveBeenCalled();
        expect(await Onyx.get(key)).toEqual([violation]);

        // Then the new violation at the same index should be editable without the previous error
        await act(async () => {
            await Onyx.set(key, [{...violation, name: CONST.VIOLATIONS.MISSING_CATEGORY}]);
        });
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByTestId('DebugTransactionViolationPage')).toBeOnTheScreen();
        expect(screen.queryByText(error)).toBeNull();
    });
});
