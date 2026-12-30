import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import DelegateNoAccessModalProvider from '@components/DelegateNoAccessModalProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import type * as SingleExecution from '@hooks/useSingleExecution';

import * as AgentActions from '@libs/actions/Agent';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {ProfileNavigatorParamList, SettingsSplitNavigatorParamList} from '@libs/Navigation/types';

import PublicProfilePage from '@pages/ProfilePage';
import scrollToMultilineInput from '@pages/settings/Agents/scrollToMultilineInput';
import StatusPage from '@pages/settings/Profile/CustomStatus/StatusPage';
import ProfilePage from '@pages/settings/Profile/ProfilePage';
import type {ScrollAgentPromptIntoView} from '@pages/settings/Profile/scrollAgentPromptIntoView/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {PersonalDetails, PersonalDetailsList} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';
// eslint-disable-next-line no-restricted-imports -- React Native Text is required only to type the actual Jest module export; this does not import it at runtime.
import type {Text as ReactNativeText} from 'react-native';
import type {ValueOf} from 'type-fest';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../utils/TestHelper';
import {isObject} from '../utils/typeGuards';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// Web intentionally allows repeated navigation; exercise the native guard that these rows must preserve.
jest.mock('@hooks/useSingleExecution', () => jest.requireActual<typeof SingleExecution>('@hooks/useSingleExecution/index.native'));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    revealRouteBeforeDismissingModal: jest.fn(),
    goBack: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));

jest.mock('@components/RenderHTML', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {Text} = jest.requireActual<{Text: typeof ReactNativeText}>('react-native');

    return ({html}: {html: string}) => {
        const plainText = html.replaceAll(/<[^>]*>/g, '');
        return ReactMock.createElement(Text, null, plainText);
    };
});

// Spied on so the AI prompt tests can check when the page scrolls, without a native scroll view
jest.mock('@pages/settings/Agents/scrollToMultilineInput', () => jest.fn());

// The AI prompt scrolls on growth and typing only on Android, so its tests pick the platform's file
let mockAgentPromptScrollPlatform: 'android' | 'ios' = 'ios';
jest.mock('@pages/settings/Profile/scrollAgentPromptIntoView', () => {
    const android = jest.requireActual<{default: ScrollAgentPromptIntoView}>('@pages/settings/Profile/scrollAgentPromptIntoView/index.android').default;
    const ios = jest.requireActual<{default: ScrollAgentPromptIntoView}>('@pages/settings/Profile/scrollAgentPromptIntoView/index').default;
    const scrollAgentPromptIntoView: ScrollAgentPromptIntoView = (...args) => (mockAgentPromptScrollPlatform === 'android' ? android : ios)(...args);
    return scrollAgentPromptIntoView;
});

jest.mock('@libs/actions/Agent', () => ({
    openAgentsPage: jest.fn(),
    clearAgentPromptUpdateError: jest.fn(),
    openProfilePage: jest.fn(),
    updateAgentPrompt: jest.fn(),
}));

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof ReactNavigation>('@react-navigation/native');
    return {
        ...actualNav,
        useRoute: jest.fn(() => ({params: {}})),
        createNavigationContainerRef: () => ({
            getState: () => jest.fn(),
            // useRootNavigationState reads the ref on mount and subscribes to it, so the stub has to answer both.
            isReady: () => false,
            addListener: () => () => {},
        }),
        usePreventRemove: jest.fn(),
    };
});

// Expose the indicator status so tests can distinguish phone errors from address reminders.
jest.mock('@components/MenuItem/leaves/trailing/icons/MenuItemBrickRoadIndicator', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {Text} = jest.requireActual<{Text: typeof ReactNativeText}>('react-native');
    return ({status}: {status: ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS>}) => ReactMock.createElement(Text, null, `${status}-brickRoadIndicator`);
});

