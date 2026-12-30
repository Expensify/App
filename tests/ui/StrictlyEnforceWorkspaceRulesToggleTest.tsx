import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import StrictlyEnforceWorkspaceRulesToggle from '@pages/domain/Groups/StrictlyEnforceWorkspaceRulesToggle';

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

jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback: FrameRequestCallback) => {
    callback(0);
    return 0;
});

const domainAccountID = 424242;
const groupID = '1001';
const preferredPolicyID = 'A1B2C3';
const domainKey = `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}` as const;
const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${preferredPolicyID}` as const;
const groupKey = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}` as const;

const group: DomainSecurityGroup = {
    enableRestrictedPrimaryLogin: false,
    enableRestrictedPolicyCreation: false,
    shared: {},
    enableStrictPolicyRules: false,
    enableRestrictedPrimaryPolicy: true,
    restrictedPrimaryPolicyID: preferredPolicyID,
};

const getToggleLabel = () => TestHelper.translateLocal('domain.groups.strictlyEnforceWorkspaceRules');
const getLockedSuffix = () => TestHelper.translateLocal('common.locked');

const renderToggle = () =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <StrictlyEnforceWorkspaceRulesToggle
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

const seedPreferredPolicy = async (autoReportingFrequency: NonNullable<Policy['autoReportingFrequency']>) => {
    await act(async () => {
        await Onyx.merge(policyKey, {id: preferredPolicyID, name: 'Preferred', autoReporting: true, autoReportingFrequency});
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

describe('StrictlyEnforceWorkspaceRulesToggle', () => {
    it('locks the toggle and explains why when the preferred workspace submits instantly', async () => {
        // Given a group with strict rules off whose preferred workspace submits instantly
        await seedGroup();
        await seedPreferredPolicy(CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT);

        // When the toggle renders
        const {unmount} = renderToggle();
        await waitForBatchedUpdatesWithAct();

        // Then it is locked, since the server rejects strict rules for a group whose reports are submitted instantly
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

    it('turns strict rules on when the preferred workspace does not submit instantly', async () => {
        // Given the same group with a preferred workspace that submits weekly
        await seedGroup();
        await seedPreferredPolicy(CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY);

        // When the toggle renders
        const {unmount} = renderToggle();
        await waitForBatchedUpdatesWithAct();

        // Then it is not locked, since weekly reports still go through the strict check when they are submitted
        await waitFor(() => {
            expect(screen.getByRole(CONST.ROLE.SWITCH)).toBeOnTheScreen();
        });
        expect(screen.getByRole(CONST.ROLE.SWITCH).props.accessibilityLabel).not.toContain(getLockedSuffix());

        // When the admin presses the toggle
        fireEvent.press(screen.getByRole(CONST.ROLE.SWITCH));
        await waitForBatchedUpdatesWithAct();

        // Then strict rules are written as true through the normal update action
        expect(updateDomainSecurityGroup).toHaveBeenCalledWith(
            domainAccountID,
            groupID,
            expect.objectContaining({enableStrictPolicyRules: false}),
            {enableStrictPolicyRules: true},
            'enableStrictPolicyRules',
        );

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('does not lock the toggle when the preferred workspace setting is off', async () => {
        // Given a group that still stores an Instant submit workspace but has the preferred workspace setting off
        await seedGroup({...group, enableRestrictedPrimaryPolicy: false});
        await seedPreferredPolicy(CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT);

        // When the toggle renders
        const {unmount} = renderToggle();
        await waitForBatchedUpdatesWithAct();

        // Then it is not locked, since a stored workspace does not apply to the group while the setting is off
        await waitFor(() => {
            expect(screen.getByRole(CONST.ROLE.SWITCH)).toBeOnTheScreen();
        });
        expect(screen.getByRole(CONST.ROLE.SWITCH).props.accessibilityLabel).not.toContain(getLockedSuffix());

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('keeps an already-on toggle manually disable-able when the preferred workspace submits instantly', async () => {
        // Given a group that already has strict rules on with a preferred workspace that submits instantly
        await seedGroup({...group, enableStrictPolicyRules: true});
        await seedPreferredPolicy(CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT);

        // When the toggle renders
        const {unmount} = renderToggle();
        await waitForBatchedUpdatesWithAct();

        // Then the switch is on and not locked, so the admin of a group that already has both settings can still turn strict rules off
        await waitFor(() => {
            expect(screen.getByRole(CONST.ROLE.SWITCH, {checked: true})).toBeOnTheScreen();
        });
        expect(screen.getByRole(CONST.ROLE.SWITCH, {checked: true}).props.accessibilityLabel).not.toContain(getLockedSuffix());

        // When the admin presses the toggle
        fireEvent.press(screen.getByRole(CONST.ROLE.SWITCH));
        await waitForBatchedUpdatesWithAct();

        // Then strict rules are written as false through the normal update action
        expect(updateDomainSecurityGroup).toHaveBeenCalledWith(
            domainAccountID,
            groupID,
            expect.objectContaining({enableStrictPolicyRules: true}),
            {enableStrictPolicyRules: false},
            'enableStrictPolicyRules',
        );

        unmount();
        await waitForBatchedUpdatesWithAct();
    });
});
