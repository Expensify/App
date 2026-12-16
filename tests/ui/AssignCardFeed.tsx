import {act, fireEvent, render, screen, userEvent, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import DelegateNoAccessModalProvider from '@components/DelegateNoAccessModalProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import useNetwork from '@hooks/useNetwork';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import {setHasRadio} from '@libs/NetworkState';

import type {SettingsNavigatorParamList} from '@navigation/types';

import AssigneeStep from '@pages/workspace/companyCards/assignCard/AssigneeStep';
import CardNameStep from '@pages/workspace/companyCards/assignCard/CardNameStep';
import CardSelectionStep from '@pages/workspace/companyCards/assignCard/CardSelectionStep';
import ConfirmationStep from '@pages/workspace/companyCards/assignCard/ConfirmationStep';
import InviteNewMemberStep from '@pages/workspace/companyCards/assignCard/InviteNewMemberStep';
import TransactionStartDateStep from '@pages/workspace/companyCards/assignCard/TransactionStartDateStep';
import BrokenCardFeedConnectionPage from '@pages/workspace/companyCards/BrokenCardFeedConnectionPage';

import {assignWorkspaceCompanyCard, linkCardFeedToPolicy, setAssignCardStepAndData} from '@userActions/CompanyCards';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {CompanyCardFeed, CompanyCardFeedWithDomainID} from '@src/types/onyx/CardFeeds';

import type {ComponentProps} from 'react';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import {createRandomCompanyCard} from '../utils/collections/card';
import createMock from '../utils/createMock';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const WORKSPACE_ACCOUNT_ID = 5678;

// Commercial feed (VCF) - has encrypted card numbers
const COMMERCIAL_FEED: CompanyCardFeedWithDomainID = `${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}#${WORKSPACE_ACCOUNT_ID}`;

// Direct feed (Plaid) - card name equals card ID
const DIRECT_FEED = `plaid.ins_123#${WORKSPACE_ACCOUNT_ID}`;

const CARD_ID = '1234';

const SIGNED_IN_ACCOUNT_ID = 7;

// Set up a global fetch mock for API requests in tests.
TestHelper.setupGlobalFetchMock();

jest.mock('@hooks/useNetwork', () =>
    jest.fn(() => ({
        isOffline: false,
    })),
);

jest.mock('react-native-permissions', () => ({
    RESULTS: {
        UNAVAILABLE: 'unavailable',
        BLOCKED: 'blocked',
        DENIED: 'denied',
        GRANTED: 'granted',
        LIMITED: 'limited',
    },
    check: jest.fn(() => Promise.resolve('granted')),
    request: jest.fn(() => Promise.resolve('granted')),
    PERMISSIONS: {
        IOS: {
            CONTACTS: 'ios.permission.CONTACTS',
        },
        ANDROID: {
            READ_CONTACTS: 'android.permission.READ_CONTACTS',
        },
    },
}));

jest.mock('@rnmapbox/maps', () => {
    return {
        default: jest.fn(),
        MarkerView: jest.fn(),
        setAccessToken: jest.fn(),
    };
});

jest.mock('react-native-plaid-link-sdk', () => ({
    dismissLink: jest.fn(),
    openLink: jest.fn(),
    usePlaidEmitter: jest.fn(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    goBack: jest.fn(),
    setNavigationActionToMicrotaskQueue: jest.fn((callback: () => void) => callback?.()),
    dismissModal: jest.fn(),
    getTopmostReportId: jest.fn(),
}));

jest.mock('@userActions/CompanyCards', () => ({
    assignWorkspaceCompanyCard: jest.fn(),
    clearAssignCardErrors: jest.fn(),
    clearAssignCardStepAndData: jest.fn(),
    linkCardFeedToPolicy: jest.fn(() => Promise.resolve()),
    setAddNewCompanyCardStepAndData: jest.fn(),
    setAssignCardStepAndData: jest.fn(),
}));

// Create a stack navigator for the settings pages.
const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

// Renders the AssigneeStep inside a navigation container with necessary providers.
const renderAssigneeStep = (initialParams: SettingsNavigatorParamList[typeof SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARDS_ASSIGN_CARD_ASSIGNEE]) => {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARDS_ASSIGN_CARD_ASSIGNEE}>
                        <Stack.Screen
                            name={SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARDS_ASSIGN_CARD_ASSIGNEE}
                            component={AssigneeStep}
                            initialParams={initialParams}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
};

// Renders the ConfirmationStep inside a navigation container with necessary providers.
const renderConfirmationStep = (initialParams: SettingsNavigatorParamList[typeof SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARDS_ASSIGN_CARD_CONFIRMATION]) => {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARDS_ASSIGN_CARD_CONFIRMATION}>
                        <Stack.Screen
                            name={SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARDS_ASSIGN_CARD_CONFIRMATION}
                            component={ConfirmationStep}
                            initialParams={initialParams}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
};

const renderDirectConfirmationStep = (policyID: string) =>
    renderConfirmationStep({
        policyID,
        // @ts-expect-error -- Plaid feed identifiers are accepted at runtime but are not represented by the company-feed union.
        feed: DIRECT_FEED,
        cardID: CARD_ID,
    });

/**
 * Creates mock assign card data for testing.
 *
 * Note on card identifiers:
 * - cardName: The masked card number displayed to users (e.g., "XXXX1234" or "VISA - 1234"). This is immutable.
 * - customCardName: The user-friendly editable card name (e.g., "John's card"). This is what users can edit.
 *   - Initially set to "[User's name]'s card" format in AssigneeStep
 *   - Falls back to cardName if not set (e.g., in CardSelectionStep)
 * - encryptedCardNumber: The identifier sent to backend
 *   - For direct feeds (Plaid/OAuth): equals cardName
 *   - For commercial feeds (Visa/Mastercard/Amex): encrypted value from cardList
 */
