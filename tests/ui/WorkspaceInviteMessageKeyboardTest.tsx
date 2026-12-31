import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import type {KeyboardAvoidingViewProps} from '@components/KeyboardAvoidingView/types';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import useAccessibilityFocus from '@hooks/useAccessibilityFocus';

import * as Browser from '@libs/Browser';
import * as getPlatformModule from '@libs/getPlatform';
import {NarrowPaneContextProvider} from '@libs/Navigation/AppNavigator/Navigators/NarrowPaneContext';

import CompanyCardInviteStep from '@pages/workspace/companyCards/assignCard/InviteNewMemberStep';
import ExpensifyCardInviteStep from '@pages/workspace/expensifyCard/issueNew/InviteNewMemberStep';
import WorkspaceInviteMessageComponent from '@pages/workspace/members/WorkspaceInviteMessageComponent';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';

import type * as NativeNavigation from '@react-navigation/native';
import type {ComponentProps} from 'react';
import type ReactNative from 'react-native';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import {TextInput} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import isPinnedToBottom from '../utils/isPinnedToBottom';
import {buildPersonalDetails, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'invite-keyboard-test-policy';
const ADMIN_EMAIL = 'admin@example.com';
const ADMIN_ACCOUNT_ID = 1;
const INVITEE_EMAIL = 'invitee@example.com';
const INVITEE_ACCOUNT_ID = 2;

const mockTransitionEndListeners = new Set<(event?: {data?: {closing?: boolean}}) => void>();
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useNavigation: () => ({
        addListener: (eventName: string, listener: () => void) => {
            if (eventName === 'transitionEnd') {
                mockTransitionEndListeners.add(listener);
            }
            return () => mockTransitionEndListeners.delete(listener);
        },
        isFocused: () => true,
    }),
    useRoute: () => ({key: 'invite-message', name: 'InviteMessage'}),
    useFocusEffect: (effect: () => void) => jest.requireActual<typeof React>('react').useEffect(effect, [effect]),
    useIsFocused: () => true,
    usePreventRemove: jest.fn(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    dismissModal: jest.fn(),
    isTopmostRouteModalScreen: jest.fn(() => false),
}));

// Auto-focus waits for the splash screen to be gone
jest.mock('@src/SplashScreenStateContext', () => ({
    useSplashScreenState: () => ({splashScreenState: jest.requireActual<{default: typeof CONST}>('@src/CONST').default.BOOT_SPLASH_STATE.HIDDEN}),
    useSplashScreenActions: () => ({setSplashScreenState: jest.fn()}),
}));

jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: true, isSmallScreenWidth: true}));
jest.mock('@hooks/useAccessibilityFocus', () => jest.fn());

const mockScroll = {
    scrollViewRef: {current: null},
    messageBoxRef: {current: null},
    startScrolling: jest.fn(),
    stopScrolling: jest.fn(),
    scrollToMessage: jest.fn(),
};
jest.mock('@pages/workspace/members/useScrollToInviteMessage', () => () => mockScroll);

// The card steps nest one screen in another, so there can be several
const mockKeyboardAvoidingViewProps: KeyboardAvoidingViewProps[] = [];
jest.mock('@components/KeyboardAvoidingView', () => {
    const RN = jest.requireActual<typeof ReactNative>('react-native');
    return ({children, ...props}: KeyboardAvoidingViewProps) => {
        mockKeyboardAvoidingViewProps.push(props);
        return <RN.View>{children}</RN.View>;
    };
});

const policy = createMock<Policy>({
    id: POLICY_ID,
    name: 'Test Workspace',
    type: CONST.POLICY.TYPE.CORPORATE,
    role: CONST.POLICY.ROLE.ADMIN,
    owner: ADMIN_EMAIL,
    outputCurrency: CONST.CURRENCY.USD,
    areCompanyCardsEnabled: true,
    areExpensifyCardsEnabled: true,
    employeeList: {[ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN}},
});
const currentUserPersonalDetails = createMock<CurrentUserPersonalDetails>({accountID: ADMIN_ACCOUNT_ID, login: ADMIN_EMAIL, email: ADMIN_EMAIL, displayName: 'admin'});

const renderMembersPage = () => (
    <WorkspaceInviteMessageComponent
        policy={policy}
        policyID={POLICY_ID}
        backTo={ROUTES.WORKSPACE_MEMBERS.getRoute(POLICY_ID)}
        currentUserPersonalDetails={currentUserPersonalDetails}
    />
);
const pages: Array<[string, () => React.ReactElement, string]> = [
    ['workspace members', renderMembersPage, 'WorkspaceInviteMessageComponent'],
    [
        'company card',
        () => <CompanyCardInviteStep {...createMock<ComponentProps<typeof CompanyCardInviteStep>>({route: {params: {policyID: POLICY_ID, feed: 'vcf#1', cardID: '1'}}})} />,
        'InviteNewMemberStep',
    ],
    ['Expensify Card', () => <ExpensifyCardInviteStep {...createMock<ComponentProps<typeof ExpensifyCardInviteStep>>({route: {params: {policyID: POLICY_ID}}})} />, 'InviteNewMemberStep'],
];

async function renderPage(renderContent = renderMembersPage) {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, PersonalDetailsByLoginProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer>{renderContent()}</NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
}

