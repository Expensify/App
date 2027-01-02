/** Covers how the distance rates settings page groups its rows and when it offers the weekdays only toggle. */
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';

import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type {SettingsNavigatorParamList} from '@navigation/types';

import PolicyDistanceRatesSettingsPage from '@pages/workspace/distanceRates/PolicyDistanceRatesSettingsPage';

import * as DistanceRateActions from '@userActions/Policy/DistanceRate';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Beta, Policy} from '@src/types/onyx';
import type {CommuterExclusions} from '@src/types/onyx/Policy';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

TestHelper.setupGlobalFetchMock();

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();
const POLICY_ID = 'commuterSettingsWorkspace';

// The switch is labelled with the row's title followed by its subtitle
const weekdaysOnlySwitchName = () => new RegExp(`^${TestHelper.translateLocal('workspace.distanceRates.commuterExclusions.weekdaysOnly.title')}`);

function buildPolicy(commuterExclusions?: CommuterExclusions): Policy {
    return createMock<Policy>({
        ...LHNTestUtils.getFakePolicy(POLICY_ID),
        type: CONST.POLICY.TYPE.CORPORATE,
        role: CONST.POLICY.ROLE.ADMIN,
        outputCurrency: CONST.CURRENCY.USD,
        areDistanceRatesEnabled: true,
        customUnits: {
            distance: {
                customUnitID: 'distance',
                name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                rates: {},
            },
        },
        commuterExclusions,
    });
}

async function renderSettingsPage(policy: Policy, betas: Beta[]) {
    await TestHelper.signInWithTestUser();
    await act(async () => {
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        await Onyx.set(ONYXKEYS.BETAS, betas);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
    });

    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider, HTMLEngineProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer>
                        <Stack.Navigator initialRouteName={SCREENS.WORKSPACE.DISTANCE_RATES_SETTINGS}>
                            <Stack.Screen
                                name={SCREENS.WORKSPACE.DISTANCE_RATES_SETTINGS}
                                component={PolicyDistanceRatesSettingsPage}
                                initialParams={{policyID: POLICY_ID}}
                            />
                        </Stack.Navigator>
                    </NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
}

beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
});

afterEach(async () => {
    await act(async () => {
        await Onyx.clear();
    });
    jest.restoreAllMocks();
});

describe('PolicyDistanceRatesSettingsPage', () => {
    it('groups the rows under general, commuter exclusion and tax reclamation headers', async () => {
        // Given an admin of a workspace on the commuter exclusions beta that excludes the usual commute
        await renderSettingsPage(buildPolicy({method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE}), [CONST.BETAS.COMMUTER_EXCLUSIONS]);

        // When the settings page renders
        // Then each group of rows has its own header, and the weekdays only toggle sits with the commute settings
        expect(await screen.findByRole(CONST.ROLE.HEADING, {name: TestHelper.translateLocal('common.general')})).toBeOnTheScreen();
        expect(screen.getByRole(CONST.ROLE.HEADING, {name: TestHelper.translateLocal('workspace.distanceRates.commuterExclusionSection')})).toBeOnTheScreen();
        expect(screen.getByRole(CONST.ROLE.HEADING, {name: TestHelper.translateLocal('workspace.distanceRates.taxReclamationSection')})).toBeOnTheScreen();
        expect(screen.getByRole(CONST.ROLE.SWITCH, {name: weekdaysOnlySwitchName()})).toBeOnTheScreen();
    });

    it.each([
        ['a fixed distance', {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE, fixedDistance: 5, fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES}],
        ['nothing', undefined],
    ])('does not offer the weekdays only toggle when the workspace excludes %s', async (_caseName, commuterExclusions) => {
        // Given a workspace on the commuter exclusions beta that doesn't exclude the usual commute
        await renderSettingsPage(buildPolicy(commuterExclusions), [CONST.BETAS.COMMUTER_EXCLUSIONS]);

        // When the settings page renders
        await screen.findByText(TestHelper.translateLocal('workspace.distanceRates.commuterExclusions.title'));

        // Then the toggle is hidden, because only the usual commute exclusion depends on the day of the week
        expect(screen.queryByText(TestHelper.translateLocal('workspace.distanceRates.commuterExclusions.weekdaysOnly.title'))).not.toBeOnTheScreen();
    });

    it('hides the commuter exclusion section from workspaces off the beta', async () => {
        // Given a workspace that excludes the usual commute but isn't on the commuter exclusions beta
        await renderSettingsPage(buildPolicy({method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE}), []);

        // When the settings page renders
        await screen.findByRole(CONST.ROLE.HEADING, {name: TestHelper.translateLocal('common.general')});

        // Then the whole section is gone, header included, while the other sections stay
        expect(screen.queryByText(TestHelper.translateLocal('workspace.distanceRates.commuterExclusionSection'))).not.toBeOnTheScreen();
        expect(screen.queryByText(TestHelper.translateLocal('workspace.distanceRates.commuterExclusions.title'))).not.toBeOnTheScreen();
        expect(screen.getByRole(CONST.ROLE.HEADING, {name: TestHelper.translateLocal('workspace.distanceRates.taxReclamationSection')})).toBeOnTheScreen();
    });

    it('turns weekdays only on through the workspace action', async () => {
        // Given a workspace that excludes the usual commute every day
        const setWeekdaysOnly = jest.spyOn(DistanceRateActions, 'setPolicyCommuterExclusionsWeekdaysOnly').mockImplementation(() => {});
        await renderSettingsPage(buildPolicy({method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE}), [CONST.BETAS.COMMUTER_EXCLUSIONS]);

        // When the admin turns on the weekdays only toggle
        fireEvent.press(await screen.findByRole(CONST.ROLE.SWITCH, {name: weekdaysOnlySwitchName()}));

        // Then the page asks for the setting to be turned on, passing the current value so a failure can restore it
        await waitFor(() => {
            expect(setWeekdaysOnly).toHaveBeenCalledWith(POLICY_ID, true, undefined);
        });
    });
});