describe('ProfilePage contact method indicator', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        return Onyx.clear();
    });

    function renderPage() {
        return render(
            <NavigationContainer>
                <ComposeProviders components={[OnyxListItemProvider, DelegateNoAccessModalProvider]}>
                    <ProfilePage
                        // @ts-expect-error - route typing is not necessary for this test
                        route={{}}
                        navigation={{}}
                    />
                </ComposeProviders>
            </NavigationContainer>,
        );
    }

    it('shows error when login list has errors', async () => {
        const email = 'user@example.com';

        // Current user provided by mocked hook uses the same email
        Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${email}`]: {
                partnerID: 1,
                partnerUserID: email,
                validatedDate: '',
                errorFields: {addedLogin: {message: 'oops'}},
            },
        });
        await waitForBatchedUpdates();

        renderPage();

        // Description for contact methods is 'contacts.contactMethods' via mocked translate
        const node = screen.getByText('error-brickRoadIndicator');
        expect(node).toBeDefined();

        // Verify that RBR disappears
        Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${email}`]: {
                partnerID: 1,
                partnerUserID: email,
                validatedDate: '2024-02-02',
                errorFields: null,
            },
        });

        await waitFor(() => {
            // The row keeps rendering, but with nothing left to flag the indicator leaf unmounts
            expect(screen.getByTestId('contact-method-menu-item')).toBeDefined();
            expect(screen.queryByText('error-brickRoadIndicator')).toBeNull();
        });
    });

    it('shows info when there is an unvalidated secondary login', async () => {
        const defaultEmail = 'user@example.com';
        const otherEmail = 'other@example.com';
        Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${defaultEmail}`]: {
                partnerID: 1,
                partnerUserID: defaultEmail,
                validatedDate: '2024-01-01',
            },
            [`1_${otherEmail}`]: {
                partnerID: 1,
                partnerUserID: otherEmail,
                validatedDate: '',
            },
        });
        await waitForBatchedUpdates();

        renderPage();

        const node = screen.getByText('info-brickRoadIndicator');
        expect(node).toBeDefined();

        // Verify that GBR disappears
        Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${otherEmail}`]: {
                partnerID: 1,
                partnerUserID: otherEmail,
                validatedDate: '2024-02-02',
            },
        });

        await waitFor(() => {
            // The row keeps rendering, but with nothing left to flag the indicator leaf unmounts
            expect(screen.getByTestId('contact-method-menu-item')).toBeDefined();
            expect(screen.queryByText('info-brickRoadIndicator')).toBeNull();
        });
    });
});

const Stack = createPlatformStackNavigator<SettingsSplitNavigatorParamList>();

const renderPageWithNavigation = (initialRouteName: typeof SCREENS.SETTINGS.PROFILE.ROOT, page = ProfilePage) => {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator initialRouteName={initialRouteName}>
                        <Stack.Screen
                            name={SCREENS.SETTINGS.PROFILE.ROOT}
                            component={page}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
};