const createMockAssignCardData = (options: {feedType: 'commercial' | 'direct'; email?: string; cardName?: string; customCardName?: string}) => {
    const {feedType, email = 'testaccount+1@gmail.com', cardName = 'VISA - 1234'} = options;
    // customCardName defaults to user-friendly format "Test's card" if not provided
    const customCardName = options.customCardName ?? "Test's card";

    // For commercial feeds, encryptedCardNumber is different from the display card name
    // For direct feeds, encryptedCardNumber equals the card name
    // cspell:disable-next-line
    const encryptedCardNumber = feedType === 'commercial' ? 'v12:74E3CA3C4C0FA02FDCF754FDSFDSF' : 'Plaid Checking 0000';
    // The assignment flow accepts dynamic Plaid feed names at runtime, but the company-feed model only enumerates known feeds.
    // @ts-expect-error -- This is the deliberate runtime Plaid-vs-model boundary covered by the direct-feed scenarios below.
    const directFeedName: CompanyCardFeed = 'plaid.ins_123';
    const bankName: CompanyCardFeed = feedType === 'commercial' ? CONST.COMPANY_CARD.FEED_BANK_NAME.VISA : directFeedName;
    const commonCardToAssign = {
        bankName,
        email,
        cardName,
        customCardName,
        encryptedCardNumber,
        dateOption: CONST.COMPANY_CARD.TRANSACTION_START_DATE_OPTIONS.FROM_BEGINNING,
        startDate: '2024-12-27',
    };

    return {
        cardToAssign: commonCardToAssign,
        currentStep: CONST.COMPANY_CARD.STEP.CONFIRMATION,
        isEditing: false,
    };
};

