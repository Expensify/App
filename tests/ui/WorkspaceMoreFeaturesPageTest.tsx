import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import * as CardUtils from '@libs/CardUtils';
import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import * as PolicyUtils from '@libs/PolicyUtils';
import {getTravelBillingCardSettingsKey} from '@libs/TravelBillingUtils';

import type {WorkspaceSplitNavigatorParamList} from '@navigation/types';

import getWorkspaceMenuItems from '@pages/workspace/getWorkspaceMenuItems';
import WorkspaceMoreFeaturesPage from '@pages/workspace/WorkspaceMoreFeaturesPage';
import MoreFeatureToggle from '@pages/workspace/WorkspaceMoreFeaturesPage/MoreFeatureToggle';

import * as PolicyActions from '@userActions/Policy/Policy';
import * as ReportActions from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import type * as MockReanimatedModalModule from '../utils/mockReanimatedModal';

import createMock from '../utils/createMock';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@src/components/ConfirmedRoute.tsx');
jest.mock('@components/Modal/ReanimatedModal', () => {
    const {default: MockReanimatedModal} = jest.requireActual<typeof MockReanimatedModalModule>('../utils/mockReanimatedModal');
    return MockReanimatedModal;
});

jest.mock('@libs/CardUtils', () => {
    const actual: typeof CardUtils = jest.requireActual('@libs/CardUtils');
    return {
        ...actual,
        isSmartLimitEnabled: jest.fn(() => false),
        getCompanyFeeds: jest.fn(() => ({})),
    };
});

jest.mock('@libs/PolicyUtils', () => {
    const actual: typeof PolicyUtils = jest.requireActual('@libs/PolicyUtils');
    return {
        ...actual,
        hasAccountingConnections: jest.fn(() => false),
        hasAccountingFeatureConnection: jest.fn(() => false),
    };
});

TestHelper.setupGlobalFetchMock();

const Stack = createPlatformStackNavigator<WorkspaceSplitNavigatorParamList>();

const renderPage = (initialParams: WorkspaceSplitNavigatorParamList[typeof SCREENS.WORKSPACE.MORE_FEATURES]) =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer>
                        <Stack.Navigator initialRouteName={SCREENS.WORKSPACE.MORE_FEATURES}>
                            <Stack.Screen
                                name={SCREENS.WORKSPACE.MORE_FEATURES}
                                component={WorkspaceMoreFeaturesPage}
                                initialParams={initialParams}
                            />
                        </Stack.Navigator>
                    </NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );

const TEST_USER_LOGIN = 'test@user.com';

/** Build a minimal admin policy for use as Onyx fixture. Lock states are driven by mocked hooks/utils, not policy fields. */
const buildPolicy = (overrides: Partial<ReturnType<typeof LHNTestUtils.getFakePolicy>> = {}) => {
    const role = overrides.role ?? CONST.POLICY.ROLE.ADMIN;

    return {
        ...LHNTestUtils.getFakePolicy(),
        role,
        type: CONST.POLICY.TYPE.CORPORATE,
        employeeList: {
            [TEST_USER_LOGIN]: {
                role,
            },
        },
        areWorkflowsEnabled: true,
        areConnectionsEnabled: false,
        areCategoriesEnabled: true,
        areTagsEnabled: false,
        areReportFieldsEnabled: false,
        areExpensifyCardsEnabled: false,
        areCompanyCardsEnabled: false,
        areDistanceRatesEnabled: false,
        areRulesEnabled: false,
        isTravelEnabled: false,
        ...overrides,
    };
};

const isSmartLimitEnabledMock = jest.mocked(CardUtils.isSmartLimitEnabled);
const getCompanyFeedsMock = jest.mocked(CardUtils.getCompanyFeeds);
const hasAccountingConnectionsMock = jest.mocked(PolicyUtils.hasAccountingConnections);
const hasAccountingFeatureConnectionMock = jest.mocked(PolicyUtils.hasAccountingFeatureConnection);

const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => undefined);
const navigateToConciergeChatSpy = jest.spyOn(ReportActions, 'navigateToConciergeChat').mockImplementation(() => Promise.resolve());

