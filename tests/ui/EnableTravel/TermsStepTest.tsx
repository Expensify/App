import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import TermsStep from '@pages/Travel/EnableTravel/subPages/TermsStep';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/RenderHTML', () => () => null);

const BACKEND_ERROR_MESSAGE = 'Message sent by the backend';

const Stack = createPlatformStackNavigator();

function TermsStepScreen() {
    return (
        <TermsStep
            isEditing={false}
            onNext={jest.fn()}
            onMove={jest.fn()}
            policy={undefined}
            policyID="policy-1"
            resolvedDomain="example.com"
        />
    );
}

function renderStep() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <NavigationContainer>
                <Stack.Navigator>
                    <Stack.Screen
                        name="TermsStepScreen"
                        component={TermsStepScreen}
                    />
                </Stack.Navigator>
            </NavigationContainer>
        </ComposeProviders>,
    );
}

async function setProvisioningError(error: string) {
    await act(async () => {
        await Onyx.merge(ONYXKEYS.TRAVEL_PROVISIONING, {error, errors: {backendError: BACKEND_ERROR_MESSAGE}});
    });
}

describe('TermsStep', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return IntlStore.load(CONST.LOCALES.EN);
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('shows the translated message when a travel admin is required', async () => {
        await setProvisioningError(CONST.TRAVEL.PROVISIONING.ERROR_TRAVEL_ADMIN_REQUIRED);
        renderStep();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText(TestHelper.translateLocal('travel.travelAdminRequired'))).toBeTruthy();
        expect(screen.queryByText(BACKEND_ERROR_MESSAGE)).toBeNull();
    });

    it('shows the backend message for other provisioning errors', async () => {
        await setProvisioningError('missingWorkspaceAddress');
        renderStep();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText(BACKEND_ERROR_MESSAGE)).toBeTruthy();
        expect(screen.queryByText(TestHelper.translateLocal('travel.travelAdminRequired'))).toBeNull();
    });
});