describe('ProfilePage - agent account', () => {
    beforeAll(async () => {
        Onyx.init({
            keys: ONYXKEYS,
        });

        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, 'en' as const);
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        jest.clearAllMocks();
        mockAgentPromptScrollPlatform = 'ios';
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    async function setupUser(email: string, isCustomAgent = false) {
        const accountID = 123;
        await TestHelper.signInWithTestUser(accountID, email);

        const personalDetails: PersonalDetailsList = {
            [accountID]: {
                accountID,
                login: email,
                displayName: email,
                avatar: 'https://example.com/avatar.png',
                avatarThumbnail: 'https://example.com/avatar.png',
                isCustomAgent,
            } as PersonalDetails,
        };

        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        await waitForBatchedUpdatesWithAct();
    }

    it('clears the Display name indicator after only a first name is saved', async () => {
        // Given a loaded user without a first or last name.
        await setupUser('user@expensify.com');
        const accountID = 123;
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[accountID]: {firstName: '', lastName: ''}});
        });
        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByTestId('display-name-menu-item')).toHaveTextContent(/info-brickRoadIndicator/);

        // When saving the required first name updates the record while the optional last name stays empty.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[accountID]: {firstName: 'Ada', lastName: ''}});
        });

        // Then the Display name indicator clears reactively.
        await waitFor(() => expect(screen.getByTestId('display-name-menu-item')).not.toHaveTextContent(/info-brickRoadIndicator/));
    });

    it('uses the translated name for the status message field', async () => {
        // Given an English-speaking user whose status can be edited
        await setupUser('user@expensify.com');
        // When the actual Status page and its text input render
        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT, StatusPage);
        await waitForBatchedUpdatesWithAct();
        // Then the field is named by its visible label, not the internal form ID
        expect(screen.getByLabelText('Message')).toBeOnTheScreen();
    });

    it('shows contact methods and private section but hides pronouns and timezone for agent account', async () => {
        await setupUser('testbot_123@expensify.ai', true);

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId('contact-method-menu-item')).toBeDefined();
        expect(screen.queryByTestId('pronouns-menu-item')).toBeNull();
        expect(screen.queryByTestId('timezone-menu-item')).toBeNull();
        expect(screen.getByText('Private')).toBeDefined();
    });

    it('opens private details only once while navigation is pending', async () => {
        // Given a signed-in user whose private rows can be edited.
        await setupUser('user@expensify.com');
        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();
        jest.mocked(Navigation.navigate).mockClear();

        // When two private rows are pressed before the first navigation finishes.
        fireEvent.press(screen.getByTestId('legal-name-menu-item'), {nativeEvent: {}, preventDefault: jest.fn()});
        fireEvent.press(screen.getByTestId('address-menu-item'), {nativeEvent: {}, preventDefault: jest.fn()});

        // Then a second private-details screen is not pushed on top of the first.
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
    });

    it('names the workspace that calculates commuter exclusions from the home address', async () => {
        await setupUser('user@expensify.com');
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {
                id: '1',
                name: 'Boulder Development',
                areDistanceRatesEnabled: true,
                commuterExclusions: {method: 'homeAndOffice'},
            });
        });

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId('address-menu-item')).toHaveTextContent(/info-brickRoadIndicator/);
        expect(screen.getByTestId('address-menu-item')).toHaveTextContent(/Boulder Development uses this address for commuter exclusions\./);
    });

    it('does not mention commuter exclusions when no workspace calculates them from the home address', async () => {
        await setupUser('user@expensify.com');
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {
                id: '1',
                name: 'Boulder Development',
                commuterExclusions: {method: 'fixedDistance', fixedDistance: 1, fixedDistanceUnit: 'mi'},
            });
        });

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId('address-menu-item')).toBeDefined();
        expect(screen.queryByText('Boulder Development uses this address for commuter exclusions.')).toBeNull();
    });

    it('shows the commuter exclusion indicator when distance rates are disabled but the setting remains active', async () => {
        await setupUser('user@expensify.com');
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {
                id: '1',
                name: 'Boulder Development',
                areDistanceRatesEnabled: false,
                commuterExclusions: {method: 'homeAndOffice'},
            });
        });

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId('address-menu-item')).toHaveTextContent(/info-brickRoadIndicator/);
        expect(screen.getByTestId('address-menu-item')).toHaveTextContent(/Boulder Development uses this address for commuter exclusions\./);
    });

    it('shows contact methods, pronouns, timezone and private section for non-agent account', async () => {
        await setupUser('user@expensify.com');

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId('contact-method-menu-item')).toBeDefined();
        expect(screen.getByTestId('pronouns-menu-item')).toBeDefined();
        expect(screen.getByTestId('timezone-menu-item')).toBeDefined();
        expect(screen.getByText('Private')).toBeDefined();
    });

    it('opens the vacation delegate form from the row when no delegate is set', async () => {
        // Given a user with no vacation delegate
        await setupUser('user@expensify.com');

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        // When the vacation delegate row is pressed
        // MenuItem only forwards the press to onPress when it receives an event, so pass a minimal one.
        fireEvent.press(screen.getByTestId('vacation-delegate-menu-item'), {nativeEvent: {}, preventDefault: jest.fn()});
        await waitForBatchedUpdatesWithAct();

        // Then the form opens with Choose delegate unselected, so the member and the clear after date are picked on one screen
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_VACATION_DELEGATE);
        expect(Navigation.navigate).not.toHaveBeenCalledWith(ROUTES.SETTINGS_VACATION_DELEGATE_SELECT);
    });

    it('shows the vacation delegate and when it clears, and opens the form from the row', async () => {
        // Given a user whose vacation delegate clears in the future
        await setupUser('user@expensify.com');
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {creator: 'user@expensify.com', delegate: 'delegate@expensify.com', clearAfter: '2999-01-02 07:59:59'});
        });

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        // Then the row shows the delegate and the end date, so the user can see reports are routed elsewhere
        expect(screen.getByText('delegate@expensify.com')).toBeDefined();
        expect(screen.getByText(/^Until /)).toBeDefined();

        // When the row is pressed
        fireEvent.press(screen.getByTestId('vacation-delegate-menu-item'), {nativeEvent: {}, preventDefault: jest.fn()});
        await waitForBatchedUpdatesWithAct();

        // Then the form opens, where the date can be changed or the delegate removed
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_VACATION_DELEGATE);
    });

    it('shows AI prompt section with prompt text for agent account', async () => {
        const accountID = 123;
        await setupUser('testbot_123@expensify.ai', true);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`, {
                prompt: 'Reject gambling expenses.',
                pendingAction: null,
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId('ai-prompt-input')).toBeDefined();
        expect(screen.getByTestId('ai-prompt-input').props.value).toBe('Reject gambling expenses.');
        expect(screen.getByTestId('save-prompt-button')).toBeDefined();
    });

    it('hides AI prompt section for non-agent account', async () => {
        await setupUser('user@expensify.com');

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByTestId('ai-prompt-input')).toBeNull();
        expect(screen.queryByTestId('save-prompt-button')).toBeNull();
    });

    it.each([
        ['an agent account, so hardware Tab still brings the rows above the AI prompt into view', 'testbot_123@expensify.ai', true],
        ['a regular account', 'user@expensify.com', false],
    ])('keeps Android focus scrolling for %s', async (_, email, isCustomAgent) => {
        // Given the Profile page of that account
        await setupUser(email, isCustomAgent);

        // When it renders
        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        // Then Android's scroll to the focused child stays on, as the AI prompt leaves short windows to it instead of fighting it
        const [scrollView] = screen.UNSAFE_root.findAll((node) => String(node.type) === 'RCTScrollView');
        expect(scrollView).toBeDefined();
        expect(scrollView?.props.scrollsChildToFocus).not.toBe(false);
    });

    it('scrolls to Save again when the focused AI prompt changes height', async () => {
        // Given an agent profile on Android whose AI prompt is being edited
        mockAgentPromptScrollPlatform = 'android';
        await setupUser('testbot_123@expensify.ai', true);
        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();
        const prompt = screen.getByTestId('ai-prompt-input');
        const promptContainer = screen.UNSAFE_getAllByType(View).find((view) => {
            const child: unknown = view.props.children;
            return React.isValidElement<{testID?: string}>(child) && child.props.testID === 'ai-prompt-input';
        });
        if (!promptContainer) {
            throw new Error('Prompt container not found');
        }
        fireEvent(prompt, 'focus');
        jest.mocked(scrollToMultilineInput).mockClear();

        // When a typed line or a rotation changes the prompt's height without a new focus event
        fireEvent(promptContainer, 'layout', {nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 120}}});

        // Then the page scrolls to its end again, so the typed line and Save stay above the keyboard
        expect(scrollToMultilineInput).toHaveBeenLastCalledWith(expect.anything(), true, Number.MAX_SAFE_INTEGER, {shouldIgnoreEarlierDrag: true});

        // When editing ends, a later layout change must keep the user's scroll position
        fireEvent(prompt, 'blur');
        jest.mocked(scrollToMultilineInput).mockClear();
        fireEvent(promptContainer, 'layout', {nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 140}}});

        // Then the page doesn't scroll
        expect(scrollToMultilineInput).not.toHaveBeenCalled();
    });

    it('brings Save back on typing in the AI prompt, once the user dragged the page away', async () => {
        // Given an agent profile on Android whose AI prompt is being edited
        mockAgentPromptScrollPlatform = 'android';
        await setupUser('testbot_123@expensify.ai', true);
        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();
        jest.mocked(scrollToMultilineInput).mockClear();

        // When the user types, which sends no focus event
        fireEvent.changeText(screen.getByTestId('ai-prompt-input'), 'Updated prompt text');

        // Then the page asks for a scroll to its end that only runs after a drag, so typing in place leaves it still
        expect(scrollToMultilineInput).toHaveBeenLastCalledWith(expect.anything(), true, Number.MAX_SAFE_INTEGER, {shouldScrollOnlyAfterDrag: true});
    });

    it('scrolls the AI prompt only on focus on iOS, so editing an early line of a long prompt keeps it in view', async () => {
        // Given an agent profile on iOS, where the page scrolls to its end with no scroll to the caret to fall back on
        mockAgentPromptScrollPlatform = 'ios';
        await setupUser('testbot_123@expensify.ai', true);
        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();
        const prompt = screen.getByTestId('ai-prompt-input');
        const promptContainer = screen.UNSAFE_getAllByType(View).find((view) => {
            const child: unknown = view.props.children;
            return React.isValidElement<{testID?: string}>(child) && child.props.testID === 'ai-prompt-input';
        });
        if (!promptContainer) {
            throw new Error('Prompt container not found');
        }
        fireEvent(prompt, 'focus');
        jest.mocked(scrollToMultilineInput).mockClear();

        // When the user, scrolled up to an early line, types and adds a line
        fireEvent.changeText(prompt, 'Updated prompt text');
        fireEvent(promptContainer, 'layout', {nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 120}}});

        // Then the page stays where the user put it, as on staging, instead of jumping to its end past the edited line
        expect(scrollToMultilineInput).not.toHaveBeenCalled();
    });

    it('allows an AI prompt longer than a chat comment', async () => {
        // Given an agent account, whose profile shows a markdown prompt input that otherwise falls back to the chat comment limit
        await setupUser('testbot_123@expensify.ai', true);

        // When the profile page renders
        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        // Then the prompt input uses the agent prompt limit, so a prompt longer than a chat comment is not cut off
        expect(screen.getByTestId('ai-prompt-input').props.maxLength).toBe(CONST.AGENT_PROMPT_MAX_LENGTH);
    });

    it('calls openProfilePage on mount for agent account', async () => {
        const mockOpenProfilePage = jest.mocked(AgentActions.openProfilePage);
        await setupUser('testbot_123@expensify.ai', true);

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        expect(mockOpenProfilePage).toHaveBeenCalledTimes(1);
    });

    it('does not call openProfilePage on mount for non-agent account', async () => {
        const mockOpenProfilePage = jest.mocked(AgentActions.openProfilePage);
        await setupUser('user@expensify.com');

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        expect(mockOpenProfilePage).not.toHaveBeenCalled();
    });

    it('calls updateAgentPrompt when saving non-empty prompt', async () => {
        const accountID = 123;
        const mockUpdateAgentPrompt = jest.mocked(AgentActions.updateAgentPrompt);
        await setupUser('testbot_123@expensify.ai', true);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`, {
                prompt: 'Reject gambling expenses.',
                pendingAction: null,
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        fireEvent.changeText(screen.getByTestId('ai-prompt-input'), 'Updated prompt text');
        fireEvent.press(screen.getByTestId('save-prompt-button'));
        await waitForBatchedUpdatesWithAct();

        expect(mockUpdateAgentPrompt).toHaveBeenCalledWith(accountID, 'Updated prompt text', 'Reject gambling expenses.');
        expect(screen.getByTestId('ai-prompt-input')).toBeDefined();
    });

    it('does not show loading state on save button for a pending prompt update that was not user-initiated', async () => {
        const accountID = 123;
        await setupUser('testbot_123@expensify.ai', true);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`, {
                prompt: 'Reject gambling expenses.',
                pendingAction: 'update',
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        const saveButtonAccessibilityState: unknown = screen.getByTestId('save-prompt-button').props.accessibilityState;
        expect(isObject(saveButtonAccessibilityState) ? saveButtonAccessibilityState.disabled : undefined).toBe(false);
    });

    it('shows loading state on save button while a user-initiated prompt update is pending', async () => {
        const accountID = 123;
        await setupUser('testbot_123@expensify.ai', true);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`, {
                prompt: 'Reject gambling expenses.',
                pendingAction: null,
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        fireEvent.changeText(screen.getByTestId('ai-prompt-input'), 'Updated prompt text');
        fireEvent.press(screen.getByTestId('save-prompt-button'));

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`, {
                prompt: 'Updated prompt text',
                pendingAction: 'update',
            });
        });
        await waitForBatchedUpdatesWithAct();

        const saveButtonAccessibilityState: unknown = screen.getByTestId('save-prompt-button').props.accessibilityState;
        expect(isObject(saveButtonAccessibilityState) ? saveButtonAccessibilityState.disabled : undefined).toBe(true);
    });

    it('allows re-saving an edited prompt while offline even when a previous save is still pending', async () => {
        const accountID = 123;
        const mockUpdateAgentPrompt = jest.mocked(AgentActions.updateAgentPrompt);
        await setupUser('testbot_123@expensify.ai', true);

        await act(async () => {
            // Simulate a first offline save that is queued but not yet replayed: pendingAction stays 'update',
            // so isSaving is true. The button is intentionally not disabled while offline.
            await Onyx.merge(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`, {
                prompt: 'First offline edit.',
                pendingAction: 'update',
            });
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        });
        await waitForBatchedUpdatesWithAct();

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        fireEvent.changeText(screen.getByTestId('ai-prompt-input'), 'Second offline edit.');
        fireEvent.press(screen.getByTestId('save-prompt-button'));
        await waitForBatchedUpdatesWithAct();

        expect(mockUpdateAgentPrompt).toHaveBeenCalledWith(accountID, 'Second offline edit.', 'First offline edit.');
    });

    it('clears save loader when network drops mid-save', async () => {
        const accountID = 123;
        await setupUser('testbot_123@expensify.ai', true);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`, {
                prompt: 'Reject gambling expenses.',
                pendingAction: null,
            });
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: false});
        });
        await waitForBatchedUpdatesWithAct();

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        fireEvent.changeText(screen.getByTestId('ai-prompt-input'), 'Updated prompt text');
        fireEvent.press(screen.getByTestId('save-prompt-button'));

        // Optimistic write sets pendingAction='update' so the user-initiated save shows the loader.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`, {
                prompt: 'Updated prompt text',
                pendingAction: 'update',
            });
        });
        await waitForBatchedUpdatesWithAct();

        const loadingButtonAccessibilityState: unknown = screen.getByTestId('save-prompt-button').props.accessibilityState;
        expect(isObject(loadingButtonAccessibilityState) ? loadingButtonAccessibilityState.disabled : undefined).toBe(true);

        // Network drops while the request is still in flight: pendingAction stays 'update'.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        });
        await waitForBatchedUpdatesWithAct();

        const offlineButtonAccessibilityState: unknown = screen.getByTestId('save-prompt-button').props.accessibilityState;
        expect(isObject(offlineButtonAccessibilityState) ? offlineButtonAccessibilityState.disabled : undefined).toBe(false);
    });

    it('does not call updateAgentPrompt when saving blank prompt', async () => {
        const accountID = 123;
        const mockUpdateAgentPrompt = jest.mocked(AgentActions.updateAgentPrompt);
        await setupUser('testbot_123@expensify.ai', true);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`, {
                prompt: 'Reject gambling expenses.',
                pendingAction: null,
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);
        await waitForBatchedUpdatesWithAct();

        fireEvent.changeText(screen.getByTestId('ai-prompt-input'), '   ');
        fireEvent.press(screen.getByTestId('save-prompt-button'));
        await waitForBatchedUpdatesWithAct();

        expect(mockUpdateAgentPrompt).not.toHaveBeenCalled();
        expect(screen.getByTestId('ai-prompt-input')).toBeDefined();
    });
});

const PublicProfileStack = createPlatformStackNavigator<ProfileNavigatorParamList>();

const CURRENT_USER_ACCOUNT_ID = 1;
const CURRENT_USER_EMAIL = 'current@expensify.com';
const PUBLIC_PROFILE_ACCOUNT_ID = 123;

describe('ProfilePage - See chat history', () => {
    beforeAll(async () => {
        Onyx.init({
            keys: ONYXKEYS,
        });

        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, 'en' as const);
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    async function setUpPublicProfile(login: string) {
        await TestHelper.signInWithTestUser(CURRENT_USER_ACCOUNT_ID, CURRENT_USER_EMAIL);

        const personalDetails: PersonalDetailsList = {
            [CURRENT_USER_ACCOUNT_ID]: {
                accountID: CURRENT_USER_ACCOUNT_ID,
                login: CURRENT_USER_EMAIL,
                displayName: CURRENT_USER_EMAIL,
            } as PersonalDetails,
            [PUBLIC_PROFILE_ACCOUNT_ID]: {
                accountID: PUBLIC_PROFILE_ACCOUNT_ID,
                login,
                displayName: login,
                avatar: 'https://example.com/avatar.png',
            } as PersonalDetails,
        };

        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });
        await waitForBatchedUpdatesWithAct();
    }

    function renderPublicProfilePage(accountIDParam?: string) {
        return render(
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
                <PortalProvider>
                    <NavigationContainer>
                        <PublicProfileStack.Navigator>
                            <PublicProfileStack.Screen
                                name={SCREENS.DYNAMIC_PROFILE}
                                component={PublicProfilePage}
                                initialParams={{accountID: accountIDParam ?? String(PUBLIC_PROFILE_ACCOUNT_ID), reportID: ''}}
                            />
                        </PublicProfileStack.Navigator>
                    </NavigationContainer>
                </PortalProvider>
            </ComposeProviders>,
        );
    }

    it('shows the search entry for a regular user', async () => {
        await setUpPublicProfile('user@expensify.com');

        renderPublicProfilePage();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText('See chat history')).toBeOnTheScreen();
        expect(screen.queryByText('View agent history')).not.toBeOnTheScreen();
    });

    it('shows the agent wording for an agent account', async () => {
        await setUpPublicProfile('agent_456@expensify.ai');

        renderPublicProfilePage();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText('View agent history')).toBeOnTheScreen();
        expect(screen.queryByText('See chat history')).not.toBeOnTheScreen();
    });

    it('navigates to a chat search filtered by the profile account when pressed', async () => {
        await setUpPublicProfile('user@expensify.com');

        renderPublicProfilePage();
        await waitForBatchedUpdatesWithAct();

        // MenuItem only forwards the press to onPress when it receives an event, so pass a minimal one.
        fireEvent.press(screen.getByText('See chat history'), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        expect(Navigation.revealRouteBeforeDismissingModal).toHaveBeenCalledWith(
            ROUTES.SEARCH_ROOT.getRoute({
                query: `type:${CONST.SEARCH.DATA_TYPES.CHAT} from:${PUBLIC_PROFILE_ACCOUNT_ID}`,
                rawQuery: `type:${CONST.SEARCH.DATA_TYPES.CHAT} from:${PUBLIC_PROFILE_ACCOUNT_ID}`,
            }),
        );
    });

    it('hides the search entry for an anonymous session', async () => {
        await setUpPublicProfile('user@expensify.com');

        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
        });
        await waitForBatchedUpdatesWithAct();

        renderPublicProfilePage();
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByText('See chat history')).not.toBeOnTheScreen();
    });

    it.each(['0', 'not-a-number'])('hides the search entry for the invalid accountID %s', async (invalidAccountID) => {
        await setUpPublicProfile('user@expensify.com');

        renderPublicProfilePage(invalidAccountID);
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByText('See chat history')).not.toBeOnTheScreen();
        expect(screen.queryByText('View agent history')).not.toBeOnTheScreen();
    });
});

describe('ProfilePage - own profile self DM', () => {
    const STORED_SELF_DM_REPORT_ID = '9001';
    const FOUND_SELF_DM_REPORT_ID = '9002';

    beforeAll(async () => {
        Onyx.init({
            keys: ONYXKEYS,
        });

        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, 'en' as const);
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    async function setUpOwnProfile() {
        await TestHelper.signInWithTestUser(CURRENT_USER_ACCOUNT_ID, CURRENT_USER_EMAIL);

        const personalDetails: PersonalDetailsList = {
            [CURRENT_USER_ACCOUNT_ID]: {
                accountID: CURRENT_USER_ACCOUNT_ID,
                login: CURRENT_USER_EMAIL,
                displayName: CURRENT_USER_EMAIL,
            },
        };

        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });
        await waitForBatchedUpdatesWithAct();
    }

    async function addSelfDMReport(reportID: string) {
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
                reportID,
                chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                type: CONST.REPORT.TYPE.CHAT,
                participants: {[CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}},
            });
        });
        await waitForBatchedUpdatesWithAct();
    }

    async function setStoredSelfDMReportID(reportID: string) {
        await act(async () => {
            await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, reportID);
        });
        await waitForBatchedUpdatesWithAct();
    }

    function renderOwnProfilePage() {
        return render(
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
                <PortalProvider>
                    <NavigationContainer>
                        <PublicProfileStack.Navigator>
                            <PublicProfileStack.Screen
                                name={SCREENS.DYNAMIC_PROFILE}
                                component={PublicProfilePage}
                                initialParams={{accountID: String(CURRENT_USER_ACCOUNT_ID), reportID: ''}}
                            />
                        </PublicProfileStack.Navigator>
                    </NavigationContainer>
                </PortalProvider>
            </ComposeProviders>,
        );
    }

    async function pressMessage() {
        // MenuItem only forwards the press to onPress when it receives an event, so pass a minimal one.
        fireEvent.press(screen.getByText('Message'), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();
    }

    it('opens the self DM from the stored self DM report ID', async () => {
        // Given the current user's stored self DM report ID and its report, plus another self DM-like report in the collection
        await setUpOwnProfile();
        await addSelfDMReport(STORED_SELF_DM_REPORT_ID);
        await addSelfDMReport(FOUND_SELF_DM_REPORT_ID);
        await setStoredSelfDMReportID(STORED_SELF_DM_REPORT_ID);

        // When the user opens their own profile and presses Message
        renderOwnProfilePage();
        await waitForBatchedUpdatesWithAct();
        await pressMessage();

        // Then the stored self DM opens, because the stored ID takes precedence over scanning the report collection
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(STORED_SELF_DM_REPORT_ID));
    });

    it('opens the self DM found in the report collection when no self DM report ID is stored', async () => {
        // Given a self DM in the report collection but no stored self DM report ID
        await setUpOwnProfile();
        await addSelfDMReport(FOUND_SELF_DM_REPORT_ID);

        // When the user opens their own profile and presses Message
        renderOwnProfilePage();
        await waitForBatchedUpdatesWithAct();
        await pressMessage();

        // Then the self DM from the collection opens, so accounts that loaded reports before the ID still reach their personal space
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(FOUND_SELF_DM_REPORT_ID));
    });

    it('hides the Message action when the user has no self DM', async () => {
        // Given an account without a self DM
        await setUpOwnProfile();

        // When the user opens their own profile
        renderOwnProfilePage();
        await waitForBatchedUpdatesWithAct();

        // Then Message is hidden, because a self DM must not be created optimistically from the profile
        expect(screen.queryByText('Message')).not.toBeOnTheScreen();
    });

    it('shows the Message action once the self DM report ID arrives after the page is open', async () => {
        // Given the own profile is open before the self DM report ID is known
        await setUpOwnProfile();
        renderOwnProfilePage();
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText('Message')).not.toBeOnTheScreen();

        // When the self DM report and its stored ID are loaded
        await addSelfDMReport(STORED_SELF_DM_REPORT_ID);
        await setStoredSelfDMReportID(STORED_SELF_DM_REPORT_ID);
        await pressMessage();

        // Then the stored self DM opens without remounting the page, because the self DM can finish loading after the profile is shown
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(STORED_SELF_DM_REPORT_ID));
    });
});

describe('ProfilePage - SMS domain handling', () => {
    beforeAll(async () => {
        Onyx.init({
            keys: ONYXKEYS,
        });

        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, 'en' as const);
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('should not display @expensify.sms domain for phone number users', async () => {
        const phoneNumber = '+15857527441';
        const accountID = 123;

        await TestHelper.signInWithTestUser(accountID, `${phoneNumber}@expensify.sms`);

        const personalDetails: PersonalDetailsList = {
            [accountID]: {
                accountID,
                login: `${phoneNumber}@expensify.sms`,
                displayName: `${phoneNumber}@expensify.sms`,
                avatar: 'https://example.com/avatar.png',
                avatarThumbnail: 'https://example.com/avatar.png',
            } as PersonalDetails,
        };

        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        await waitForBatchedUpdatesWithAct();

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);

        await waitForBatchedUpdatesWithAct();

        // Get the component tree and stringify to check for @expensify.sms
        const tree = screen.toJSON();
        const treeString = JSON.stringify(tree);

        // Verify @expensify.sms is NOT present in the display name field
        // The display name field should show the formatted phone number without the domain
        expect(treeString).not.toContain(`${phoneNumber}@expensify.sms`);
        expect(treeString).not.toContain('@expensify.sms');
    });

    it('should not display @expensify.sms domain when user has custom display name', async () => {
        const phoneNumber = '+15857527441';
        const accountID = 123;
        const customDisplayName = 'John Doe';

        await TestHelper.signInWithTestUser(accountID, `${phoneNumber}@expensify.sms`);

        const personalDetails: PersonalDetailsList = {
            [accountID]: {
                accountID,
                login: `${phoneNumber}@expensify.sms`,
                displayName: customDisplayName,
                firstName: 'John',
                lastName: 'Doe',
                avatar: 'https://example.com/avatar.png',
                avatarThumbnail: 'https://example.com/avatar.png',
            } as PersonalDetails,
        };

        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        });

        await waitForBatchedUpdatesWithAct();

        renderPageWithNavigation(SCREENS.SETTINGS.PROFILE.ROOT);

        await waitForBatchedUpdatesWithAct();

        // Verify @expensify.sms is NOT present anywhere on the page
        const tree = screen.toJSON();
        const treeString = JSON.stringify(tree);
        expect(treeString).not.toContain('@expensify.sms');
        expect(treeString).not.toContain(`${phoneNumber}@expensify.sms`);
    });
});
