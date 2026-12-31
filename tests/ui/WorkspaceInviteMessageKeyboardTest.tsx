import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import type {KeyboardAvoidingViewProps} from '@components/KeyboardAvoidingView/types';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import WorkspaceInviteMessageComponent from '@pages/workspace/members/WorkspaceInviteMessageComponent';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';

import type * as NativeNavigation from '@react-navigation/native';
import type ReactNative from 'react-native';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import {TextInput} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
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
    useSplashScreenState: () => ({splashScreenState: 'hidden'}),
    useSplashScreenActions: () => ({setSplashScreenState: jest.fn()}),
}));

let mockKeyboardAvoidingViewProps: KeyboardAvoidingViewProps | undefined;
jest.mock('@components/KeyboardAvoidingView', () => {
    const RN = jest.requireActual<typeof ReactNative>('react-native');
    return ({children, ...props}: KeyboardAvoidingViewProps) => {
        mockKeyboardAvoidingViewProps = props;
        return <RN.View>{children}</RN.View>;
    };
});

const policy = createMock<Policy>({
    id: POLICY_ID,
    name: 'Test Workspace',
    type: CONST.POLICY.TYPE.CORPORATE,
    role: CONST.POLICY.ROLE.ADMIN,
    owner: ADMIN_EMAIL,
    outputCurrency: 'USD',
    employeeList: {[ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN}},
});
const currentUserPersonalDetails = createMock<CurrentUserPersonalDetails>({accountID: ADMIN_ACCOUNT_ID, login: ADMIN_EMAIL, email: ADMIN_EMAIL, displayName: 'admin'});

async function renderPage() {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, PersonalDetailsByLoginProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer>
                        <WorkspaceInviteMessageComponent
                            policy={policy}
                            policyID={POLICY_ID}
                            backTo={ROUTES.WORKSPACE_MEMBERS.getRoute(POLICY_ID)}
                            currentUserPersonalDetails={currentUserPersonalDetails}
                        />
                    </NavigationContainer>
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
        mockKeyboardAvoidingViewProps = undefined;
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

    it('ends the form at the top of the keyboard', async () => {
        // Given the page is open
        await renderPage();

        // Then the bottom safe area isn't taken off the space left for the keyboard. Android scrolls to the line being typed
        // only as far as the bottom of the form, so a form that continues behind the keyboard hides that line
        expect(mockKeyboardAvoidingViewProps?.shouldOffsetBottomSafeAreaPadding).toBe(false);
    });
});