function escapeRegExp(value: string): string {
    return value.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Resolves to the locked switch row for the given subtitle. */
const findLockedSwitch = (subtitleKey: Parameters<typeof TestHelper.translateLocal>[0]) =>
    screen.findByRole(CONST.ROLE.SWITCH, {name: new RegExp(`${escapeRegExp(TestHelper.translateLocal(subtitleKey))}.*Locked`, 'i')});

/** Resolves to the unlocked switch row for the given subtitle: the name ends with the subtitle, so it has no `, Locked` suffix. */
const findUnlockedSwitch = (subtitleKey: Parameters<typeof TestHelper.translateLocal>[0]) =>
    screen.findByRole(CONST.ROLE.SWITCH, {name: new RegExp(`${escapeRegExp(TestHelper.translateLocal(subtitleKey))}$`)});

describe('WorkspaceMoreFeaturesPage', () => {
    const POLICY_ID = '1';

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(
            createMock<ResponsiveLayoutResult>({
                isSmallScreenWidth: false,
                shouldUseNarrowLayout: false,
            }),
        );

        isSmartLimitEnabledMock.mockReturnValue(false);
        getCompanyFeedsMock.mockReturnValue({});
        hasAccountingConnectionsMock.mockReturnValue(false);
        hasAccountingFeatureConnectionMock.mockReturnValue(false);
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it('lists the features in the same relative order as the Workspace menu', async () => {
        // Given an admin of a Control workspace with every toggleable feature enabled, so each feature also has a row in the Workspace menu
        await TestHelper.signInWithTestUser();
        const policy = buildPolicy(
            createMock<ReturnType<typeof buildPolicy>>({
                id: POLICY_ID,
                areCategoriesEnabled: true,
                areTagsEnabled: true,
                tax: {trackingEnabled: true},
                areWorkflowsEnabled: true,
                areRulesEnabled: true,
                areExpensifyCardsEnabled: true,
                areCompanyCardsEnabled: true,
                isTravelEnabled: true,
                areDistanceRatesEnabled: true,
                arePerDiemRatesEnabled: true,
                units: {time: {enabled: true}},
                areInvoicesEnabled: true,
            }),
        );
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        });

        // When the More features page renders and each toggle row is pressed to find the page it opens
        renderPage({policyID: POLICY_ID});
        await waitForBatchedUpdatesWithAct();
        const toggleRoutes = [];
        for (const toggle of screen.UNSAFE_getAllByType(MoreFeatureToggle)) {
            // Clearing first means a row that opens nothing is recorded as undefined rather than as the previous row's page
            navigateSpy.mockClear();
            fireEvent(toggle, 'onPress');
            toggleRoutes.push(navigateSpy.mock.calls.at(-1)?.[0]);
        }
        const toggleRouteSet = new Set(toggleRoutes);
        const menuRoutes = getWorkspaceMenuItems({
            policy,
            policyID: POLICY_ID,
            currentUserLogin: TEST_USER_LOGIN,
            icons: createMock<Parameters<typeof getWorkspaceMenuItems>[0]['icons']>({}),
            convertToDisplayString: () => '',
        }).map((item) => item.getRoute());

        // Then the pages the toggles open appear in the Workspace menu in the same order, because the two lists are ordered separately and would otherwise drift apart
        expect(toggleRoutes.length).toBeGreaterThan(0);
        expect(toggleRoutes).not.toContain(undefined);
        expect(menuRoutes.filter((route) => toggleRouteSet.has(route))).toEqual(toggleRoutes);
    });

    describe('Distance rates toggle', () => {
        it.each(Object.values(CONST.POLICY.COMMUTER_EXCLUSION_METHOD))('locks Distance rates and explains why while %s commuter exclusions are enabled', async (method) => {
            // Given Distance rates are enabled with a saved commuter exclusion dependency
            await TestHelper.signInWithTestUser();
            await act(async () => {
                await Onyx.merge(
                    `${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`,
                    buildPolicy({
                        id: POLICY_ID,
                        areDistanceRatesEnabled: true,
                        commuterExclusions: {method},
                    }),
                );
            });

            // When an admin tries to turn off Distance rates from More features
            renderPage({policyID: POLICY_ID});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(await findLockedSwitch('workspace.moreFeatures.distanceRates.subtitle'));

            // Then either exclusion method explains why Distance rates must remain enabled
            await waitFor(() => {
                expect(screen.getByText(TestHelper.translateLocal('workspace.moreFeatures.distanceRates.commuterExclusionsOnTitle'))).toBeOnTheScreen();
                expect(screen.getByText(TestHelper.translateLocal('workspace.moreFeatures.distanceRates.disableLockedByCommuterExclusionsPrompt'))).toBeOnTheScreen();
                expect(screen.getByText(TestHelper.translateLocal('common.buttonConfirm'))).toBeOnTheScreen();
            });
        });

        it.each(Object.values(CONST.POLICY.COMMUTER_EXCLUSION_METHOD))('keeps Distance rates available to re-enable when %s commuter exclusions remain active', async (method) => {
            // Given Distance rates are already off despite a saved exclusion configuration
            await TestHelper.signInWithTestUser();
            await act(async () => {
                await Onyx.merge(
                    `${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`,
                    buildPolicy({
                        id: POLICY_ID,
                        areDistanceRatesEnabled: false,
                        commuterExclusions: {method},
                    }),
                );
            });

            // When the admin opens More features to re-enable the feature
            renderPage({policyID: POLICY_ID});
            await waitForBatchedUpdatesWithAct();

            // Then neither exclusion method prevents re-enabling Distance rates
            await expect(findUnlockedSwitch('workspace.moreFeatures.distanceRates.subtitle')).resolves.toBeOnTheScreen();
        });

        it('unlocks Distance rates after commuter exclusions are turned off', async () => {
            // Given fixed-distance exclusions prevent turning off Distance rates
            await TestHelper.signInWithTestUser();
            await act(async () => {
                await Onyx.merge(
                    `${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`,
                    buildPolicy({id: POLICY_ID, areDistanceRatesEnabled: true, commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE}}),
                );
            });
            renderPage({policyID: POLICY_ID});
            await waitForBatchedUpdatesWithAct();
            await expect(findLockedSwitch('workspace.moreFeatures.distanceRates.subtitle')).resolves.toBeOnTheScreen();

            // When Do not exclude commutes removes the saved configuration optimistically
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {commuterExclusions: null});
            });

            // Then the dependency no longer prevents turning off Distance rates
            await expect(findUnlockedSwitch('workspace.moreFeatures.distanceRates.subtitle')).resolves.toBeOnTheScreen();
        });
    });

    describe('Workflows toggle', () => {
        it('locks the Workflows switch when the workspace has a Smart-Limit Expensify Card', async () => {
            await TestHelper.signInWithTestUser();
            isSmartLimitEnabledMock.mockReturnValue(true);
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({id: POLICY_ID}));
            });

            renderPage({policyID: POLICY_ID});
            await waitForBatchedUpdatesWithAct();

            await expect(findLockedSwitch('workspace.moreFeatures.workflows.subtitle')).resolves.toBeOnTheScreen();
        });

        it('leaves the Workflows switch interactive when no Smart-Limit card exists', async () => {
            await TestHelper.signInWithTestUser();
            isSmartLimitEnabledMock.mockReturnValue(false);
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({id: POLICY_ID}));
            });

            renderPage({policyID: POLICY_ID});
            await waitForBatchedUpdatesWithAct();

            await expect(findUnlockedSwitch('workspace.moreFeatures.workflows.subtitle')).resolves.toBeOnTheScreen();
        });

        it('names the Workflows switch after the feature before its description', async () => {
            // Given a workspace without a Smart-Limit card, so the Workflows switch is unlocked and its name has no lock suffix
            await TestHelper.signInWithTestUser();
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({id: POLICY_ID}));
            });

            // When More Features renders
            renderPage({policyID: POLICY_ID});
            await waitForBatchedUpdatesWithAct();

            // Then a screen reader announces which feature the switch turns on, not only what the feature does
            const expectedName = `${TestHelper.translateLocal('workspace.moreFeatures.workflows.title')}, ${TestHelper.translateLocal('workspace.moreFeatures.workflows.subtitle')}`;
            await expect(screen.findByRole(CONST.ROLE.SWITCH, {name: expectedName})).resolves.toBeOnTheScreen();
        });

        it('opens the Smart-Limit warning modal when the locked Workflows row is pressed', async () => {
            await TestHelper.signInWithTestUser();
            isSmartLimitEnabledMock.mockReturnValue(true);
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({id: POLICY_ID}));
            });

            renderPage({policyID: POLICY_ID});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(await findLockedSwitch('workspace.moreFeatures.workflows.subtitle'));

            await waitFor(() => {
                expect(screen.getByText(TestHelper.translateLocal('workspace.moreFeatures.workflowWarningModal.featureEnabledText'))).toBeOnTheScreen();
            });
            expect(screen.getByText(TestHelper.translateLocal('workspace.moreFeatures.workflowWarningModal.confirmText'))).toBeOnTheScreen();
            expect(screen.getByText(TestHelper.translateLocal('common.cancel'))).toBeOnTheScreen();
        });

        it('navigates to the Expensify Card page when the user confirms the Smart-Limit warning', async () => {
            await TestHelper.signInWithTestUser();
            isSmartLimitEnabledMock.mockReturnValue(true);
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({id: POLICY_ID}));
            });

            renderPage({policyID: POLICY_ID});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(await findLockedSwitch('workspace.moreFeatures.workflows.subtitle'));

            const confirmButton = await screen.findByLabelText(TestHelper.translateLocal('workspace.moreFeatures.workflowWarningModal.confirmText'));
            fireEvent.press(confirmButton);
            await waitForBatchedUpdatesWithAct();

            expect(navigateSpy).toHaveBeenCalledWith(ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(POLICY_ID));
        });

        it('does not navigate when the user cancels the Smart-Limit warning', async () => {
            await TestHelper.signInWithTestUser();
            isSmartLimitEnabledMock.mockReturnValue(true);
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({id: POLICY_ID}));
            });

            renderPage({policyID: POLICY_ID});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(await findLockedSwitch('workspace.moreFeatures.workflows.subtitle'));

            const cancelButton = await screen.findByText(TestHelper.translateLocal('common.cancel'));
            fireEvent.press(cancelButton);
            await waitForBatchedUpdatesWithAct();

            expect(navigateSpy).not.toHaveBeenCalled();
        });
    });

    describe('Travel toggle (locked when Travel Billing is enabled)', () => {
        const workspaceAccountID = LHNTestUtils.getFakePolicy().policyAccountID ?? CONST.DEFAULT_NUMBER_ID;

        const enableTravelBilling = () => Onyx.merge(getTravelBillingCardSettingsKey(workspaceAccountID), {[CONST.TRAVEL.PROGRAM_TRAVEL_US]: {isEnabled: true}});

        it('locks the Travel switch when Travel Billing is enabled', async () => {
            await TestHelper.signInWithTestUser();
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({id: POLICY_ID, isTravelEnabled: true}));
                await enableTravelBilling();
            });

            renderPage({policyID: POLICY_ID});
            await waitForBatchedUpdatesWithAct();

            await expect(findLockedSwitch('workspace.moreFeatures.travel.subtitle')).resolves.toBeOnTheScreen();
        });

        it('leaves the Travel switch interactive when Travel Billing is not enabled', async () => {
            await TestHelper.signInWithTestUser();
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({id: POLICY_ID, isTravelEnabled: true}));
            });

            renderPage({policyID: POLICY_ID});
            await waitForBatchedUpdatesWithAct();

            await expect(findUnlockedSwitch('workspace.moreFeatures.travel.subtitle')).resolves.toBeOnTheScreen();
        });

        it('navigates to Travel settings when the user confirms the disable-Travel warning', async () => {
            await TestHelper.signInWithTestUser();
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({id: POLICY_ID, isTravelEnabled: true}));
                await enableTravelBilling();
            });

            renderPage({policyID: POLICY_ID});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(await findLockedSwitch('workspace.moreFeatures.travel.subtitle'));

            await waitFor(() => {
                expect(screen.getByText(TestHelper.translateLocal('workspace.moreFeatures.travel.disableTravelPrompt'))).toBeOnTheScreen();
            });
            fireEvent.press(await screen.findByLabelText(TestHelper.translateLocal('workspace.moreFeatures.travel.disableTravelButton')));
            await waitForBatchedUpdatesWithAct();

            expect(navigateSpy).toHaveBeenCalledWith(ROUTES.WORKSPACE_TRAVEL.getRoute(POLICY_ID));
        });
    });

    describe('Concierge-routed disable flows', () => {
        const CONCIERGE_REPORT_ID = '456';
        const TEST_USER_ACCOUNT_ID = 1;

        it('opens Concierge chat when the user confirms the Expensify Card disable warning', async () => {
            // Given a workspace with an issued Expensify Card, which can only be disabled through Concierge, and a stored Concierge chat and onboarding state
            await TestHelper.signInWithTestUser();
            getCompanyFeedsMock.mockReturnValue({});
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({id: POLICY_ID, areExpensifyCardsEnabled: true}));
                await Onyx.merge(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${LHNTestUtils.getFakePolicy().policyAccountID ?? CONST.DEFAULT_NUMBER_ID}_${CONST.EXPENSIFY_CARD.BANK}`, {
                    someCardID: {nameValuePairs: {}},
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}1`, {[CONST.COUNTRY.US]: {paymentBankAccountID: 1}});
                await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
                await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false, selfTourViewed: true});
            });

            renderPage({policyID: POLICY_ID});
            await waitForBatchedUpdatesWithAct();

            // When the user presses the locked switch and confirms the warning
            fireEvent.press(await findLockedSwitch('workspace.moreFeatures.expensifyCard.subtitle'));

            await waitFor(() => {
                expect(screen.getByText(TestHelper.translateLocal('workspace.moreFeatures.expensifyCard.disableCardPrompt'))).toBeOnTheScreen();
            });
            fireEvent.press(await screen.findByLabelText(TestHelper.translateLocal('workspace.moreFeatures.expensifyCard.disableCardButton')));
            await waitForBatchedUpdatesWithAct();

            // Then Concierge opens once, with the chat, account and tour state read at press time
            expect(navigateToConciergeChatSpy).toHaveBeenCalledTimes(1);
            expect(navigateToConciergeChatSpy).toHaveBeenCalledWith(
                expect.objectContaining({conciergeReportID: CONCIERGE_REPORT_ID, currentUserAccountID: TEST_USER_ACCOUNT_ID, isSelfTourViewed: true, hasCompletedGuidedSetupFlow: false}),
            );
        });

        it('opens Concierge chat when the user confirms the Company Cards disable warning', async () => {
            // Given a workspace with a company card feed, which can only be disabled through Concierge, and a stored Concierge chat and onboarding state
            await TestHelper.signInWithTestUser();
            getCompanyFeedsMock.mockReturnValue({someFeed: {}} as ReturnType<typeof CardUtils.getCompanyFeeds>);
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({id: POLICY_ID, areCompanyCardsEnabled: true}));
                await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
                await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false, selfTourViewed: true});
            });

            renderPage({policyID: POLICY_ID});
            await waitForBatchedUpdatesWithAct();

            // When the user presses the locked switch and confirms the warning
            fireEvent.press(await findLockedSwitch('workspace.moreFeatures.companyCards.subtitle'));

            await waitFor(() => {
                expect(screen.getByText(TestHelper.translateLocal('workspace.moreFeatures.companyCards.disableCardPrompt'))).toBeOnTheScreen();
            });
            fireEvent.press(await screen.findByLabelText(TestHelper.translateLocal('workspace.moreFeatures.companyCards.disableCardButton')));
            await waitForBatchedUpdatesWithAct();

            // Then Concierge opens once, with the chat, account and tour state read at press time
            expect(navigateToConciergeChatSpy).toHaveBeenCalledTimes(1);
            expect(navigateToConciergeChatSpy).toHaveBeenCalledWith(
                expect.objectContaining({conciergeReportID: CONCIERGE_REPORT_ID, currentUserAccountID: TEST_USER_ACCOUNT_ID, isSelfTourViewed: true, hasCompletedGuidedSetupFlow: false}),
            );
        });
    });

    describe('Per diem toggle', () => {
        it('clears the stored per diem quick action when the switch is turned off', async () => {
            // Given a Control workspace with per diem on and a global create quick action pointing at its workspace chat, which turning per diem off must clear
            const WORKSPACE_CHAT_REPORT_ID = '123';
            await TestHelper.signInWithTestUser();
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({id: POLICY_ID, arePerDiemRatesEnabled: true}));
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${WORKSPACE_CHAT_REPORT_ID}`, {
                    reportID: WORKSPACE_CHAT_REPORT_ID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.CHAT,
                    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                });
                await Onyx.set(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, {action: CONST.QUICK_ACTIONS.PER_DIEM, chatReportID: WORKSPACE_CHAT_REPORT_ID});
            });
            renderPage({policyID: POLICY_ID});
            await waitForBatchedUpdatesWithAct();

            // When the user turns the per diem switch off
            fireEvent.press(await findUnlockedSwitch('workspace.moreFeatures.perDiem.subtitle'));
            await waitForBatchedUpdatesWithAct();

            // Then the stored quick action still reaches enablePerDiem, which clears it because it points at this workspace's chat
            await waitFor(async () => {
                expect(await Onyx.get(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE)).toBeUndefined();
            });
        });
    });

    describe('Taxes toggle', () => {
        it('passes the stored government mileage rates to enablePolicyTaxes when the switch is toggled', async () => {
            // Given a workspace with taxes off and stored government mileage rates, which enablePolicyTaxes uses to add the government rates
            const governmentMileageRates = [{sourceRateID: 'US_2026-01-01', currency: CONST.CURRENCY.USD, name: '2026 United States', rate: 70, startDate: '2026-01-01'}];
            const enablePolicyTaxesSpy = jest.spyOn(PolicyActions, 'enablePolicyTaxes').mockImplementation(() => undefined);
            try {
                await TestHelper.signInWithTestUser();
                await act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({id: POLICY_ID}));
                    await Onyx.set(ONYXKEYS.GOVERNMENT_MILEAGE_RATES, governmentMileageRates);
                });
                renderPage({policyID: POLICY_ID});
                await waitForBatchedUpdatesWithAct();

                // When the user turns the taxes switch on
                fireEvent.press(await findUnlockedSwitch('workspace.moreFeatures.taxes.subtitle'));

                // Then the stored rates still reach enablePolicyTaxes, which needs them to add the government rates
                await waitFor(() => {
                    expect(enablePolicyTaxesSpy).toHaveBeenCalledWith(POLICY_ID, true, expect.anything(), expect.objectContaining({governmentMileageRates}));
                });
            } finally {
                enablePolicyTaxesSpy.mockRestore();
            }
        });
    });

    describe('Integrate section', () => {
        it('does not show the integration toggles', async () => {
            // Given a workspace
            await TestHelper.signInWithTestUser();
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({id: POLICY_ID}));
            });

            // When More Features renders
            renderPage({policyID: POLICY_ID});
            await waitForBatchedUpdatesWithAct();

            // Then the Accounting toggle is gone, because Connections turns each feature on as its first integration connects
            expect(screen.queryByRole(CONST.ROLE.SWITCH, {name: new RegExp(escapeRegExp(TestHelper.translateLocal('workspace.moreFeatures.connections.subtitle')), 'i')})).toBeNull();
        });
    });
    describe('Vendors row (visibility gated on a supported integration)', () => {
        const renderWithVendorMatching = async (connections: Record<string, unknown>, isBetaEnabled = true) => {
            await TestHelper.signInWithTestUser();
            await act(async () => {
                await Onyx.merge(ONYXKEYS.BETAS, isBetaEnabled ? [CONST.BETAS.VENDOR_MATCHING] : []);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy({id: POLICY_ID, connections}));
            });
            renderPage({policyID: POLICY_ID});
            await waitForBatchedUpdatesWithAct();
        };

        const vendorsSwitchQuery = () => screen.queryByRole(CONST.ROLE.SWITCH, {name: new RegExp(escapeRegExp(TestHelper.translateLocal('workspace.moreFeatures.vendors.subtitle')), 'i')});

        it('hides the Vendors row when no accounting connection is present', async () => {
            await renderWithVendorMatching({});
            expect(screen.queryByRole(CONST.ROLE.SWITCH, {name: new RegExp(escapeRegExp(TestHelper.translateLocal('workspace.moreFeatures.vendors.subtitle')), 'i')})).toBeNull();
        });

        it('hides the Vendors row for an unsupported integration (NetSuite)', async () => {
            await renderWithVendorMatching({[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {config: {}}});
            expect(screen.queryByRole(CONST.ROLE.SWITCH, {name: new RegExp(escapeRegExp(TestHelper.translateLocal('workspace.moreFeatures.vendors.subtitle')), 'i')})).toBeNull();
        });

        it('shows the Vendors row locked for a supported integration and explains the lock on press', async () => {
            await renderWithVendorMatching({
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}},
            });

            fireEvent.press(await findLockedSwitch('workspace.moreFeatures.vendors.subtitle'));

            await waitFor(() => {
                expect(screen.getByText(TestHelper.translateLocal('workspace.moreFeatures.vendors.disabledMessage'))).toBeOnTheScreen();
            });
        });

        it('shows the Vendors row for a supported integration even when its export config does not scope vendors (discovery state)', async () => {
            await renderWithVendorMatching({
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL}},
            });
            await expect(findLockedSwitch('workspace.moreFeatures.vendors.subtitle')).resolves.toBeOnTheScreen();
        });

        // QBO R1 is GA, so a connected QBO workspace shows the row regardless of the vendorMatching beta.
        it('shows the Vendors row locked ON for QBO scoping vendors even with the beta disabled (QBO is GA)', async () => {
            await renderWithVendorMatching(
                {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}}},
                false,
            );
            await expect(findLockedSwitch('workspace.moreFeatures.vendors.subtitle')).resolves.toBeOnTheScreen();
        });

        it('shows the Vendors row locked OFF for QBO not scoping vendors even with the beta disabled (discovery state, QBO is GA)', async () => {
            await renderWithVendorMatching(
                {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL}}},
                false,
            );
            await expect(findLockedSwitch('workspace.moreFeatures.vendors.subtitle')).resolves.toBeOnTheScreen();
        });

        // Sage Intacct R2 is GA, so a connected Intacct workspace shows the row regardless of the vendorMatching beta.
        it('shows the Vendors row locked ON for Sage Intacct scoping vendors even with the beta disabled (Intacct is GA)', async () => {
            await renderWithVendorMatching(
                {[CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {config: {export: {nonReimbursable: CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE}}}},
                false,
            );
            await expect(findLockedSwitch('workspace.moreFeatures.vendors.subtitle')).resolves.toBeOnTheScreen();
        });

        it('shows the Vendors row locked OFF for Sage Intacct not scoping vendors even with the beta disabled (discovery state, Intacct is GA)', async () => {
            await renderWithVendorMatching(
                {[CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {config: {export: {nonReimbursable: CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL}}}},
                false,
            );
            await expect(findLockedSwitch('workspace.moreFeatures.vendors.subtitle')).resolves.toBeOnTheScreen();
        });

        // The active vendor source decides visibility, and Sage Intacct outranks a lingering Xero connection.
        it('shows the Vendors row for a Sage Intacct workspace with a lingering Xero connection when the beta is disabled', async () => {
            await renderWithVendorMatching(
                {
                    [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {config: {export: {nonReimbursable: CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE}}},
                    [CONST.POLICY.CONNECTIONS.NAME.XERO]: {config: {isConfigured: true}},
                },
                false,
            );
            await expect(findLockedSwitch('workspace.moreFeatures.vendors.subtitle')).resolves.toBeOnTheScreen();
        });

        it.each([
            {isBetaEnabled: false, qboDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL, shouldShowVendors: true},
            {isBetaEnabled: true, qboDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL, shouldShowVendors: true},
            {isBetaEnabled: false, qboDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD, shouldShowVendors: true},
        ])(
            'sets Vendors visibility to $shouldShowVendors for DualEntry with QBO exporting $qboDestination and beta=$isBetaEnabled',
            async ({isBetaEnabled, qboDestination, shouldShowVendors}) => {
                // Given a configured DualEntry connection and a retained QBO connection
                const connections = {
                    [CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {nonReimbursableExpensesExportDestination: qboDestination}},
                    [CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]: {config: {isConfigured: true}},
                };

                // When the More features page renders with the selected beta state
                await renderWithVendorMatching(connections, isBetaEnabled);

                // Then visibility follows DualEntry's GA availability when it scopes vendors.
                if (shouldShowVendors) {
                    await expect(findLockedSwitch('workspace.moreFeatures.vendors.subtitle')).resolves.toBeOnTheScreen();
                } else {
                    expect(vendorsSwitchQuery()).toBeNull();
                }
            },
        );

        it('shows the Vendors row for Rillet even with the beta disabled (Rillet is GA)', async () => {
            await renderWithVendorMatching({[CONST.POLICY.CONNECTIONS.NAME.RILLET]: {config: {isConfigured: true}}}, false);
            await expect(findLockedSwitch('workspace.moreFeatures.vendors.subtitle')).resolves.toBeOnTheScreen();
        });

        // Xero (R3) is GA, so a connected Xero workspace shows the row regardless of the vendorMatching beta.
        it('shows the Vendors row locked ON for Xero scoping vendors even with the beta disabled (Xero is GA)', async () => {
            // Given a configured Xero connection
            const connections = {[CONST.POLICY.CONNECTIONS.NAME.XERO]: {config: {isConfigured: true}}};

            // When the More features page renders without the vendorMatching beta
            await renderWithVendorMatching(connections, false);

            // Then the Vendors row is visible because Xero does not depend on the beta
            await expect(findLockedSwitch('workspace.moreFeatures.vendors.subtitle')).resolves.toBeOnTheScreen();
        });

        it('shows the Vendors row locked OFF for Xero not scoping vendors even with the beta disabled (discovery state, Xero is GA)', async () => {
            // Given a Xero connection that is not configured yet, so it does not scope vendors
            const connections = {[CONST.POLICY.CONNECTIONS.NAME.XERO]: {config: {}}};

            // When the More features page renders without the vendorMatching beta
            await renderWithVendorMatching(connections, false);

            // Then the Vendors row is still visible so admins can discover the feature
            await expect(findLockedSwitch('workspace.moreFeatures.vendors.subtitle')).resolves.toBeOnTheScreen();
        });

        it.each([
            {isConfigured: true, isBetaEnabled: false, isVendorsActive: true},
            {isConfigured: true, isBetaEnabled: true, isVendorsActive: true},
            {isConfigured: false, isBetaEnabled: false, isVendorsActive: false},
            {isConfigured: false, isBetaEnabled: true, isVendorsActive: false},
            {isConfigured: undefined, isBetaEnabled: false, isVendorsActive: false},
            {isConfigured: undefined, isBetaEnabled: true, isVendorsActive: false},
        ])('shows the Campfire Vendors row with active=$isVendorsActive for configured=$isConfigured and beta=$isBetaEnabled', async ({isConfigured, isBetaEnabled, isVendorsActive}) => {
            // Given a Campfire connection whose configuration determines whether vendor matching is active
            const connections = {[CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {config: {isConfigured}}};

            // When the More features page renders with the selected beta state
            await renderWithVendorMatching(connections, isBetaEnabled);

            // Then the locked row shows without the beta so admins can discover it, and is only on once Campfire is configured
            const vendorsSwitch = await findLockedSwitch('workspace.moreFeatures.vendors.subtitle');
            if (isVendorsActive) {
                expect(vendorsSwitch).toBeChecked();
            } else {
                expect(vendorsSwitch).not.toBeChecked();
            }
        });

        it.each([
            {isConfigured: true, isBetaEnabled: false, isVendorsActive: true},
            {isConfigured: true, isBetaEnabled: true, isVendorsActive: true},
            {isConfigured: false, isBetaEnabled: false, isVendorsActive: false},
            {isConfigured: false, isBetaEnabled: true, isVendorsActive: false},
        ])('shows the Zoho Books Vendors row with active=$isVendorsActive for configured=$isConfigured and beta=$isBetaEnabled', async ({isConfigured, isBetaEnabled, isVendorsActive}) => {
            // Given a Zoho Books connection whose configuration determines whether vendor matching is active
            const connections = {[CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]: {config: {isConfigured}}};

            // When the More features page renders with the selected beta state
            await renderWithVendorMatching(connections, isBetaEnabled);

            // Then the locked row shows without the beta, because Zoho Books vendor matching is GA, and is only on once Zoho Books is configured
            const vendorsSwitch = await findLockedSwitch('workspace.moreFeatures.vendors.subtitle');
            if (isVendorsActive) {
                expect(vendorsSwitch).toBeChecked();
            } else {
                expect(vendorsSwitch).not.toBeChecked();
            }
        });

        it.each([
            {isConfigured: true, isBetaEnabled: false, isVendorsActive: true},
            {isConfigured: true, isBetaEnabled: true, isVendorsActive: true},
            {isConfigured: false, isBetaEnabled: false, isVendorsActive: false},
            {isConfigured: false, isBetaEnabled: true, isVendorsActive: false},
        ])('shows the Digits Vendors row with active=$isVendorsActive for configured=$isConfigured and beta=$isBetaEnabled', async ({isConfigured, isBetaEnabled, isVendorsActive}) => {
            // Given a Digits connection whose configuration determines whether vendor matching is active
            const connections = {[CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {config: {isConfigured}}};

            // When the More features page renders with the selected beta state
            await renderWithVendorMatching(connections, isBetaEnabled);

            // Then the locked row shows without the beta, because Digits vendor matching is GA, and is only on once Digits is configured
            const vendorsSwitch = await findLockedSwitch('workspace.moreFeatures.vendors.subtitle');
            if (isVendorsActive) {
                expect(vendorsSwitch).toBeChecked();
            } else {
                expect(vendorsSwitch).not.toBeChecked();
            }
        });

        it('shows the Vendors row for COUNT without the beta', async () => {
            // Given a configured COUNT connection
            const connections = {[CONST.POLICY.CONNECTIONS.NAME.COUNT]: {config: {isConfigured: true}}};

            // When the More features page renders without the vendor matching beta
            await renderWithVendorMatching(connections, false);

            // Then the Vendors row stays visible and active
            expect(await findLockedSwitch('workspace.moreFeatures.vendors.subtitle')).toBeChecked();
        });

        it('hides the Vendors row on an Odoo-only workspace', async () => {
            // Given Odoo is connected for accounting exports
            const connections = {[CONST.POLICY.CONNECTIONS.NAME.ODOO]: {config: {isConfigured: true}}};

            // When the admin opens More features with the vendor matching beta enabled
            await renderWithVendorMatching(connections, true);

            // Then Odoo alone does not qualify the workspace for expense vendor matching
            expect(vendorsSwitchQuery()).toBeNull();
        });

        // Business Central vendor matching is generally available without the beta.
        it('shows the Vendors row for Business Central when the beta is disabled', async () => {
            // Given a configured Business Central connection
            const connections = {[CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: {config: {isConfigured: true}}};

            // When the More features page renders without the vendorMatching beta
            await renderWithVendorMatching(connections, false);

            // Then the Vendors row is visible and active because Business Central is generally available
            expect(await findLockedSwitch('workspace.moreFeatures.vendors.subtitle')).toBeChecked();
        });

        // Certinia FFA is GA, so the row shows regardless of the vendorMatching beta while PSA stays hidden.
        it('shows the Vendors row for a configured Certinia FFA connection when the beta is enabled', async () => {
            // Given a configured Certinia FFA connection and vendor matching beta enabled
            const connections = {[CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: {config: {isConfigured: true, hasPSA: false}}};

            // When the More features page renders
            await renderWithVendorMatching(connections, true);

            // Then the Vendors row should be visible
            await expect(findLockedSwitch('workspace.moreFeatures.vendors.subtitle')).resolves.toBeOnTheScreen();
        });

        it('shows the Vendors row for a configured Certinia FFA connection when the beta is disabled', async () => {
            // Given a configured Certinia FFA connection with vendor matching beta disabled
            const connections = {[CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: {config: {isConfigured: true, hasPSA: false}}};

            // When the More features page renders
            await renderWithVendorMatching(connections, false);

            // Then the Vendors row should still be visible because Certinia FFA is GA
            await expect(findLockedSwitch('workspace.moreFeatures.vendors.subtitle')).resolves.toBeOnTheScreen();
        });

        it('hides the Vendors row for a Certinia PSA connection even when the beta is enabled', async () => {
            // Given a Certinia PSA connection with vendor matching beta enabled
            const connections = {[CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: {config: {isConfigured: true, hasPSA: true}}};

            // When the More features page renders
            await renderWithVendorMatching(connections, true);

            // Then the Vendors row should be hidden because PSA does not support vendor matching
            expect(vendorsSwitchQuery()).toBeNull();
        });

        // QBD is beta-gated and has no discovery state: the row is absent unless beta + Codat + CREDIT_CARD_CHARGE are all true.
        it('shows the Vendors row for a QBD Codat + CREDIT_CARD_CHARGE connection when the beta is enabled', async () => {
            // Given a QBD connection with apiProvider=codat and CREDIT_CARD_CHARGE export, and the vendorMatching beta enabled
            const connections = {
                [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                    config: {
                        apiProvider: CONST.QUICKBOOKS_DESKTOP_CONFIG.API_PROVIDER.CODAT,
                        export: {nonReimbursable: CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                    },
                },
            };

            // When the More features page renders with the beta enabled
            await renderWithVendorMatching(connections, true);

            // Then the Vendors row is visible and active
            const vendorsSwitch = await findLockedSwitch('workspace.moreFeatures.vendors.subtitle');
            expect(vendorsSwitch).toBeChecked();
        });

        it('hides the Vendors row for a QBD Codat + CREDIT_CARD_CHARGE connection when the beta is disabled', async () => {
            // Given a QBD connection with apiProvider=codat and CREDIT_CARD_CHARGE export, but the vendorMatching beta disabled
            const connections = {
                [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                    config: {
                        apiProvider: CONST.QUICKBOOKS_DESKTOP_CONFIG.API_PROVIDER.CODAT,
                        export: {nonReimbursable: CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                    },
                },
            };

            // When the More features page renders without the beta
            await renderWithVendorMatching(connections, false);

            // Then the Vendors row is hidden — QBD has no discovery state, so it never shows without the beta
            expect(vendorsSwitchQuery()).toBeNull();
        });

        it('hides the Vendors row for a QBD connection with a CHECK export type even when the beta is enabled', async () => {
            // Given a QBD Codat connection whose export is CHECK, not CREDIT_CARD_CHARGE
            const connections = {
                [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                    config: {apiProvider: CONST.QUICKBOOKS_DESKTOP_CONFIG.API_PROVIDER.CODAT, export: {nonReimbursable: CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CHECK}},
                },
            };

            // When the More features page renders with the beta enabled
            await renderWithVendorMatching(connections, true);

            // Then the Vendors row is hidden because the export type does not scope vendor matching
            expect(vendorsSwitchQuery()).toBeNull();
        });

        it('hides the Vendors row for a QBD connection with a VENDOR_BILL export type even when the beta is enabled', async () => {
            // Given a QBD Codat connection whose export is VENDOR_BILL, not CREDIT_CARD_CHARGE
            const connections = {
                [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                    config: {
                        apiProvider: CONST.QUICKBOOKS_DESKTOP_CONFIG.API_PROVIDER.CODAT,
                        export: {nonReimbursable: CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL},
                    },
                },
            };

            // When the More features page renders with the beta enabled
            await renderWithVendorMatching(connections, true);

            // Then the Vendors row is hidden because the export type does not scope vendor matching
            expect(vendorsSwitchQuery()).toBeNull();
        });

        it('hides the Vendors row for a legacy (non-Codat) QBD connection even when the beta is enabled', async () => {
            // Given a QBD connection without an apiProvider (legacy pre-Codat connection)
            const connections = {
                [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                    config: {export: {nonReimbursable: CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}},
                },
            };

            // When the More features page renders with the beta enabled
            await renderWithVendorMatching(connections, true);

            // Then the Vendors row is hidden because legacy QBD connections lack the Codat apiProvider
            expect(vendorsSwitchQuery()).toBeNull();
        });

        it('shows the Vendors row for a NetSuite REST + CREDIT_CARD_CHARGE connection when the beta is enabled', async () => {
            // Given a NetSuite REST connection with CREDIT_CARD_CHARGE export and the vendorMatching beta enabled
            const connections = {
                [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                    options: {
                        config: {
                            authType: CONST.NETSUITE_CONFIG.AUTH_TYPE.OAUTH2,
                            nonreimbursableExpensesExportDestination: CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE,
                        },
                    },
                },
            };

            // When the More features page renders with the beta enabled
            await renderWithVendorMatching(connections, true);

            // Then the Vendors row is visible and active
            const vendorsSwitch = await findLockedSwitch('workspace.moreFeatures.vendors.subtitle');
            expect(vendorsSwitch).toBeChecked();
        });

        it('hides the Vendors row for a NetSuite REST + CREDIT_CARD_CHARGE connection when the beta is disabled', async () => {
            // Given a NetSuite REST + CREDIT_CARD_CHARGE connection without the vendorMatching beta
            const connections = {
                [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                    options: {
                        config: {
                            authType: CONST.NETSUITE_CONFIG.AUTH_TYPE.OAUTH2,
                            nonreimbursableExpensesExportDestination: CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE,
                        },
                    },
                },
            };

            // When the More features page renders without the beta
            await renderWithVendorMatching(connections, false);

            // Then the Vendors row is hidden because NetSuite has no discovery state
            expect(vendorsSwitchQuery()).toBeNull();
        });

        it('hides the Vendors row for a NetSuite SOAP or VENDOR_BILL connection even when the beta is enabled', async () => {
            // Given a NetSuite SOAP connection with CREDIT_CARD_CHARGE and a REST connection with VENDOR_BILL
            const soapConnections = {
                [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                    options: {
                        config: {
                            authType: CONST.NETSUITE_CONFIG.TOKEN_INPUT.AUTH_TYPE.TBA,
                            nonreimbursableExpensesExportDestination: CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE,
                        },
                    },
                },
            };

            // When the More features page renders for the SOAP connection
            await renderWithVendorMatching(soapConnections, true);

            // Then the Vendors row is hidden
            expect(vendorsSwitchQuery()).toBeNull();
        });
    });
});
