import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';

import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import Navigation from '@navigation/Navigation';
import type {SettingsNavigatorParamList} from '@navigation/types';

import DomainGroupCreatePage from '@pages/domain/Groups/DomainGroupCreatePage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import type * as MockReanimatedModalModule from '../utils/mockReanimatedModal';

import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// The mock finishes the modal's hide animation, so the confirm modal's promise resolves after a button press.
jest.mock('@components/Modal/ReanimatedModal', () => {
    const {default: MockReanimatedModal} = jest.requireActual<typeof MockReanimatedModalModule>('../utils/mockReanimatedModal');
    return MockReanimatedModal;
});

TestHelper.setupGlobalFetchMock();

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

const domainAccountID = 424242;
const currentUserAccountID = 1;
const domainKey = `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}` as const;
const domainMemberKey = `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}` as const;
// Literal key so it matches only the admin-permissions index signature on Domain, not the security-group one.
const adminAccessKey = `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}${currentUserAccountID}` as const;

// "Preferred Workspace" and "Card preferred workspace" both contain "preferred workspace"; anchor to the start of the
// label so each regex hits only its own switch. The card switch appends `, Locked` to its label when disabled.
const cardToggleName = () => new RegExp(`^${TestHelper.translateLocal('domain.groups.expensifyCardPreferredWorkspace')}`);
const lockedCardToggleName = () => new RegExp(`^${TestHelper.translateLocal('domain.groups.expensifyCardPreferredWorkspace')}.*${TestHelper.translateLocal('common.locked')}`);
const preferredWorkspaceToggleName = () => new RegExp(`^${TestHelper.translateLocal('domain.groups.preferredWorkspace')}`);

const renderPage = () =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer>
                        <Stack.Navigator initialRouteName={SCREENS.DOMAIN.GROUP_CREATE}>
                            <Stack.Screen
                                name={SCREENS.DOMAIN.GROUP_CREATE}
                                component={DomainGroupCreatePage}
                                initialParams={{domainAccountID}}
                            />
                        </Stack.Navigator>
                    </NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );

// The page renders only for a domain admin, and its "Preferred workspace" toggle needs a verified domain and an admin policy to be enabled.
const setupAdminDomain = async (validated = true) => {
    await TestHelper.signInWithTestUser(currentUserAccountID);
    const policy = {...LHNTestUtils.getFakePolicy(), role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.TEAM};
    await act(async () => {
        await Onyx.merge(domainKey, {validated, [adminAccessKey]: currentUserAccountID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
    });
    return policy;
};

beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
});

beforeEach(() => {
    jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue({
        shouldUseNarrowLayout: true,
        isSmallScreenWidth: true,
        isInNarrowPaneModal: false,
        isExtraSmallScreenHeight: false,
        isMediumScreenWidth: false,
        isLargeScreenWidth: false,
        isExtraLargeScreenWidth: false,
        isExtraSmallScreenWidth: false,
        isSmallScreen: true,
        onboardingIsMediumOrLargerScreenWidth: false,
        isInLandscapeMode: false,
    });
});

afterEach(async () => {
    await act(async () => {
        await Onyx.clear();
    });
    jest.clearAllMocks();
});

describe('DomainGroupCreatePage Preferred workspace toggle', () => {
    it('sends the admin of an unverified domain to domain verification instead of turning the toggle on', async () => {
        // Given an admin creating a group on a domain that is not verified
        await setupAdminDomain(false);
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        const {unmount} = renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the admin presses the locked preferred workspace toggle
        fireEvent.press(await screen.findByRole(CONST.ROLE.SWITCH, {name: preferredWorkspaceToggleName()}));
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('domain.groups.verifyDomainForPreferredWorkspaceMessage'))).toBeOnTheScreen();
        });

        // Then the toggle stays off, and confirming the prompt opens domain verification
        expect(screen.getByRole(CONST.ROLE.SWITCH, {name: preferredWorkspaceToggleName(), checked: false})).toBeOnTheScreen();
        fireEvent.press(await screen.findByRole(CONST.ROLE.BUTTON, {name: TestHelper.translateLocal('domain.verifyDomain.title')}));
        await waitForBatchedUpdatesWithAct();
        expect(navigate).toHaveBeenCalledWith(ROUTES.DOMAIN_GROUPS_VERIFY.getRoute(domainAccountID));

        navigate.mockRestore();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });
});

