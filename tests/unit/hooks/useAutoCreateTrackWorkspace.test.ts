import {renderHook} from '@testing-library/react-native';

import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import useAutoCreateTrackWorkspace from '@hooks/useAutoCreateTrackWorkspace';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useHasActiveAdminPolicies from '@hooks/useHasActiveAdminPolicies';
import useLocalize from '@hooks/useLocalize';
import useOnboardingMessages from '@hooks/useOnboardingMessages';
import usePreferredPolicy from '@hooks/usePreferredPolicy';

import * as navigateAfterOnboarding from '@libs/navigateAfterOnboarding';

import * as Policy from '@userActions/Policy/Policy';
import * as Report from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type Session from '@src/types/onyx/Session';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@components/SidePanel/isSidePanelReportSupported', () => ({
    __esModule: true,
    default: true,
}));
jest.mock('@hooks/useCurrentUserPersonalDetails');
jest.mock('@hooks/useHasActiveAdminPolicies');
jest.mock('@hooks/useLocalize');
jest.mock('@hooks/usePreferredPolicy');
jest.mock('@hooks/useOnboardingMessages');

const mockTranslate: LocalizedTranslate = (path, ...parameters) => {
    parameters.some(() => false);
    return path;
};

type MockSession = Session & Required<Pick<Session, 'accountID' | 'email'>>;

const MOCK_SESSION = createMock<MockSession>({
    accountID: 12345,
    email: 'test@expensify.com',
});

const MOCK_POLICY_ID = 'mock-policy-id';
const MOCK_CONCIERGE_REPORT_ID = 'mock-concierge-report-id';
const MOCK_CONCIERGE_CHAT = {reportID: MOCK_CONCIERGE_REPORT_ID, reportName: 'Concierge'};

function setupDefaultMocks() {
    jest.mocked(useCurrentUserPersonalDetails).mockReturnValue({
        accountID: MOCK_SESSION.accountID,
        login: MOCK_SESSION.email,
        localCurrencyCode: 'USD',
    });

    jest.mocked(useLocalize).mockReturnValue(
        createMock<ReturnType<typeof useLocalize>>({
            translate: mockTranslate,
            formatPhoneNumber: (phone: string) => phone,
        }),
    );

    jest.mocked(usePreferredPolicy).mockReturnValue({
        isRestrictedToPreferredPolicy: false,
        preferredPolicyID: undefined,
        isRestrictedPolicyCreation: false,
    });

    jest.mocked(useHasActiveAdminPolicies).mockReturnValue(false);

    jest.mocked(useOnboardingMessages).mockReturnValue(createMock<ReturnType<typeof useOnboardingMessages>>({onboardingMessages: {}}));
}

