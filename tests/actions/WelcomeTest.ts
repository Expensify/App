import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import BackfillOnboardingMergeAccountBlockedTranslationKey from '@libs/migrations/BackfillOnboardingMergeAccountBlockedTranslationKey';

import {completeOnboardingAfterAccountMerge, createJoinWorkspaceOnboardingContent} from '@userActions/Welcome';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';

jest.mock('@libs/API');

const mockWrite = jest.mocked(API.write);

describe('completeOnboardingAfterAccountMerge', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    afterEach(async () => {
        jest.restoreAllMocks();
        await Onyx.clear();
    });

    it('clears retained guidance after destination onboarding is completed', async () => {
        // Given guidance retained from a blocked merge before retrying successfully
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {isMergingAccountBlocked: true});
        await Onyx.set(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY, 'onboarding.mergeBlockScreen.validatedPublicDomainSubtitle');

        // When the destination account finishes onboarding
        await completeOnboardingAfterAccountMerge();

        // Then completion is recorded and the retained explanation is removed
        expect((await getOnyxValue(ONYXKEYS.NVP_ONBOARDING))?.hasCompletedGuidedSetupFlow).toBe(true);
        expect((await getOnyxValue(ONYXKEYS.NVP_ONBOARDING))?.isMergingAccountBlocked).toBe(false);
        await BackfillOnboardingMergeAccountBlockedTranslationKey();
        expect(await getOnyxValue(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY)).toBeUndefined();
    });

    it('retains guidance when persisting completion fails', async () => {
        // Given guidance that must survive an unsuccessful completion attempt
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {isMergingAccountBlocked: true});
        await Onyx.set(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY, 'onboarding.mergeBlockScreen.validatedPublicDomainSubtitle');
        jest.spyOn(Onyx, 'merge').mockRejectedValueOnce(new Error('Storage unavailable'));

        // When completion cannot be persisted
        await expect(completeOnboardingAfterAccountMerge()).rejects.toThrow('Storage unavailable');

        // Then the explanation remains available for a retry
        expect((await getOnyxValue(ONYXKEYS.NVP_ONBOARDING))?.isMergingAccountBlocked).toBe(true);
        expect(await getOnyxValue(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY)).toBe('onboarding.mergeBlockScreen.validatedPublicDomainSubtitle');
    });
});

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

describe('createJoinWorkspaceOnboardingContent', () => {
    beforeEach(() => {
        mockWrite.mockClear();
    });

    it('sends an Auth-compatible no-workspaces message', () => {
        // Given a surviving Concierge chat with no joinable workspaces.
        const conciergeChat = createMock<Report>({reportID: '123'});

        // When the empty-workspace follow-up is created.
        createJoinWorkspaceOnboardingContent('empty', 'company.com', 'employee@company.com', conciergeChat, undefined);

        // Then the command carries a positive action ID and raw HTML for Web-Expensify to sanitize and wrap.
        expect(mockWrite).toHaveBeenCalledTimes(1);
        expect(mockWrite.mock.calls.at(0)?.[0]).toBe(WRITE_COMMANDS.CREATE_JOIN_WORKSPACE_ONBOARDING_CONTENT);
        const parameters = mockWrite.mock.calls.at(0)?.[1];
        expect(parameters).toEqual(expect.objectContaining({event: 'noJoinableWorkspacesMessage'}));
        if (!parameters || !('data' in parameters) || typeof parameters.data !== 'string') {
            throw new Error('CreateJoinWorkspaceOnboardingContent did not include serialized data');
        }
        const data = JSON.parse(parameters.data) as unknown;
        const message = isRecord(data) ? data['0'] : undefined;
        if (!isRecord(message) || typeof message.reportActionID !== 'string' || typeof message.reportComment !== 'string') {
            throw new Error('CreateJoinWorkspaceOnboardingContent did not include a valid message');
        }
        expect(BigInt(message.reportActionID)).toBeGreaterThan(0n);
        expect(message.reportComment).not.toBe('');
    });
});