describe('DomainGroupCreatePage Card preferred workspace toggle', () => {
    it('keeps the toggle locked when a preferred workspace is chosen but the domain has no card feed', async () => {
        // Given an admin creating a group on a domain with no card feed
        await setupAdminDomain();
        const {unmount} = renderPage();
        await waitForBatchedUpdatesWithAct();

        // When a preferred workspace is enabled (so the gate reduces to the card-feed hook)
        fireEvent.press(await screen.findByRole(CONST.ROLE.SWITCH, {name: preferredWorkspaceToggleName()}));
        await waitForBatchedUpdatesWithAct();

        // Then the card toggle stays locked, and pressing it surfaces the "not so fast" prompt
        const lockedSwitch = await screen.findByRole(CONST.ROLE.SWITCH, {name: lockedCardToggleName()});
        fireEvent.press(lockedSwitch);
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('domain.groups.expensifyCardPreferredWorkspaceDisabledMessage'))).toBeOnTheScreen();
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('unlocks the toggle when a preferred workspace is chosen and the domain has a company card feed', async () => {
        // Given the same admin, now with a company card feed on the domain
        await setupAdminDomain();
        await act(async () => {
            await Onyx.merge(domainMemberKey, {settings: {companyCards: {[CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: {liabilityType: 'personal'}}}});
        });
        const {unmount} = renderPage();
        await waitForBatchedUpdatesWithAct();

        // When a preferred workspace is enabled
        fireEvent.press(await screen.findByRole(CONST.ROLE.SWITCH, {name: preferredWorkspaceToggleName()}));
        await waitForBatchedUpdatesWithAct();

        // Then the card toggle is no longer locked, and pressing it toggles instead of surfacing the disabled prompt
        const cardSwitch = await screen.findByRole(CONST.ROLE.SWITCH, {name: cardToggleName()});
        expect(cardSwitch.props.accessibilityLabel).not.toContain(TestHelper.translateLocal('common.locked'));
        fireEvent.press(cardSwitch);
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText(TestHelper.translateLocal('domain.groups.expensifyCardPreferredWorkspaceDisabledMessage'))).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('keeps the card toggle exactly as set when the card feed is removed, and only locks it once it is manually turned off', async () => {
        // Given an admin who enabled the card preferred workspace toggle on a domain that has a company card feed
        await setupAdminDomain();
        await act(async () => {
            await Onyx.merge(domainMemberKey, {settings: {companyCards: {[CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: {liabilityType: 'personal'}}}});
        });
        const {unmount} = renderPage();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(await screen.findByRole(CONST.ROLE.SWITCH, {name: preferredWorkspaceToggleName()}));
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(await screen.findByRole(CONST.ROLE.SWITCH, {name: cardToggleName()}));
        await waitForBatchedUpdatesWithAct();
        expect(await screen.findByRole(CONST.ROLE.SWITCH, {name: cardToggleName(), checked: true})).toBeOnTheScreen();

        // When the card feed is removed (e.g. from another device) while the create page is still open
        await act(async () => {
            await Onyx.merge(domainMemberKey, {settings: {companyCards: {[CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: null}}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the toggle stays on and interactive (not silently flipped or locked): its value is kept as the person set it
        const cardSwitch = await screen.findByRole(CONST.ROLE.SWITCH, {name: cardToggleName(), checked: true});
        expect(cardSwitch.props.accessibilityLabel).not.toContain(TestHelper.translateLocal('common.locked'));

        // And only once the person manually turns it off does it lock, mirroring how it would be locked from the start
        fireEvent.press(cardSwitch);
        await waitForBatchedUpdatesWithAct();
        expect(await screen.findByRole(CONST.ROLE.SWITCH, {name: lockedCardToggleName(), checked: false})).toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('blocks Create with an error when a card feed was removed while the card toggle is still on, instead of silently changing it', async () => {
        // Given an admin who enabled the card preferred workspace toggle on a domain that has a company card feed
        await setupAdminDomain();
        await act(async () => {
            await Onyx.merge(domainMemberKey, {settings: {companyCards: {[CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: {liabilityType: 'personal'}}}});
        });
        const {unmount} = renderPage();
        await waitForBatchedUpdatesWithAct();

        fireEvent.changeText(await screen.findByLabelText(TestHelper.translateLocal('common.name')), 'My group');
        fireEvent.press(await screen.findByRole(CONST.ROLE.SWITCH, {name: preferredWorkspaceToggleName()}));
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(await screen.findByRole(CONST.ROLE.SWITCH, {name: cardToggleName()}));
        await waitForBatchedUpdatesWithAct();

        // When the card feed is removed (e.g. from another device) while the toggle is still on, and Create is pressed
        await act(async () => {
            await Onyx.merge(domainMemberKey, {settings: {companyCards: {[CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: null}}});
        });
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(await screen.findByRole(CONST.ROLE.BUTTON, {name: TestHelper.translateLocal('domain.groups.createGroupSubmitButton')}));
        await waitForBatchedUpdatesWithAct();

        // Then the creation flow surfaces the error explaining the missing dependency instead of creating the group
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('domain.groups.expensifyCardPreferredWorkspaceDisabledMessage'))).toBeOnTheScreen();
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('blocks Create with an error when the last admin workspace was removed while the preferred workspace toggle is still on', async () => {
        // Given an admin who enabled the preferred workspace toggle
        const policy = await setupAdminDomain();
        const {unmount} = renderPage();
        await waitForBatchedUpdatesWithAct();

        fireEvent.changeText(await screen.findByLabelText(TestHelper.translateLocal('common.name')), 'My group');
        fireEvent.press(await screen.findByRole(CONST.ROLE.SWITCH, {name: preferredWorkspaceToggleName()}));
        await waitForBatchedUpdatesWithAct();

        // When the last admin workspace is removed (e.g. from another device) while the toggle is still on, and Create is pressed
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, null);
        });
        await waitForBatchedUpdatesWithAct();

        // The preferred workspace toggle stays on and interactive, not silently flipped
        const preferredWorkspaceSwitch = await screen.findByRole(CONST.ROLE.SWITCH, {name: preferredWorkspaceToggleName(), checked: true});
        expect(preferredWorkspaceSwitch.props.accessibilityLabel).not.toContain(TestHelper.translateLocal('common.locked'));

        fireEvent.press(await screen.findByRole(CONST.ROLE.BUTTON, {name: TestHelper.translateLocal('domain.groups.createGroupSubmitButton')}));
        await waitForBatchedUpdatesWithAct();

        // Then the creation flow surfaces the error explaining the missing workspace instead of creating the group
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('domain.groups.noWorkspacesMessage'))).toBeOnTheScreen();
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });
});
