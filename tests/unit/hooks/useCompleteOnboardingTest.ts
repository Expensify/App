/** Verifies that onboarding queues only explicitly requested accounting waitlist enrollment for the resolved workspace. */
import {act, renderHook} from '@testing-library/react-native';

import useCompleteOnboarding from '@hooks/useCompleteOnboarding';

import {createWorkspace} from '@libs/actions/Policy/Policy';
import {completeOnboarding} from '@libs/actions/Report';
import {joinAccountingIntegrationWaitlist, joinIntegrationWaitlist} from '@libs/actions/User';
import type {OnboardingAccountingWaitlist} from '@libs/IntegrationWaitlistUtils';
import {navigateAfterOnboardingWithMicrotaskQueue} from '@libs/navigateAfterOnboarding';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@components/SidePanel/isSidePanelReportSupported', () => false);
jest.mock('@hooks/useResponsiveLayout', () => () => ({isSmallScreenWidth: false}));
jest.mock('@hooks/useLocalize', () => () => ({translate: jest.fn()}));
jest.mock('@hooks/useOnboardingMessages', () => () => ({onboardingMessages: {}}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({email: 'onboarding@example.com', accountID: 1}));
jest.mock('@hooks/useDelegateAccountID', () => () => undefined);
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => false}));
jest.mock('@hooks/useActivePolicy', () => () => undefined);
jest.mock('@hooks/useHasActiveAdminPolicies', () => () => false);
jest.mock('@hooks/useHasOwnedPaidPolicy', () => () => false);
jest.mock('@hooks/useLastWorkspaceNumber', () => () => 0);
jest.mock('@hooks/useIsAnonymousUser', () => () => false);
jest.mock('@libs/actions/Policy/Policy', () => ({
    createWorkspace: jest.fn(() => ({policyID: 'new-policy', adminsChatReportID: 'new-admins'})),
    generateDefaultWorkspaceName: () => 'New workspace',
    generatePolicyID: () => 'new-policy',
}));
jest.mock('@libs/actions/Report', () => ({completeOnboarding: jest.fn(), extractRHPVariantFromResponse: jest.fn()}));
jest.mock('@libs/actions/User', () => ({joinAccountingIntegrationWaitlist: jest.fn(), joinIntegrationWaitlist: jest.fn()}));
jest.mock('@libs/navigateAfterOnboarding', () => ({navigateAfterOnboardingWithMicrotaskQueue: jest.fn()}));
jest.mock('@libs/Navigation/TransitionTracker', () => ({runAfterTransitions: jest.fn()}));

const featuresMap = [{id: CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED, enabled: true}];
const NEW_POLICY_ID = 'new-policy';

async function submit(waitlistConnectionName?: OnboardingAccountingWaitlist, isAccountingEnabled = true) {
    const {result} = renderHook(() => useCompleteOnboarding());
    await waitForBatchedUpdates();
    await act(async () => {
        await result.current.completeOnboardingFlow({
            featuresMap: isAccountingEnabled ? featuresMap : [],
            userReportedIntegration: 'other',
            userReportedIntegrationName: 'Selected software',
            waitlistConnectionName,
        });
    });
}

