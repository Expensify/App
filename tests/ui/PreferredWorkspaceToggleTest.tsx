import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import PreferredWorkspaceToggle from '@pages/domain/Groups/PreferredWorkspaceToggle';

import {updateDomainSecurityGroup} from '@userActions/Domain';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {DomainSecurityGroup, Policy} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@userActions/Domain', () => ({
    updateDomainSecurityGroup: jest.fn(),
    clearDomainSecurityGroupSettingError: jest.fn(),
}));

const mockShowConfirmModal = jest.fn();
jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: mockShowConfirmModal}),
}));

jest.mock('@navigation/Navigation', () => ({
    navigate: jest.fn(),
}));

jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback: FrameRequestCallback) => {
    callback(0);
    return 0;
});

const domainAccountID = 424242;
const groupID = '1001';
const adminPolicyID = 'A1B2C3';
const storedPolicyID = 'D4E5F6';
const domainKey = `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}` as const;
const groupKey = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}` as const;

const group: DomainSecurityGroup = {
    name: 'Employees',
    enableRestrictedPrimaryLogin: false,
    enableRestrictedPolicyCreation: false,
    shared: {},
    enableStrictPolicyRules: true,
    enableRestrictedPrimaryPolicy: false,
};

const getToggleLabel = () => TestHelper.translateLocal('domain.groups.preferredWorkspace');
const getLockedSuffix = () => TestHelper.translateLocal('common.locked');

const renderToggle = () =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <PreferredWorkspaceToggle
                domainAccountID={domainAccountID}
                groupID={groupID}
            />
        </ComposeProviders>,
    );

const seedGroup = async (groupToSeed: DomainSecurityGroup = group) => {
    await act(async () => {
        await Onyx.merge(domainKey, {[groupKey]: groupToSeed});
    });
};

const seedAdminPolicy = async (policyID: string, autoReportingFrequency: NonNullable<Policy['autoReportingFrequency']>) => {
    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
            id: policyID,
            name: `Workspace ${policyID}`,
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.ADMIN,
            created: '2026-01-01 00:00:00',
            autoReporting: true,
            autoReportingFrequency,
        });
    });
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
    jest.clearAllMocks();
});

describe('PreferredWorkspaceToggle', () => {
    it('locks the toggle and explains why when strict rules are on and the workspace submits instantly', async () => {
        // Given a group with strict rules on, no stored workspace, and one admin workspace that submits instantly
        await seedGroup();
        await seedAdminPolicy(adminPolicyID, CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT);

        // When the toggle renders
        const {unmount} = renderToggle();
        await waitForBatchedUpdatesWithAct();

        // Then it is locked, since turning it on would give a strict group a preferred workspace that submits instantly
        await waitFor(() => {
            const switchNode = screen.getByRole(CONST.ROLE.SWITCH);
            expect(switchNode.props.accessibilityLabel).toContain(getToggleLabel());
            expect(switchNode.props.accessibilityLabel).toContain(getLockedSuffix());
        });

        // When the admin presses the locked toggle
        fireEvent.press(screen.getByRole(CONST.ROLE.SWITCH));
        await waitForBatchedUpdatesWithAct();

        // Then no update is sent, and a modal names the workspace setting that blocks it so the admin knows what to change
        expect(updateDomainSecurityGroup).not.toHaveBeenCalled();
        expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({prompt: TestHelper.translateLocal('domain.groups.strictlyEnforceWorkspaceRulesDisabledMessage')}));

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('turns the setting on when strict rules are off and the workspace submits instantly', async () => {
        // Given the same workspace but a group with strict rules off
        await seedGroup({...group, enableStrictPolicyRules: false});
        await seedAdminPolicy(adminPolicyID, CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT);

        // When the toggle renders
        const {unmount} = renderToggle();
        await waitForBatchedUpdatesWithAct();

        // Then it is not locked, since an Instant submit workspace is only a problem together with strict rules
        await waitFor(() => {
            expect(screen.getByRole(CONST.ROLE.SWITCH)).toBeOnTheScreen();
        });
        expect(screen.getByRole(CONST.ROLE.SWITCH).props.accessibilityLabel).not.toContain(getLockedSuffix());

        // When the admin presses the toggle
        fireEvent.press(screen.getByRole(CONST.ROLE.SWITCH));
        await waitForBatchedUpdatesWithAct();

        // Then the setting is written as true with the admin workspace through the normal update action
        expect(updateDomainSecurityGroup).toHaveBeenCalledWith(
            domainAccountID,
            groupID,
            expect.objectContaining({enableRestrictedPrimaryPolicy: false}),
            {enableRestrictedPrimaryPolicy: true, restrictedPrimaryPolicyID: adminPolicyID},
            'enableRestrictedPrimaryPolicy',
        );

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('checks the stored workspace, not the first admin workspace, when the group already has one', async () => {
        // Given a group with strict rules on that stores a weekly workspace, while another admin workspace submits instantly
        await seedGroup({...group, restrictedPrimaryPolicyID: storedPolicyID});
        await seedAdminPolicy(adminPolicyID, CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT);
        await seedAdminPolicy(storedPolicyID, CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY);

        // When the toggle renders
        const {unmount} = renderToggle();
        await waitForBatchedUpdatesWithAct();

        // Then it is not locked, since turning it on keeps the stored weekly workspace and never uses the Instant submit one
        await waitFor(() => {
            expect(screen.getByRole(CONST.ROLE.SWITCH)).toBeOnTheScreen();
        });
        expect(screen.getByRole(CONST.ROLE.SWITCH).props.accessibilityLabel).not.toContain(getLockedSuffix());

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('keeps the no workspaces message when the admin has no workspace', async () => {
        // Given a group with strict rules on and no admin workspace
        await seedGroup();
        const {unmount} = renderToggle();
        await waitForBatchedUpdatesWithAct();
        await waitFor(() => {
            expect(screen.getByRole(CONST.ROLE.SWITCH).props.accessibilityLabel).toContain(getLockedSuffix());
        });

        // When the admin presses the locked toggle
        fireEvent.press(screen.getByRole(CONST.ROLE.SWITCH));
        await waitForBatchedUpdatesWithAct();

        // Then the modal shows the no workspaces message, since that is the reason the toggle is locked and strict rules are not
        expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({prompt: TestHelper.translateLocal('domain.groups.noWorkspacesMessage')}));

        unmount();
        await waitForBatchedUpdatesWithAct();
    });
});