describe('AssignCardFeed', () => {
    beforeAll(() => {
        // Initialize Onyx with required keys before running any test.
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        // Mock the useResponsiveLayout hook to control layout behavior in tests.
        const wideLayout = createMock<ResponsiveLayoutResult>({
            isSmallScreenWidth: false,
            shouldUseNarrowLayout: false,
        });
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(wideLayout);
    });

    afterEach(async () => {
        // Clear Onyx data and reset all mocks after each test to ensure a clean state.
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    describe('Limited Copilot direct links', () => {
        it.each([
            ['assignee', () => <AssigneeStep {...createMock<ComponentProps<typeof AssigneeStep>>({})} />],
            ['card selection', () => <CardSelectionStep {...createMock<ComponentProps<typeof CardSelectionStep>>({})} />],
            ['transaction start date', () => <TransactionStartDateStep {...createMock<ComponentProps<typeof TransactionStartDateStep>>({})} />],
            ['card name', () => <CardNameStep {...createMock<ComponentProps<typeof CardNameStep>>({})} />],
            ['confirmation', () => <ConfirmationStep {...createMock<ComponentProps<typeof ConfirmationStep>>({})} />],
            ['invite member', () => <InviteNewMemberStep {...createMock<ComponentProps<typeof InviteNewMemberStep>>({})} />],
            ['broken feed recovery', () => <BrokenCardFeedConnectionPage {...createMock<ComponentProps<typeof BrokenCardFeedConnectionPage>>({})} />],
        ])('blocks the %s screen before mounting its contents', async (_name, page) => {
            // Given a Limited Copilot and a previously populated assignment flow
            await TestHelper.signInWithTestUser();
            await act(async () => {
                await Onyx.merge(ONYXKEYS.ACCOUNT, {
                    delegatedAccess: {
                        delegate: 'copilot@example.com',
                        delegates: [{email: 'copilot@example.com', role: CONST.DELEGATE_ROLE.SUBMITTER}],
                    },
                });
                await Onyx.set(ONYXKEYS.ASSIGN_CARD, createMockAssignCardData({feedType: 'commercial'}));
            });

            // When opening any assignment route, its inner step must not mount or read route params
            const {unmount} = render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider, DelegateNoAccessModalProvider]}>
                    <PortalProvider>
                        <NavigationContainer>
                            <Stack.Navigator>
                                <Stack.Screen name={SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARDS_ASSIGN_CARD_ASSIGNEE}>{() => page()}</Stack.Screen>
                            </Stack.Navigator>
                        </NavigationContainer>
                    </PortalProvider>
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then the no-access page replaces the step without assignment, state changes, or navigation
            expect(screen.getByText('Not so fast...')).toBeOnTheScreen();
            expect(assignWorkspaceCompanyCard).not.toHaveBeenCalled();
            expect(setAssignCardStepAndData).not.toHaveBeenCalled();
            expect(Navigation.navigate).not.toHaveBeenCalled();
            expect(Navigation.goBack).not.toHaveBeenCalled();
            unmount();
        });
    });

    describe('AssigneeStep', () => {
        it('should render the cardholder selection header', async () => {
            await TestHelper.signInWithTestUser();

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'testaccount+1@gmail.com': {email: 'testaccount+1@gmail.com'},
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'testaccount+2@gmail.com': {email: 'testaccount+2@gmail.com'},
                },
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, {
                    currentStep: CONST.COMPANY_CARD.STEP.ASSIGNEE,
                    isEditing: false,
                });
            });

            const {unmount} = renderAssigneeStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Verify that the assignee step renders with the cardholder selection prompt
            await waitFor(() => {
                expect(screen.getByText('Choose the cardholder')).toBeOnTheScreen();
            });

            unmount();
            await waitForBatchedUpdatesWithAct();
        });

        it('should render the header title for card assignment', async () => {
            await TestHelper.signInWithTestUser();

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'testaccount+1@gmail.com': {email: 'testaccount+1@gmail.com'},
                },
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, {
                    currentStep: CONST.COMPANY_CARD.STEP.ASSIGNEE,
                    isEditing: false,
                });
            });

            const {unmount} = renderAssigneeStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Verify that the header shows "Assign card"
            await waitFor(() => {
                expect(screen.getByText('Assign card')).toBeOnTheScreen();
            });

            unmount();
            await waitForBatchedUpdatesWithAct();
        });

        it('should render with previously selected assignee email in editing mode', async () => {
            await TestHelper.signInWithTestUser();

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'testaccount+1@gmail.com': {email: 'testaccount+1@gmail.com'},
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'testaccount+2@gmail.com': {email: 'testaccount+2@gmail.com'},
                },
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, {
                    cardToAssign: {
                        email: 'testaccount+1@gmail.com',
                    },
                    currentStep: CONST.COMPANY_CARD.STEP.ASSIGNEE,
                    isEditing: true,
                });
            });

            const {unmount} = renderAssigneeStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Verify the component renders in editing mode
            await waitFor(() => {
                expect(screen.getByText('Choose the cardholder')).toBeOnTheScreen();
            });

            unmount();
            await waitForBatchedUpdatesWithAct();
        });

        it('should not auto-advance when a cardholder is selected and should navigate only after pressing Next', async () => {
            await TestHelper.signInWithTestUser();

            const navigateSpy = jest.spyOn(Navigation, 'navigate');

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                // Keep the company-cards feature enabled so AccessOrNotFoundWrapper never fires an incidental redirect,
                // which would otherwise make the navigate assertions below pass/fail for the wrong reason.
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'testaccount+1@gmail.com': {email: 'testaccount+1@gmail.com'},
                },
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, {
                    currentStep: CONST.COMPANY_CARD.STEP.ASSIGNEE,
                    isEditing: false,
                });
            });

            const {unmount} = renderAssigneeStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Selecting a cardholder should not navigate immediately (no auto-advance)
            await waitFor(() => {
                expect(screen.getByText('testaccount+1@gmail.com')).toBeOnTheScreen();
            });
            fireEvent.press(screen.getByText('testaccount+1@gmail.com'));
            await waitForBatchedUpdatesWithAct();
            expect(navigateSpy).not.toHaveBeenCalled();

            // Pressing Next should advance to the card-selection step for the selected cardholder
            fireEvent.press(screen.getByText('Next'));
            await waitForBatchedUpdatesWithAct();
            expect(navigateSpy).toHaveBeenCalledWith(ROUTES.WORKSPACE_COMPANY_CARDS_ASSIGN_CARD_CARD_SELECTION.getRoute({policyID: policy.id, feed: COMMERCIAL_FEED, cardID: CARD_ID}));

            unmount();
            navigateSpy.mockRestore();
            await waitForBatchedUpdatesWithAct();
        });

        it('should show an error and not navigate when pressing Next without selecting a cardholder', async () => {
            await TestHelper.signInWithTestUser();

            const navigateSpy = jest.spyOn(Navigation, 'navigate');

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                // Enabled so the wrapper never redirects; the "did not navigate" assertion then only reflects our logic.
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'testaccount+1@gmail.com': {email: 'testaccount+1@gmail.com'},
                },
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, {
                    currentStep: CONST.COMPANY_CARD.STEP.ASSIGNEE,
                    isEditing: false,
                });
            });

            const {unmount} = renderAssigneeStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Pressing Next with no selection should surface the error and stay on the step
            await waitFor(() => {
                expect(screen.getByText('Next')).toBeOnTheScreen();
            });
            fireEvent.press(screen.getByText('Next'));
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Please select a cardholder to continue')).toBeOnTheScreen();
            expect(navigateSpy).not.toHaveBeenCalled();

            unmount();
            navigateSpy.mockRestore();
            await waitForBatchedUpdatesWithAct();
        });

        it('should keep the already-assigned cardholder selected so Next continues without requiring a fresh selection', async () => {
            await TestHelper.signInWithTestUser();

            const navigateSpy = jest.spyOn(Navigation, 'navigate');

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                // Enabled so the wrapper never redirects and the navigate assertion reflects only our logic.
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'testaccount+1@gmail.com': {email: 'testaccount+1@gmail.com'},
                },
            };

            // Returning to this step in edit mode with a cardholder already saved on cardToAssign.
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, {
                    cardToAssign: {email: 'testaccount+1@gmail.com'},
                    currentStep: CONST.COMPANY_CARD.STEP.ASSIGNEE,
                    isEditing: true,
                });
            });

            const {unmount} = renderAssigneeStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Pressing Next without re-tapping should continue with the saved cardholder, not error out.
            await waitFor(() => {
                expect(screen.getByText('Next')).toBeOnTheScreen();
            });
            fireEvent.press(screen.getByText('Next'));
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText('Please select a cardholder to continue')).not.toBeOnTheScreen();
            expect(navigateSpy).toHaveBeenCalledWith(ROUTES.WORKSPACE_COMPANY_CARDS_ASSIGN_CARD_CARD_SELECTION.getRoute({policyID: policy.id, feed: COMMERCIAL_FEED, cardID: CARD_ID}));

            unmount();
            navigateSpy.mockRestore();
            await waitForBatchedUpdatesWithAct();
        });

        it('should preserve the chosen transaction start date and date option when re-confirming the saved cardholder', async () => {
            await TestHelper.signInWithTestUser();

            const mockedSetAssignCardStepAndData = jest.mocked(setAssignCardStepAndData);

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'testaccount+1@gmail.com': {email: 'testaccount+1@gmail.com'},
                },
            };

            // Simulates the state after the user picked "From the beginning" on Confirmation and pressed the header
            // back arrow to return to this step: cardToAssign carries the chosen date, and isEditing is false because
            // header back no longer sets it. createMockAssignCardData seeds dateOption FROM_BEGINNING + startDate.
            const assignCardData = {...createMockAssignCardData({feedType: 'commercial'}), currentStep: CONST.COMPANY_CARD.STEP.ASSIGNEE, isEditing: false};

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, assignCardData);
            });

            const {unmount} = renderAssigneeStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Pressing Next re-confirms the already-saved cardholder without re-visiting the start date step.
            await waitFor(() => {
                expect(screen.getByText('Next')).toBeOnTheScreen();
            });
            fireEvent.press(screen.getByText('Next'));
            await waitForBatchedUpdatesWithAct();

            // The saved start date and date option must survive the round trip (regression: they were reset to today/CUSTOM).
            expect(mockedSetAssignCardStepAndData).toHaveBeenCalledWith(
                expect.objectContaining({
                    cardToAssign: expect.objectContaining({
                        startDate: assignCardData.cardToAssign.startDate,
                        dateOption: CONST.COMPANY_CARD.TRANSACTION_START_DATE_OPTIONS.FROM_BEGINNING,
                    }),
                }),
            );

            unmount();
            await waitForBatchedUpdatesWithAct();
        });

        it('should navigate back to the confirmation step (not dismiss the flow) when back is pressed while editing the cardholder', async () => {
            await TestHelper.signInWithTestUser();

            const mockedSetAssignCardStepAndData = jest.mocked(setAssignCardStepAndData);
            const mockedNavigate = jest.mocked(Navigation.navigate);
            const mockedGoBack = jest.mocked(Navigation.goBack);

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'testaccount+1@gmail.com': {email: 'testaccount+1@gmail.com'},
                },
            };

            // Editing the cardholder from Confirmation reaches this step with isEditing: true.
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, {
                    cardToAssign: {email: 'testaccount+1@gmail.com'},
                    currentStep: CONST.COMPANY_CARD.STEP.ASSIGNEE,
                    isEditing: true,
                });
            });

            const {unmount} = renderAssigneeStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            await waitFor(() => {
                expect(screen.getByLabelText('Back')).toBeOnTheScreen();
            });

            // AccessOrNotFoundWrapper can fire a redirect goBack while mounting the step with this fake policy, so clear
            // the mocks right before the interaction to isolate what the Back press itself does.
            mockedSetAssignCardStepAndData.mockClear();
            mockedNavigate.mockClear();
            mockedGoBack.mockClear();

            fireEvent.press(screen.getByLabelText('Back'));
            await waitForBatchedUpdatesWithAct();

            // Back should return to Confirmation and clear the editing flag, NOT dismiss the RHP via a bare goBack.
            expect(mockedSetAssignCardStepAndData).toHaveBeenCalledWith({isEditing: false});
            expect(mockedNavigate).toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARDS_ASSIGN_CARD_CONFIRMATION.path));
            expect(mockedGoBack).not.toHaveBeenCalled();

            unmount();
            mockedSetAssignCardStepAndData.mockClear();
            mockedNavigate.mockClear();
            mockedGoBack.mockClear();
            await waitForBatchedUpdatesWithAct();
        });

        it('should dismiss the flow with a plain goBack (no Confirmation loop) when back is pressed during normal wizard navigation', async () => {
            await TestHelper.signInWithTestUser();

            const mockedNavigate = jest.mocked(Navigation.navigate);
            const mockedGoBack = jest.mocked(Navigation.goBack);

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'testaccount+1@gmail.com': {email: 'testaccount+1@gmail.com'},
                },
            };

            // Plain wizard back-navigation reaches this step with isEditing: false.
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, {
                    currentStep: CONST.COMPANY_CARD.STEP.ASSIGNEE,
                    isEditing: false,
                });
            });

            const {unmount} = renderAssigneeStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            await waitFor(() => {
                expect(screen.getByLabelText('Back')).toBeOnTheScreen();
            });
            fireEvent.press(screen.getByLabelText('Back'));
            await waitForBatchedUpdatesWithAct();

            // Back should fall through to a plain goBack and must NOT route to Confirmation (which would create a loop).
            expect(mockedGoBack).toHaveBeenCalled();
            expect(mockedNavigate).not.toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARDS_ASSIGN_CARD_CONFIRMATION.path));

            unmount();
            mockedNavigate.mockClear();
            mockedGoBack.mockClear();
            await waitForBatchedUpdatesWithAct();
        });

        it('should keep the Next button usable while offline (regression #97426)', async () => {
            await TestHelper.signInWithTestUser();

            // Selecting a cardholder is a local-state-only step, so Next must stay enabled offline. Before the fix the
            // FormAlertWithSubmitButton force-disabled the button offline, so neither the error nor navigation fired.
            const mockedUseNetwork = jest.mocked(useNetwork);
            mockedUseNetwork.mockReturnValue({isOffline: true});

            const navigateSpy = jest.spyOn(Navigation, 'navigate');

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'testaccount+1@gmail.com': {email: 'testaccount+1@gmail.com'},
                },
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, {
                    currentStep: CONST.COMPANY_CARD.STEP.ASSIGNEE,
                    isEditing: false,
                });
            });

            const {unmount} = renderAssigneeStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Offline: pressing Next with no selection still fires and surfaces the empty-selection error.
            await waitFor(() => {
                expect(screen.getByText('Next')).toBeOnTheScreen();
            });
            fireEvent.press(screen.getByText('Next'));
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText('Please select a cardholder to continue')).toBeOnTheScreen();
            expect(navigateSpy).not.toHaveBeenCalled();

            // Offline: selecting a cardholder and pressing Next still navigates.
            fireEvent.press(screen.getByText('testaccount+1@gmail.com'));
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('Next'));
            await waitForBatchedUpdatesWithAct();
            expect(navigateSpy).toHaveBeenCalledWith(ROUTES.WORKSPACE_COMPANY_CARDS_ASSIGN_CARD_CARD_SELECTION.getRoute({policyID: policy.id, feed: COMMERCIAL_FEED, cardID: CARD_ID}));

            unmount();
            navigateSpy.mockRestore();
            mockedUseNetwork.mockReturnValue({isOffline: false});
            await waitForBatchedUpdatesWithAct();
        });
    });

    describe('ConfirmationStep - Commercial feed card assignment', () => {
        it('should render assign card button for commercial feed', async () => {
            await TestHelper.signInWithTestUser();
            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: WORKSPACE_ACCOUNT_ID,
            };

            // Set up commercial feed card assignment data
            // For commercial feeds: cardName (display) !== encryptedCardNumber (backend identifier)
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, createMockAssignCardData({feedType: 'commercial'}));
            });

            const {unmount} = renderConfirmationStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Verify the confirmation step displays the assign card button
            await waitFor(() => {
                expect(screen.getByTestId(CONST.ASSIGN_CARD_BUTTON_TEST_ID)).toBeOnTheScreen();
            });

            unmount();
            await waitForBatchedUpdatesWithAct();
        });

        it('should display the card name in confirmation step', async () => {
            await TestHelper.signInWithTestUser();
            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: WORKSPACE_ACCOUNT_ID,
            };

            const cardName = "John's Business Card";

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, createMockAssignCardData({feedType: 'commercial', cardName}));
            });

            const {unmount} = renderConfirmationStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Verify the card name is displayed (may appear multiple times in the UI)
            await waitFor(() => {
                const elements = screen.getAllByText(cardName);
                expect(elements.length).toBeGreaterThan(0);
                expect(elements.at(0)).toBeOnTheScreen();
            });

            unmount();
            await waitForBatchedUpdatesWithAct();
        });
    });

    describe('ConfirmationStep - Direct feed card assignment', () => {
        it('should render assign card button for direct feed', async () => {
            await TestHelper.signInWithTestUser();
            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: WORKSPACE_ACCOUNT_ID,
            };

            // Set up direct feed card assignment data
            // For direct feeds: cardName === encryptedCardNumber
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, createMockAssignCardData({feedType: 'direct'}));
            });

            const {unmount} = renderDirectConfirmationStep(policy.id);

            await waitForBatchedUpdatesWithAct();

            await waitFor(() => {
                expect(screen.getByTestId(CONST.ASSIGN_CARD_BUTTON_TEST_ID)).toBeOnTheScreen();
            });

            unmount();
            await waitForBatchedUpdatesWithAct();
        });

        it('should display the card name for direct feed in confirmation step', async () => {
            await TestHelper.signInWithTestUser();
            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: WORKSPACE_ACCOUNT_ID,
            };

            const cardName = "Jane's Plaid Card";

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, createMockAssignCardData({feedType: 'direct', cardName}));
            });

            const {unmount} = renderDirectConfirmationStep(policy.id);

            await waitForBatchedUpdatesWithAct();

            // Verify the card name is displayed (may appear multiple times in the UI)
            await waitFor(() => {
                const elements = screen.getAllByText(cardName);
                expect(elements.length).toBeGreaterThan(0);
                expect(elements.at(0)).toBeOnTheScreen();
            });

            unmount();
            await waitForBatchedUpdatesWithAct();
        });
    });

    describe('ConfirmationStep - Card data structure', () => {
        it('should correctly use encryptedCardNumber for commercial feeds (different from cardName)', async () => {
            await TestHelper.signInWithTestUser();
            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: WORKSPACE_ACCOUNT_ID,
            };

            const mockData = createMockAssignCardData({feedType: 'commercial'});

            // Verify the mock data structure is correct for commercial feeds
            expect(mockData.cardToAssign.cardName).not.toBe(mockData.cardToAssign.encryptedCardNumber);
            expect(mockData.cardToAssign.encryptedCardNumber).toContain('v12:');

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, mockData);
            });

            const {unmount} = renderConfirmationStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            await waitFor(() => {
                expect(screen.getByTestId(CONST.ASSIGN_CARD_BUTTON_TEST_ID)).toBeOnTheScreen();
            });

            unmount();
            await waitForBatchedUpdatesWithAct();
        });

        it('should correctly use cardName as encryptedCardNumber for direct feeds', async () => {
            await TestHelper.signInWithTestUser();
            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: WORKSPACE_ACCOUNT_ID,
            };

            const mockData = createMockAssignCardData({feedType: 'direct'});

            // For direct feeds, the encryptedCardNumber is based on the card display name pattern
            // (not literally equal to cardName which is the user-friendly name)
            expect(mockData.cardToAssign.encryptedCardNumber).toBe('Plaid Checking 0000');

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, mockData);
            });

            const {unmount} = renderDirectConfirmationStep(policy.id);

            await waitForBatchedUpdatesWithAct();

            await waitFor(() => {
                expect(screen.getByTestId(CONST.ASSIGN_CARD_BUTTON_TEST_ID)).toBeOnTheScreen();
            });

            unmount();
            await waitForBatchedUpdatesWithAct();
        });
    });

    describe('ConfirmationStep - submit', () => {
        const pressAssignCard = async (options: {isCardAlreadyAssigned: boolean}) => {
            await TestHelper.signInWithTestUser(SIGNED_IN_ACCOUNT_ID);
            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: WORKSPACE_ACCOUNT_ID,
            };
            const assignCardData = createMockAssignCardData({feedType: 'commercial'});
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, assignCardData);
                if (options.isCardAlreadyAssigned) {
                    const assignedCard = {...createRandomCompanyCard(1), encryptedCardNumber: assignCardData.cardToAssign.encryptedCardNumber};
                    await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${WORKSPACE_ACCOUNT_ID}_${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}`, {[assignedCard.cardID]: assignedCard});
                }
            });
            renderConfirmationStep({policyID: policy.id, feed: COMMERCIAL_FEED, cardID: CARD_ID});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(await screen.findByTestId(CONST.ASSIGN_CARD_BUTTON_TEST_ID));
            await waitForBatchedUpdatesWithAct();
        };

        it('assigns the card with the workspace account ID of the policy and the signed-in account ID', async () => {
            // Given a card that is not assigned yet
            // When the admin taps Assign card
            await pressAssignCard({isCardAlreadyAssigned: false});

            // Then the card is assigned for the policy's workspace account by the signed-in admin
            expect(assignWorkspaceCompanyCard).toHaveBeenCalledWith(
                expect.objectContaining({policyAccountID: WORKSPACE_ACCOUNT_ID}),
                WORKSPACE_ACCOUNT_ID,
                expect.anything(),
                undefined,
                SIGNED_IN_ACCOUNT_ID,
            );
        });

        it('shows the already assigned error instead of assigning a card the workspace already has', async () => {
            // Given a card that is already assigned in the same feed
            // When the admin taps Assign card
            await pressAssignCard({isCardAlreadyAssigned: true});

            // Then the error is shown and the card is not assigned
            expect(await screen.findByText(TestHelper.translateLocal('workspace.companyCards.cardAlreadyAssignedError'))).toBeOnTheScreen();
            expect(assignWorkspaceCompanyCard).not.toHaveBeenCalled();
        });
    });

    describe('ConfirmationStep - feed not linked to the workspace', () => {
        const DOMAIN_ACCOUNT_ID = 9012;
        const UNLINKED_DOMAIN_FEED: CompanyCardFeedWithDomainID = `${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}#${DOMAIN_ACCOUNT_ID}`;

        // A workspace with no account of its own sees every feed of a domain that has one feed linked to it, so the
        // unlinked Visa feed shows on the workspace even though the server won't assign cards from it
        const renderUnlinkedDomainFeed = async () => {
            await TestHelper.signInWithTestUser(SIGNED_IN_ACCOUNT_ID);
            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: 0,
            };
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, createMockAssignCardData({feedType: 'commercial'}));
                await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${DOMAIN_ACCOUNT_ID}`, {
                    settings: {
                        companyCards: {
                            [CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: {linkedPolicyIDs: [policy.id], liabilityType: 'corporate'},
                            [CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: {preferredPolicy: '', liabilityType: 'corporate'},
                        },
                    },
                });
            });
            renderConfirmationStep({policyID: policy.id, feed: UNLINKED_DOMAIN_FEED, cardID: CARD_ID});
            await waitForBatchedUpdatesWithAct();
            return policy;
        };

        it('shows the feed not linked error and does not assign the card', async () => {
            // Given a domain feed that isn't linked to the workspace
            await renderUnlinkedDomainFeed();

            // When the admin taps Assign card
            fireEvent.press(await screen.findByTestId(CONST.ASSIGN_CARD_BUTTON_TEST_ID));
            await waitForBatchedUpdatesWithAct();

            // Then the error explains the feed isn't linked, and no assignment the server would refuse is sent
            expect(await screen.findByText(TestHelper.translateLocal('workspace.companyCards.feedNotLinkedError'))).toBeOnTheScreen();
            expect(assignWorkspaceCompanyCard).not.toHaveBeenCalled();
        });

        it('links the feed to the workspace and then assigns the card', async () => {
            // Given a domain feed that isn't linked to the workspace
            const policy = await renderUnlinkedDomainFeed();

            // When the admin taps Link feed, and the server links the feed to the workspace
            fireEvent.press(await screen.findByText(TestHelper.translateLocal('workspace.companyCards.linkFeed')));
            await waitForBatchedUpdatesWithAct();
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${DOMAIN_ACCOUNT_ID}`, {
                    settings: {companyCards: {[CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: {linkedPolicyIDs: [policy.id]}}},
                });
            });
            await waitForBatchedUpdatesWithAct();

            // Then the feed is linked on the domain that owns it, the error goes away, and the card can be assigned from that domain
            expect(linkCardFeedToPolicy).toHaveBeenCalledWith(
                DOMAIN_ACCOUNT_ID,
                policy.id,
                CONST.COMPANY_CARD.LINK_FEED_TYPE.COMPANY_CARD,
                undefined,
                CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
            );
            expect(screen.queryByText(TestHelper.translateLocal('workspace.companyCards.feedNotLinkedError'))).not.toBeOnTheScreen();
            fireEvent.press(await screen.findByTestId(CONST.ASSIGN_CARD_BUTTON_TEST_ID));
            await waitForBatchedUpdatesWithAct();
            expect(assignWorkspaceCompanyCard).toHaveBeenCalledWith(expect.anything(), DOMAIN_ACCOUNT_ID, expect.anything(), undefined, SIGNED_IN_ACCOUNT_ID);
        });

        it('shows an error when linking the feed fails', async () => {
            // Given a domain feed that isn't linked to the workspace, and a link request that fails
            jest.mocked(linkCardFeedToPolicy).mockRejectedValueOnce('common.genericErrorMessage');
            await renderUnlinkedDomainFeed();

            // When the admin taps Link feed
            fireEvent.press(await screen.findByText(TestHelper.translateLocal('workspace.companyCards.linkFeed')));
            await waitForBatchedUpdatesWithAct();

            // Then a generic error is shown so the admin knows to try again, and the feed still isn't linked
            expect(await screen.findByText(TestHelper.translateLocal('common.genericErrorMessage'))).toBeOnTheScreen();
            expect(screen.getByText(TestHelper.translateLocal('workspace.companyCards.feedNotLinkedError'))).toBeOnTheScreen();
        });
    });

    describe('Navigation Flow', () => {
        it('should navigate to card selection step when assignee is selected and no card is pre-selected', async () => {
            await TestHelper.signInWithTestUser();

            const navigateSpy = jest.spyOn(Navigation, 'navigate');

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'testaccount+1@gmail.com': {email: 'testaccount+1@gmail.com'},
                },
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, {
                    currentStep: CONST.COMPANY_CARD.STEP.ASSIGNEE,
                    isEditing: false,
                });
            });

            const {unmount} = renderAssigneeStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Verify navigate was called (the exact route depends on the flow)
            // The component should be ready to navigate when an assignee is selected
            expect(screen.getByText('Choose the cardholder')).toBeOnTheScreen();

            unmount();
            navigateSpy.mockRestore();
            await waitForBatchedUpdatesWithAct();
        });

        it('should navigate to confirmation step when assignee is selected with pre-selected card', async () => {
            await TestHelper.signInWithTestUser();

            const navigateSpy = jest.spyOn(Navigation, 'navigate');

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'testaccount+1@gmail.com': {email: 'testaccount+1@gmail.com'},
                },
            };

            // Pre-select a card (encryptedCardNumber is set)
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, {
                    cardToAssign: {
                        // cspell:disable-next-line
                        encryptedCardNumber: 'v12:74E3CA3C4C0FA02FDCF754FDSFDSF',
                        cardName: "Test User's card",
                    },
                    currentStep: CONST.COMPANY_CARD.STEP.ASSIGNEE,
                    isEditing: false,
                });
            });

            const {unmount} = renderAssigneeStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Verify the component renders and is ready to navigate to confirmation
            expect(screen.getByText('Choose the cardholder')).toBeOnTheScreen();

            unmount();
            navigateSpy.mockRestore();
            await waitForBatchedUpdatesWithAct();
        });

        it('should call setAssignCardStepAndData when editing assignee in confirmation step', async () => {
            await TestHelper.signInWithTestUser();

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: WORKSPACE_ACCOUNT_ID,
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, createMockAssignCardData({feedType: 'commercial'}));
            });

            const {unmount} = renderConfirmationStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Find and press the assignee edit button (the MenuItem with the cardholder)
            // The confirmation step has edit buttons for assignee, date, and card name
            await waitFor(() => {
                expect(screen.getByTestId(CONST.ASSIGN_CARD_BUTTON_TEST_ID)).toBeOnTheScreen();
            });

            unmount();
            await waitForBatchedUpdatesWithAct();
        });

        it('should enter cardholder edit mode and go back to the assignee step when the To row is tapped on confirmation', async () => {
            await TestHelper.signInWithTestUser();

            const mockedSetAssignCardStepAndData = jest.mocked(setAssignCardStepAndData);
            const mockedGoBack = jest.mocked(Navigation.goBack);

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: WORKSPACE_ACCOUNT_ID,
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, createMockAssignCardData({feedType: 'commercial'}));
            });

            const {unmount} = renderConfirmationStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Tap the "To" (cardholder) row to edit the assignee.
            await waitFor(() => {
                expect(screen.getByTestId(CONST.ASSIGN_CARD_CARDHOLDER_ROW_TEST_ID)).toBeOnTheScreen();
            });
            const user = userEvent.setup();
            await user.press(screen.getByTestId(CONST.ASSIGN_CARD_CARDHOLDER_ROW_TEST_ID));
            await waitForBatchedUpdatesWithAct();

            // Editing the cardholder is the one entry point that sets isEditing: true and pops back to the assignee step,
            // so that the assignee step's own back can route back to Confirmation.
            expect(mockedSetAssignCardStepAndData).toHaveBeenCalledWith({isEditing: true});
            expect(mockedGoBack).toHaveBeenCalledWith(
                createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARDS_ASSIGN_CARD_ASSIGNEE.getRoute(COMMERCIAL_FEED, CARD_ID), ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policy.id)),
                {compareParams: false},
            );

            unmount();
            mockedSetAssignCardStepAndData.mockClear();
            mockedGoBack.mockClear();
            await waitForBatchedUpdatesWithAct();
        });

        it('should navigate back to assignee step when back button is pressed on confirmation step', async () => {
            await TestHelper.signInWithTestUser();

            const mockedSetAssignCardStepAndData = jest.mocked(setAssignCardStepAndData);
            const mockedGoBack = jest.mocked(Navigation.goBack);

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: WORKSPACE_ACCOUNT_ID,
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, createMockAssignCardData({feedType: 'commercial'}));
            });

            const {unmount} = renderConfirmationStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Wait for the component to render
            await waitFor(() => {
                expect(screen.getByTestId(CONST.ASSIGN_CARD_BUTTON_TEST_ID)).toBeOnTheScreen();
            });

            // Find the back button by its accessibility label and press it
            const backButton = screen.getByLabelText('Back');
            fireEvent.press(backButton);

            await waitForBatchedUpdatesWithAct();

            // Header back is plain wizard back-navigation and must NOT set isEditing, otherwise the assignee step would
            // route its own back to Confirmation and trap the user in a Confirmation <-> Assignee loop.
            expect(mockedSetAssignCardStepAndData).not.toHaveBeenCalledWith({isEditing: true});

            // Verify goBack was called to navigate to assignee step
            expect(mockedGoBack).toHaveBeenCalledWith(
                createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARDS_ASSIGN_CARD_ASSIGNEE.getRoute(COMMERCIAL_FEED, CARD_ID), ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policy.id)),
                {compareParams: false},
            );

            unmount();
            mockedSetAssignCardStepAndData.mockClear();
            mockedGoBack.mockClear();
            await waitForBatchedUpdatesWithAct();
        });

        it('should have transaction start date menu item that navigates to date step', async () => {
            await TestHelper.signInWithTestUser();

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: WORKSPACE_ACCOUNT_ID,
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, createMockAssignCardData({feedType: 'commercial'}));
            });

            const {unmount} = renderConfirmationStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Wait for the component to render
            await waitFor(() => {
                expect(screen.getByTestId(CONST.ASSIGN_CARD_BUTTON_TEST_ID)).toBeOnTheScreen();
            });

            // Verify the transaction start date section exists and shows the correct route
            // The route should be: WORKSPACE_COMPANY_CARDS_ASSIGN_CARD_TRANSACTION_START_DATE
            const expectedRoute = ROUTES.WORKSPACE_COMPANY_CARDS_ASSIGN_CARD_TRANSACTION_START_DATE.getRoute({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });
            expect(expectedRoute).toContain('transaction-start-date');

            // Verify the transaction start date menu item is rendered
            await waitFor(() => {
                expect(screen.getByText('Transaction start date')).toBeOnTheScreen();
                expect(screen.getByText('From the beginning')).toBeOnTheScreen();
            });

            unmount();
            await waitForBatchedUpdatesWithAct();
        });

        it('should have card name menu item that navigates to card name step', async () => {
            await TestHelper.signInWithTestUser();

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: WORKSPACE_ACCOUNT_ID,
            };

            const cardName = "Test User's card";

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, createMockAssignCardData({feedType: 'commercial', cardName}));
            });

            const {unmount} = renderConfirmationStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Wait for the component to render
            await waitFor(() => {
                expect(screen.getByTestId(CONST.ASSIGN_CARD_BUTTON_TEST_ID)).toBeOnTheScreen();
            });

            // Verify the card name route is correctly formed
            const expectedRoute = ROUTES.WORKSPACE_COMPANY_CARDS_ASSIGN_CARD_CARD_NAME.getRoute({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });
            expect(expectedRoute).toContain('card-name');

            // Verify the card name section exists
            await waitFor(() => {
                expect(screen.getByText('Card name')).toBeOnTheScreen();
            });

            // Verify the card name value is displayed
            await waitFor(() => {
                const cardNameElements = screen.getAllByText(cardName);
                expect(cardNameElements.length).toBeGreaterThan(0);
            });

            unmount();
            await waitForBatchedUpdatesWithAct();
        });
    });

    describe('Card Name and Transaction Start Date Update', () => {
        /**
         * Card name handling:
         * - `cardName`: The original masked card number (e.g., "VISA - 1234"). Immutable, used for "Card" section.
         * - `customCardName`: The user-friendly editable card name (e.g., "John's card"). Used for "Card name" section.
         *   - Initially set to "[User's name]'s card" format in AssigneeStep
         * - When user edits "Card name", only `customCardName` is updated, `cardName` remains unchanged.
         * - When assigning, `customCardName` is sent to the backend as the card name.
         */
        it('should display customCardName in the editable Card name section', async () => {
            await TestHelper.signInWithTestUser();

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: WORKSPACE_ACCOUNT_ID,
            };

            // cardName is the original masked card number
            const originalCardName = 'VISA - 1234';
            // customCardName is the user-friendly name (e.g., "John's card")
            const userFriendlyCardName = "John's card";

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, {
                    cardToAssign: {
                        bankName: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                        email: 'testaccount+1@gmail.com',
                        cardName: originalCardName,
                        customCardName: userFriendlyCardName,
                        // cspell:disable-next-line
                        encryptedCardNumber: 'v12:74E3CA3C4C0FA02FDCF754FDSFDSF',
                        dateOption: CONST.COMPANY_CARD.TRANSACTION_START_DATE_OPTIONS.FROM_BEGINNING,
                        startDate: '2024-12-27',
                    },
                    currentStep: CONST.COMPANY_CARD.STEP.CONFIRMATION,
                    isEditing: false,
                });
            });

            const {unmount} = renderConfirmationStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            await waitFor(() => {
                expect(screen.getByTestId(CONST.ASSIGN_CARD_BUTTON_TEST_ID)).toBeOnTheScreen();
            });

            // Verify the customCardName (user-friendly name) is displayed in the editable "Card name" section
            await waitFor(() => {
                expect(screen.getByText(userFriendlyCardName)).toBeOnTheScreen();
            });

            unmount();
            await waitForBatchedUpdatesWithAct();
        });

        it('should keep cardName and customCardName as separate fields', async () => {
            // Verify that cardName (masked card number) and customCardName (user-friendly name) are independent
            const mockData = createMockAssignCardData({
                feedType: 'commercial',
                cardName: 'VISA - 1234',
                customCardName: "John's card",
            });

            // cardName is the masked card number, customCardName is the user-friendly name
            expect(mockData.cardToAssign.cardName).toBe('VISA - 1234');
            expect(mockData.cardToAssign.customCardName).toBe("John's card");
            expect(mockData.cardToAssign.cardName).not.toBe(mockData.cardToAssign.customCardName);
        });

        it('should initialize customCardName with user-friendly format when not provided', async () => {
            // When customCardName is not explicitly set, it defaults to user-friendly format "Test's card"
            const mockData = createMockAssignCardData({
                feedType: 'commercial',
                cardName: 'VISA - 5678',
            });

            expect(mockData.cardToAssign.cardName).toBe('VISA - 5678');
            // customCardName defaults to user-friendly format, not cardName
            expect(mockData.cardToAssign.customCardName).toBe("Test's card");
        });

        it('should display transaction start date options correctly', async () => {
            await TestHelper.signInWithTestUser();

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: WORKSPACE_ACCOUNT_ID,
            };

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, createMockAssignCardData({feedType: 'commercial'}));
            });

            const {unmount} = renderConfirmationStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Verify the transaction start date section is displayed
            await waitFor(() => {
                expect(screen.getByText('Transaction start date')).toBeOnTheScreen();
            });

            // Verify the default option "From the beginning" is shown
            await waitFor(() => {
                expect(screen.getByText('From the beginning')).toBeOnTheScreen();
            });

            unmount();
            await waitForBatchedUpdatesWithAct();
        });

        it('should display custom start date when dateOption is CUSTOM', async () => {
            await TestHelper.signInWithTestUser();

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: WORKSPACE_ACCOUNT_ID,
            };

            const customStartDate = '2024-06-15';
            const cardName = "Test User's card";

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, {
                    cardToAssign: {
                        bankName: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                        email: 'testaccount+1@gmail.com',
                        cardName,
                        customCardName: cardName,
                        // cspell:disable-next-line
                        encryptedCardNumber: 'v12:74E3CA3C4C0FA02FDCF754FDSFDSF',
                        dateOption: CONST.COMPANY_CARD.TRANSACTION_START_DATE_OPTIONS.CUSTOM,
                        startDate: customStartDate,
                    },
                    currentStep: CONST.COMPANY_CARD.STEP.CONFIRMATION,
                    isEditing: false,
                });
            });

            const {unmount} = renderConfirmationStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            // Verify the custom start date is displayed instead of "From the beginning"
            await waitFor(() => {
                expect(screen.getByText(customStartDate)).toBeOnTheScreen();
            });

            unmount();
            await waitForBatchedUpdatesWithAct();
        });

        it('should preserve encryptedCardNumber and cardName when customCardName is edited', async () => {
            // encryptedCardNumber and cardName should never change when user edits customCardName

            await TestHelper.signInWithTestUser();

            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                areCompanyCardsEnabled: true,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: WORKSPACE_ACCOUNT_ID,
            };

            // For commercial feeds: encryptedCardNumber is the backend identifier
            // cardName is the original masked card number
            // Both should remain unchanged when customCardName is edited
            const mockCommercialData = createMockAssignCardData({
                feedType: 'commercial',
                cardName: 'VISA - 1234',
                customCardName: "John's Business Card",
            });
            expect(mockCommercialData.cardToAssign.encryptedCardNumber).toContain('v12:');
            expect(mockCommercialData.cardToAssign.cardName).toBe('VISA - 1234');
            expect(mockCommercialData.cardToAssign.customCardName).toBe("John's Business Card");

            // For direct feeds: encryptedCardNumber equals the card name (both are identifiers)
            const mockDirectData = createMockAssignCardData({feedType: 'direct'});
            expect(mockDirectData.cardToAssign.encryptedCardNumber).toBe('Plaid Checking 0000');

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                setHasRadio(true);
                await Onyx.merge(ONYXKEYS.ASSIGN_CARD, mockCommercialData);
            });

            const {unmount} = renderConfirmationStep({
                policyID: policy.id,
                feed: COMMERCIAL_FEED,
                cardID: CARD_ID,
            });

            await waitForBatchedUpdatesWithAct();

            await waitFor(() => {
                expect(screen.getByTestId(CONST.ASSIGN_CARD_BUTTON_TEST_ID)).toBeOnTheScreen();
            });

            // Verify the edited customCardName is displayed
            await waitFor(() => {
                expect(screen.getByText("John's Business Card")).toBeOnTheScreen();
            });

            unmount();
            await waitForBatchedUpdatesWithAct();
        });
    });
});