describe('useAutoCreateTrackWorkspace', () => {
    const createWorkspaceSpy = jest.spyOn(Policy, 'createWorkspace').mockReturnValue(
        createMock<ReturnType<typeof Policy.createWorkspace>>({
            policyID: MOCK_POLICY_ID,
            adminsChatReportID: 'mock-admins-chat-report-id',
        }),
    );
    const completeOnboardingSpy = jest.spyOn(Report, 'completeOnboarding').mockResolvedValue(undefined);
    const navigateSpy = jest.spyOn(navigateAfterOnboarding, 'navigateAfterOnboardingWithMicrotaskQueue').mockImplementation(jest.fn());

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: MOCK_SESSION,
            [ONYXKEYS.BETAS]: [],
        });
        await waitForBatchedUpdates();
        setupDefaultMocks();
    });

    it('queues CompleteGuidedSetup without waiting for its answer and lands on Home', async () => {
        // Given a new Track user on web, where the side panel is supported

        // When the Track onboarding finishes
        const {result} = renderHook(() => useAutoCreateTrackWorkspace());
        await result.current('Jane', 'Smith', CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE);

        // Then the onboarding request is queued like any other write, so the user does not wait for the server's answer
        expect(completeOnboardingSpy).toHaveBeenCalledTimes(1);
        expect(completeOnboardingSpy.mock.calls.at(0)?.at(0)?.shouldWaitForRHPVariantInitialization).toBeFalsy();
        // And navigation gets the Track variant, so the user lands on Home with the side panel closed
        expect(navigateSpy).toHaveBeenCalledTimes(1);
        expect(navigateSpy.mock.calls.at(0)?.at(5)).toBe(MOCK_POLICY_ID);
        expect(navigateSpy.mock.calls.at(0)?.at(8)).toEqual({variantOverride: CONST.ONBOARDING_RHP_VARIANT.TRACK_EXPENSES_WITH_CONCIERGE});
    });

    it('keeps the Track landing when the response names another variant', async () => {
        // Given a CompleteGuidedSetup response that would name another variant, for example one left over from an earlier choice of the user
        jest.spyOn(Report, 'extractRHPVariantFromResponse').mockReturnValue(CONST.ONBOARDING_RHP_VARIANT.RHP_ADMINS_ROOM);

        // When the Track onboarding finishes
        const {result} = renderHook(() => useAutoCreateTrackWorkspace());
        await result.current('Jane', 'Smith', CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE);

        // Then the user still lands on Home, because Track users get Home on every screen size
        expect(navigateSpy).toHaveBeenCalledTimes(1);
        expect(navigateSpy.mock.calls.at(0)?.at(8)).toEqual({variantOverride: CONST.ONBOARDING_RHP_VARIANT.TRACK_EXPENSES_WITH_CONCIERGE});
    });

    it('lands on Home when completing onboarding fails', async () => {
        // Given the CompleteGuidedSetup request fails
        completeOnboardingSpy.mockRejectedValueOnce(new Error('network'));

        // When the Track onboarding finishes
        const {result} = renderHook(() => useAutoCreateTrackWorkspace());
        await result.current('Jane', 'Smith', CONST.ONBOARDING_CHOICES.TRACK_PERSONAL);

        // Then the error path also uses the Track variant instead of falling through to the generic landing
        expect(navigateSpy).toHaveBeenCalledTimes(1);
        expect(navigateSpy.mock.calls.at(0)?.at(8)).toEqual({variantOverride: CONST.ONBOARDING_RHP_VARIANT.TRACK_EXPENSES_WITH_CONCIERGE});
    });

    it.each([
        {title: 'starts the free trial with the new workspace when the user has none', firstDayFreeTrial: undefined, lastDayFreeTrial: undefined, shouldStartFreeTrial: true},
        {title: 'preserves an existing trial start', firstDayFreeTrial: '2026-12-01 10:00:00', lastDayFreeTrial: undefined, shouldStartFreeTrial: false},
        {title: 'preserves an existing trial end', firstDayFreeTrial: undefined, lastDayFreeTrial: '2026-12-31 10:00:00', shouldStartFreeTrial: false},
        {title: 'leaves an existing free trial alone', firstDayFreeTrial: '2026-12-01 10:00:00', lastDayFreeTrial: '2026-12-31 10:00:00', shouldStartFreeTrial: false},
    ])('$title', async ({firstDayFreeTrial, lastDayFreeTrial, shouldStartFreeTrial}) => {
        // Given a Track user with or without a free trial
        if (firstDayFreeTrial) {
            await Onyx.set(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, firstDayFreeTrial);
        }
        if (lastDayFreeTrial) {
            await Onyx.set(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL, lastDayFreeTrial);
        }

        // When the Track onboarding creates the workspace
        const {result} = renderHook(() => useAutoCreateTrackWorkspace());
        await result.current('Jane', 'Smith', CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE);

        // Then the trial dates are written on the device only when no trial exists, so Home shows Getting started without waiting for the server
        expect(createWorkspaceSpy).toHaveBeenCalledWith(expect.objectContaining({shouldStartFreeTrial}));
    });

    it.each([
        {title: 'the stored goal when the caller passes none', explicitGoal: undefined, expectedGoal: CONST.ONBOARDING_PERSONAL_TRACK_GOALS.HOUSEHOLD_TRACKING},
        {
            title: 'the explicit goal over the stored one',
            explicitGoal: CONST.ONBOARDING_PERSONAL_TRACK_GOALS.INVESTMENT_TRACKING,
            expectedGoal: CONST.ONBOARDING_PERSONAL_TRACK_GOALS.INVESTMENT_TRACKING,
        },
    ])('sends $title to the workspace and to completeOnboarding', async ({explicitGoal, expectedGoal}) => {
        // Given a personal track user whose hook rendered while another goal was stored
        await Onyx.set(ONYXKEYS.ONBOARDING_PERSONAL_TRACK_GOAL, CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SOMETHING_ELSE);
        const {result} = renderHook(() => useAutoCreateTrackWorkspace());
        const autoCreateTrackWorkspace = result.current;

        // When the stored goal changes after that render, and then the Track onboarding finishes through the callback from that render
        await Onyx.set(ONYXKEYS.ONBOARDING_PERSONAL_TRACK_GOAL, CONST.ONBOARDING_PERSONAL_TRACK_GOALS.HOUSEHOLD_TRACKING);
        await autoCreateTrackWorkspace('Jane', 'Smith', CONST.ONBOARDING_CHOICES.TRACK_PERSONAL, explicitGoal);

        // Then the goal reaches the workspace, so the backend records what the user chose
        expect(createWorkspaceSpy).toHaveBeenCalledWith(expect.objectContaining({personalTrackGoal: expectedGoal}));
        // And the onboarding request carries it too
        expect(completeOnboardingSpy).toHaveBeenCalledWith(expect.objectContaining({personalTrackGoal: expectedGoal}));
    });

    it('hands the Concierge chat stored when it finishes to createWorkspace and completeOnboarding', async () => {
        // Given the hook rendered when the Concierge report ID was known but its chat was not stored yet
        await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, MOCK_CONCIERGE_REPORT_ID);
        const {result} = renderHook(() => useAutoCreateTrackWorkspace());
        const autoCreateTrackWorkspace = result.current;

        // When the chat is stored after that render, and then the Track onboarding creates a workspace and completes through the callback from that render
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${MOCK_CONCIERGE_REPORT_ID}`, MOCK_CONCIERGE_CHAT);
        await autoCreateTrackWorkspace('Jane', 'Smith', CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE);

        // Then both actions get the chat, so the welcome message is posted into the existing Concierge DM
        expect(createWorkspaceSpy).toHaveBeenCalledWith(expect.objectContaining({conciergeChat: MOCK_CONCIERGE_CHAT}));
        // And the onboarding request gets it too
        expect(completeOnboardingSpy).toHaveBeenCalledWith(expect.objectContaining({conciergeChat: MOCK_CONCIERGE_CHAT}));
    });

    it.each([
        {
            title: 'opens the Concierge chat after a merged account validation',
            onboarding: {shouldValidate: true, shouldRedirectToClassicAfterMerge: false},
            expectedChat: MOCK_CONCIERGE_REPORT_ID,
        },
        {
            title: 'passes no merged account chat when the merge redirects to Expensify Classic',
            onboarding: {shouldValidate: true, shouldRedirectToClassicAfterMerge: true},
            expectedChat: undefined,
        },
        {
            title: 'passes no merged account chat when no account validation is pending',
            onboarding: {shouldValidate: false, shouldRedirectToClassicAfterMerge: false},
            expectedChat: undefined,
        },
    ])('$title', async ({onboarding, expectedChat}) => {
        // Given a Concierge chat and a hook rendered while no merge was pending
        await Onyx.multiSet({
            [ONYXKEYS.CONCIERGE_REPORT_ID]: MOCK_CONCIERGE_REPORT_ID,
            [ONYXKEYS.NVP_ONBOARDING]: {shouldValidate: false, shouldRedirectToClassicAfterMerge: false},
        });
        const {result} = renderHook(() => useAutoCreateTrackWorkspace());
        const autoCreateTrackWorkspace = result.current;

        // When the onboarding gets the given merge state after that render, and then the Track onboarding finishes through the callback from that render
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, onboarding);
        await autoCreateTrackWorkspace('Jane', 'Smith', CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE);

        // Then navigation ran once, so the chat below belongs to that call
        expect(navigateSpy).toHaveBeenCalledTimes(1);
        // And the merged account chat is only set for a validated merge that stays in New Expensify
        expect(navigateSpy.mock.calls.at(0)?.at(6)).toBe(expectedChat);
    });
});