describe('WorkspaceInviteMessageComponent - Keyboard', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockKeyboardAvoidingViewProps.length = 0;
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [ADMIN_ACCOUNT_ID]: buildPersonalDetails(ADMIN_EMAIL, ADMIN_ACCOUNT_ID, 'admin'),
                [INVITEE_ACCOUNT_ID]: buildPersonalDetails(INVITEE_EMAIL, INVITEE_ACCOUNT_ID, 'invitee'),
            });
            await Onyx.merge(ONYXKEYS.SESSION, {email: ADMIN_EMAIL, accountID: ADMIN_ACCOUNT_ID});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${POLICY_ID}`, {[INVITEE_EMAIL]: INVITEE_ACCOUNT_ID});
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('opens without focusing the message', async () => {
        // Given the focus method shared by every text input in tests. Jest resolves the iOS files, where moving the cursor to the end of the message also focuses it
        const focus = jest.spyOn(TextInput.prototype, 'focus');

        // When the page opens and its opening animation ends
        await renderPage();
        act(() => {
            for (const listener of mockTransitionEndListeners) {
                listener();
            }
        });
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByLabelText(translateLocal('workspace.inviteMessage.personalMessagePrompt'))).toBeOnTheScreen();

        // Then nothing takes focus, because the keyboard would hide the Invite button before the admin has seen the other fields
        expect(focus).not.toHaveBeenCalled();
    });

    it.each(pages)('ends the %s form at the top of the keyboard', async (_name, renderContent) => {
        // Given a phone, where the keyboard takes part of the page

        // When the page opens
        await renderPage(renderContent);
        expect(screen.getByLabelText(translateLocal('workspace.inviteMessage.personalMessagePrompt'))).toBeOnTheScreen();

        // Then the bottom safe area isn't taken off the space left for the keyboard. Android scrolls to the line being typed
        // only as far as the bottom of the form, so a form that continues behind the keyboard hides that line
        expect(mockKeyboardAvoidingViewProps.length).toBeGreaterThan(0);
        expect(mockKeyboardAvoidingViewProps.map((props) => props.shouldOffsetBottomSafeAreaPadding)).not.toContain(true);
    });

    it('scrolls to the message when it is focused, grows or changes after a drag', async () => {
        // Given the page is open
        await renderPage();
        const message = screen.getByLabelText(translateLocal('workspace.inviteMessage.personalMessagePrompt'));

        // Then the form's scroll view and the message are connected, because without them nothing scrolls
        expect(mockScroll.scrollViewRef.current).not.toBeNull();
        expect(mockScroll.messageBoxRef.current).not.toBeNull();

        // When the admin taps the message
        fireEvent(message, 'focus');

        // Then the form starts to follow it
        expect(mockScroll.startScrolling).toHaveBeenCalledTimes(1);

        // When a new line makes it taller, even after the admin dragged the form
        fireEvent(screen.getByTestId('invite-message-box'), 'layout', {nativeEvent: {layout: {x: 0, y: 0, width: 350, height: 90}}});

        // Then the form scrolls to it again
        expect(mockScroll.scrollToMessage).toHaveBeenLastCalledWith({shouldIgnoreEarlierDrag: true});

        // When the admin types
        fireEvent.changeText(message, 'Welcome');

        // Then the form only scrolls if it was dragged away, so typing doesn't move it
        expect(mockScroll.scrollToMessage).toHaveBeenLastCalledWith({shouldScrollOnlyAfterDrag: true});

        // When the message loses focus
        fireEvent(message, 'blur');
        await waitForBatchedUpdatesWithAct();

        // Then the form stops following it
        expect(mockScroll.stopScrolling).toHaveBeenCalledTimes(1);
    });

    it.each(pages)('keeps the offline indicator below the %s form', async (_name, renderContent) => {
        // Given a phone without a connection
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        });

        // When the page opens
        await renderPage(renderContent);

        // Then the indicator has its own space instead of floating over the bottom of the form, where the line being typed is
        expect(isPinnedToBottom(screen.getByText(translateLocal('common.youAppearToBeOffline')))).toBe(false);
    });

    it.each(pages)('moves focus to the header of the %s page on mobile web, not to a field', async (_name, renderContent, screenWithHeader) => {
        // Given a phone browser, where a page that opens moves focus to its first control for screen readers
        jest.spyOn(getPlatformModule, 'default').mockReturnValue(CONST.PLATFORM.WEB);
        jest.spyOn(Browser, 'isMobile').mockReturnValue(true);

        // When the page opens
        await renderPage(() => <NarrowPaneContextProvider>{renderContent()}</NarrowPaneContextProvider>);

        // Then only the screen with the header does that. In the card steps the form is in a screen of its own without a header,
        // and its first control can be the message
        const screensThatMoveFocus = new Set(
            jest
                .mocked(useAccessibilityFocus)
                .mock.calls.filter(([{shouldMoveAccessibilityFocus}]) => shouldMoveAccessibilityFocus)
                .map(([{ref}]) => ref),
        );
        expect(screensThatMoveFocus.size).toBe(1);
        expect([...screensThatMoveFocus].at(0)?.current).toHaveProperty('props.testID', screenWithHeader);
    });
});
