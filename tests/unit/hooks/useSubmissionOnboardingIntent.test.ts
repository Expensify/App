import {act, renderHook, waitFor} from '@testing-library/react-native';

import {setForceOffline} from '@libs/NetworkState';

import useSubmissionOnboardingIntent from '@pages/iou/request/step/confirmation/submission/useSubmissionOnboardingIntent';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

describe('useSubmissionOnboardingIntent', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        setForceOffline(false);
        await waitForBatchedUpdates();
    });

    afterEach(() => {
        setForceOffline(false);
    });

    it.each([
        {choice: CONST.ONBOARDING_CHOICES.SUBMIT, pending: true, offline: false, expected: true},
        {choice: CONST.ONBOARDING_CHOICES.SUBMIT, pending: false, offline: false, expected: false},
        {choice: CONST.ONBOARDING_CHOICES.SUBMIT, pending: true, offline: true, expected: false},
        {choice: CONST.ONBOARDING_CHOICES.EMPLOYER, pending: true, offline: false, expected: false},
        {choice: CONST.ONBOARDING_CHOICES.LOOKING_AROUND, pending: false, offline: false, expected: true},
    ])('routes expenses to Search for $choice with pending=$pending and offline=$offline: $expected', async ({choice, pending, offline, expected}) => {
        // Given onboarding intent and pending access, without an accessible workspace
        await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {choice});
        await Onyx.merge(ONYXKEYS.JOINABLE_POLICIES, {company: {policyID: 'company', hasPendingAccess: pending}});
        setForceOffline(offline);
        await waitForBatchedUpdates();

        // When the shared submission hook chooses pre-mount and final expense routing
        const {result} = renderHook(() => useSubmissionOnboardingIntent());

        // Then only online applicants without a workspace join Looking Around users in Search
        await waitFor(() => expect(result.current.isLookingAroundUser).toBe(expected));
        expect(result.current.introSelected?.choice).toBe(choice);
    });

    it('restores standard Submit routing when a reportable workspace becomes available', async () => {
        // Given an applicant who initially has no workspace and lands in Search
        await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.SUBMIT});
        await Onyx.merge(ONYXKEYS.JOINABLE_POLICIES, {company: {policyID: 'company', hasPendingAccess: true}});
        await Onyx.merge(ONYXKEYS.SESSION, {email: 'employee@company.com'});
        await waitForBatchedUpdates();
        const {result} = renderHook(() => useSubmissionOnboardingIntent());
        await waitFor(() => expect(result.current.isLookingAroundUser).toBe(true));

        // When the user gains an accessible group workspace, even if the pending list is stale
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}company`, {
                id: 'company',
                type: CONST.POLICY.TYPE.TEAM,
                role: CONST.POLICY.ROLE.USER,
            });
            await waitForBatchedUpdates();
        });

        // Then standard Submit routing resumes
        await waitFor(() => expect(result.current.isLookingAroundUser).toBe(false));
    });
});
