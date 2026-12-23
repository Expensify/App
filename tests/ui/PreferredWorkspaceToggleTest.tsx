import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation, {navigationRef} from '@navigation/Navigation';

import PreferredWorkspaceToggle from '@pages/domain/Groups/PreferredWorkspaceToggle';

import {updateDomainSecurityGroup} from '@userActions/Domain';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {DomainSecurityGroup} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import type * as MockReanimatedModalModule from '../utils/mockReanimatedModal';

import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// The mock finishes the modal's hide animation so the confirm modal's promise resolves after a button press.
jest.mock('@components/Modal/ReanimatedModal', () => {
    const {default: MockReanimatedModal} = jest.requireActual<typeof MockReanimatedModalModule>('../utils/mockReanimatedModal');
    return MockReanimatedModal;
});

jest.mock('@userActions/Domain', () => ({
    updateDomainSecurityGroup: jest.fn(),
    clearDomainSecurityGroupSettingError: jest.fn(),
}));

const domainAccountID = 424242;
const groupID = '1001';
const domainKey = `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}` as const;
const groupKey = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}` as const;

const baseGroup: DomainSecurityGroup = {
    name: 'Employees',
    enableRestrictedPrimaryLogin: false,
    enableRestrictedPolicyCreation: false,
    shared: {},
    enableRestrictedPrimaryPolicy: false,
};

const renderToggle = () =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer ref={navigationRef}>
                        <PreferredWorkspaceToggle
                            domainAccountID={domainAccountID}
                            groupID={groupID}
                        />
                    </NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );

const seedDomainWithAdminPolicy = async ({validated, enableRestrictedPrimaryPolicy}: {validated: boolean; enableRestrictedPrimaryPolicy: boolean}) => {
    await TestHelper.signInWithTestUser();
    const policy = {...LHNTestUtils.getFakePolicy('policy1'), name: 'Acme Policy', role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.TEAM};
    const group: DomainSecurityGroup = {
        ...baseGroup,
        enableRestrictedPrimaryPolicy,
        ...(enableRestrictedPrimaryPolicy && {restrictedPrimaryPolicyID: policy.id}),
    };
    await act(async () => {
        await Onyx.merge(domainKey, {validated, [groupKey]: group});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
    });
    return {group, policy};
};

beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
});

beforeEach(async () => {
    await act(async () => {
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
    });
});

afterEach(async () => {
    await act(async () => {
        await Onyx.clear();
    });
    jest.restoreAllMocks();
    jest.clearAllMocks();
});

describe('PreferredWorkspaceToggle', () => {
    it('locks the toggle on an unverified domain and sends the admin to verify the domain', async () => {
        // Given a policy admin viewing an unrestricted group on an unverified domain
        await seedDomainWithAdminPolicy({validated: false, enableRestrictedPrimaryPolicy: false});
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        const {unmount} = renderToggle();
        await waitForBatchedUpdatesWithAct();

        // When the admin presses the locked switch and confirms the verification modal
        const switchNode = await screen.findByRole(CONST.ROLE.SWITCH);
        expect(switchNode.props.accessibilityLabel).toContain(TestHelper.translateLocal('common.locked'));
        fireEvent.press(switchNode);

        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('domain.groups.verifyDomainForPreferredWorkspaceMessage'))).toBeOnTheScreen();
        });
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: TestHelper.translateLocal('domain.verifyDomain.title')}));

        // Then the admin goes to domain verification and the group is not updated
        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.DOMAIN_GROUPS_VERIFY.getRoute(domainAccountID));
        });
        expect(updateDomainSecurityGroup).not.toHaveBeenCalled();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('keeps an enabled toggle usable on an unverified domain so it can be turned off', async () => {
        // Given a policy admin viewing a group whose preferred policy was already enabled on an unverified domain
        const {group} = await seedDomainWithAdminPolicy({validated: false, enableRestrictedPrimaryPolicy: true});
        const {unmount} = renderToggle();
        await waitForBatchedUpdatesWithAct();

        // When the admin toggles the enabled switch off
        const switchNode = await screen.findByRole(CONST.ROLE.SWITCH);
        expect(switchNode.props.accessibilityLabel).not.toContain(TestHelper.translateLocal('common.locked'));
        fireEvent.press(switchNode);
        await waitForBatchedUpdatesWithAct();

        // Then Auth receives the update disabling the preferred policy
        expect(updateDomainSecurityGroup).toHaveBeenCalledWith(domainAccountID, groupID, group, {enableRestrictedPrimaryPolicy: false}, 'enableRestrictedPrimaryPolicy');

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('renders the picker row without a link on an unverified domain and opens the verification modal', async () => {
        // Given a policy admin viewing an enabled preferred policy row on an unverified domain
        const {policy} = await seedDomainWithAdminPolicy({validated: false, enableRestrictedPrimaryPolicy: true});
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        const {unmount} = renderToggle();
        await waitForBatchedUpdatesWithAct();

        // When the admin presses the picker row
        expect(screen.queryByRole(CONST.ROLE.LINK, {name: new RegExp(policy.name)})).not.toBeOnTheScreen();
        const pickerRow = await screen.findByRole(CONST.ROLE.BUTTON, {name: new RegExp(policy.name)});
        fireEvent.press(pickerRow, {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        // Then the row shows the verification modal instead of opening the picker route
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('domain.groups.verifyDomainForPreferredWorkspaceMessage'))).toBeOnTheScreen();
        });
        expect(navigate).not.toHaveBeenCalled();

        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: TestHelper.translateLocal('domain.verifyDomain.title')}));
        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.DOMAIN_GROUPS_VERIFY.getRoute(domainAccountID));
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('renders the picker row as a link on a verified domain and opens the picker page', async () => {
        // Given a policy admin viewing an enabled preferred policy row on a verified domain
        const {policy} = await seedDomainWithAdminPolicy({validated: true, enableRestrictedPrimaryPolicy: true});
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        const {unmount} = renderToggle();
        await waitForBatchedUpdatesWithAct();

        // When the admin presses the picker link
        const pickerLink = await screen.findByRole(CONST.ROLE.LINK, {name: new RegExp(policy.name)});
        fireEvent.press(pickerLink, {nativeEvent: {}, preventDefault: jest.fn()});
        await waitForBatchedUpdatesWithAct();

        // Then the admin opens the preferred policy picker route
        expect(navigate).toHaveBeenCalledWith(ROUTES.DOMAIN_SECURITY_GROUPS_PREFERRED_WORKSPACE.getRoute(domainAccountID, groupID));

        unmount();
        await waitForBatchedUpdatesWithAct();
    });
});