describe('useCompleteOnboarding accounting waitlist enrollment', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.MANAGE_TEAM);
        await Onyx.set(ONYXKEYS.ONBOARDING_COMPANY_SIZE, CONST.ONBOARDING_COMPANY_SIZE.MICRO_SMALL);
    });

    it.each(['odoo', 'exactOnline'] as const)('queues the account-wide %s signup, not a workspace signup', async (connectionName) => {
        // Given no workspace and no existing signup
        // When onboarding is submitted with an explicit account-wide waitlist choice
        await submit(connectionName);

        // Then the signup is queued after workspace creation and before the onboarding request
        expect(joinIntegrationWaitlist).toHaveBeenCalledWith(connectionName);
        expect(joinAccountingIntegrationWaitlist).not.toHaveBeenCalled();
        expect(jest.mocked(createWorkspace).mock.invocationCallOrder.at(0)).toBeLessThan(jest.mocked(joinIntegrationWaitlist).mock.invocationCallOrder.at(0) ?? 0);
        expect(jest.mocked(joinIntegrationWaitlist).mock.invocationCallOrder.at(0)).toBeLessThan(jest.mocked(completeOnboarding).mock.invocationCallOrder.at(0) ?? 0);
    });

    it('queues a pending Odoo signup before the onboarding request and still navigates', async () => {
        // Given a signup that remains pending while the onboarding request is sent
        jest.mocked(joinIntegrationWaitlist).mockImplementationOnce(() => {
            Onyx.merge(ONYXKEYS.ACCOUNT, {pendingFields: {odooWaitlist: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}});
        });
        jest.mocked(completeOnboarding).mockImplementationOnce(async () => {
            expect(joinIntegrationWaitlist).toHaveBeenCalledWith('odoo');
        });

        // When Continue completes the onboarding request
        await submit('odoo');
        // Then the signup was already queued when onboarding was sent, so a reload during that request keeps it, and navigation still happens
        expect(navigateAfterOnboardingWithMicrotaskQueue).toHaveBeenCalled();
        expect(joinIntegrationWaitlist).toHaveBeenCalledWith('odoo');
        expect((await Onyx.get(ONYXKEYS.ACCOUNT))?.pendingFields?.odooWaitlist).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
    });

    it('keeps the queued Acumatica signup without navigating when the onboarding request rejects', async () => {
        // Given onboarding cannot finish
        jest.mocked(completeOnboarding).mockRejectedValueOnce(new Error('Onboarding request failed'));
        // When completion is attempted with a waitlist choice
        await submit('acumatica');
        // Then the signup queued before the request stays queued, and navigation is not dispatched
        expect(joinAccountingIntegrationWaitlist).toHaveBeenCalledTimes(1);
        expect(joinAccountingIntegrationWaitlist).toHaveBeenCalledWith(NEW_POLICY_ID, 'acumatica');
        expect(navigateAfterOnboardingWithMicrotaskQueue).not.toHaveBeenCalled();
    });

    it.each(['sageAccounting', 'acumatica'] as const)('uses the newly created workspace for %s', async (connectionName) => {
        // Given a new onboarding workspace
        // When a workspace-scoped waitlist is selected
        await submit(connectionName);

        // Then the signup uses the generated ID even before onboarding IDs rerender
        expect(joinAccountingIntegrationWaitlist).toHaveBeenCalledWith('new-policy', connectionName);
        expect(joinIntegrationWaitlist).not.toHaveBeenCalled();
    });

    it('uses an existing onboarding workspace rather than creating another', async () => {
        // Given an existing workspace created earlier in onboarding
        await Onyx.set(ONYXKEYS.ONBOARDING_POLICY_ID, 'existing-policy');
        await Onyx.set(ONYXKEYS.ONBOARDING_ADMINS_CHAT_REPORT_ID, 'existing-admins');

        // When its accounting selection is submitted
        await submit('acumatica');

        // Then enrollment is scoped to that workspace
        expect(createWorkspace).not.toHaveBeenCalled();
        expect(joinAccountingIntegrationWaitlist).toHaveBeenCalledWith('existing-policy', 'acumatica');
    });

    it('keeps the client-side connector ID out of both onboarding API boundaries', async () => {
        // Given Home retains a connector ID that is not a canonical API answer
        await Onyx.set(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION, 'dualEntry');
        const {result} = renderHook(() => useCompleteOnboarding());
        await waitForBatchedUpdates();

        // When the accounting step supplies the separate canonical reporting values
        await act(async () => result.current.completeOnboardingFlow({featuresMap, userReportedIntegration: 'other', userReportedIntegrationName: 'DualEntry'}));

        // Then workspace creation and completion receive Other/name without replacing the local connector preference
        const reporting = {userReportedIntegration: 'other', userReportedIntegrationName: 'DualEntry'};
        expect(createWorkspace).toHaveBeenCalledWith(expect.objectContaining(reporting));
        expect(completeOnboarding).toHaveBeenCalledWith(expect.objectContaining(reporting));
        expect(await Onyx.get(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION)).toBe('dualEntry');
    });

    it.each([true, false])('does not enroll custom software when accounting enabled is %s', async (enabled) => {
        // Given custom software without an explicit catalog waitlist ID
        // When onboarding is submitted
        await submit(undefined, enabled);

        // Then display names never imply consent to a waitlist
        expect(joinIntegrationWaitlist).not.toHaveBeenCalled();
        expect(joinAccountingIntegrationWaitlist).not.toHaveBeenCalled();
    });

    it('ignores a stale waitlist choice when accounting is disabled', async () => {
        // Given the user disabled Accounting after selecting a waitlist
        // When completing onboarding without that feature
        await submit('odoo', false);

        // Then the old choice does not enroll them
        expect(joinIntegrationWaitlist).not.toHaveBeenCalled();
    });

    it('does not enroll before onboarding prerequisites are available', async () => {
        // Given the company-size step has not completed
        await Onyx.set(ONYXKEYS.ONBOARDING_COMPANY_SIZE, null);

        // When completion is attempted prematurely
        await submit('odoo');

        // Then neither workspace creation nor signup is dispatched
        expect(createWorkspace).not.toHaveBeenCalled();
        expect(joinIntegrationWaitlist).not.toHaveBeenCalled();
    });

    it('retries a failed workspace signup instead of treating the error as membership', async () => {
        // Given an earlier signup failed without confirmed membership
        await Onyx.set(ONYXKEYS.ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS, {
            [NEW_POLICY_ID]: {acumatica: {pendingAction: null, errors: {previous: 'Previous signup failed'}}},
        });

        // When the user submits the same waitlist selection again
        await submit('acumatica');

        // Then the existing action queues another attempt and clears its own error state
        expect(joinAccountingIntegrationWaitlist).toHaveBeenCalledWith('new-policy', 'acumatica');
    });

    it.each(['confirmed', 'pending'] as const)('does not rejoin an account-wide waitlist that is %s', async (state) => {
        // Given a signup already saved or queued
        if (state === 'confirmed') {
            await Onyx.set(ONYXKEYS.NVP_ODOO_WAITLIST, '2026-11-30 00:00:00');
        } else {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {pendingFields: {odooWaitlist: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}});
        }

        // When onboarding is resubmitted
        await submit('odoo');

        // Then its original signup request/timestamp remains untouched
        expect(joinIntegrationWaitlist).not.toHaveBeenCalled();
    });

    it.each(['confirmed', 'pending'] as const)('does not rejoin a workspace waitlist that is %s', async (state) => {
        // Given an existing signup for the current workspace
        if (state === 'confirmed') {
            await Onyx.set(ONYXKEYS.NVP_ACCOUNTING_INTEGRATION_WAITLIST, [{policyID: 'new-policy', connectionName: 'acumatica', created: '2026-11-30 00:00:00'}]);
        } else {
            await Onyx.set(ONYXKEYS.ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS, {[NEW_POLICY_ID]: {acumatica: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}}});
        }

        // When submitting the same waitlist selection
        await submit('acumatica');

        // Then no duplicate workspace signup is queued
        expect(joinAccountingIntegrationWaitlist).not.toHaveBeenCalled();
    });

    it('does not confuse another workspace membership with the onboarding workspace', async () => {
        // Given the user already joined the same integration for a different workspace
        await Onyx.set(ONYXKEYS.NVP_ACCOUNTING_INTEGRATION_WAITLIST, [{policyID: 'another-policy', connectionName: 'acumatica', created: '2026-11-30 00:00:00'}]);

        // When joining through onboarding for a new workspace
        await submit('acumatica');

        // Then the new workspace gets its own signup
        expect(joinAccountingIntegrationWaitlist).toHaveBeenCalledWith('new-policy', 'acumatica');
    });
});
