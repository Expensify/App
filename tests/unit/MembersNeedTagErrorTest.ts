import {WRITE_COMMANDS} from '@libs/API/types';
import membersNeedTagError from '@libs/Middleware/MembersNeedTagError';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type Request from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

import type {OnyxKey} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const POLICY_ID = 'ABC123';

function buildDisableRequest(overrides: Partial<Request<OnyxKey>> = {}): Request<OnyxKey> {
    return {
        command: WRITE_COMMANDS.SET_POLICY_TAGS_ENABLED,
        data: {
            policyID: POLICY_ID,
            tags: JSON.stringify([
                {name: 'Sales', enabled: false},
                {name: 'Engineering', enabled: false},
            ]),
            tagListIndex: 1,
        },
        ...overrides,
    };
}

function buildResponse(overrides: Partial<Response<OnyxKey>> = {}): Response<OnyxKey> {
    return {
        jsonCode: CONST.JSON_CODE.EXP_ERROR,
        additionalData: {accountIDs: [222, 333]},
        ...overrides,
    };
}

async function getModalSignal() {
    await waitForBatchedUpdates();
    return Onyx.get(ONYXKEYS.RAM_ONLY_MEMBERS_NEED_TAG_MODAL);
}

describe('MembersNeedTagError', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => Onyx.clear().then(waitForBatchedUpdates));

    it('signals the modal with the members the backend refused to leave without a tag', async () => {
        // Given the backend rejected disabling two tags of the second list because of two members
        const response = buildResponse();

        // When the response passes through the middleware
        const result = await membersNeedTagError(Promise.resolve(response), buildDisableRequest(), true);

        // Then the modal is signalled for that workspace, those members, both tags and their list, and the response is untouched
        expect(await getModalSignal()).toEqual({policyID: POLICY_ID, accountIDs: [222, 333], tagNames: ['Sales', 'Engineering'], tagListIndex: 1, isRemovingAccess: false});
        expect(result).toBe(response);
    });

    it('reads the list of a request replayed from storage, which may hold its index as a string', async () => {
        // Given a queued disable whose tagListIndex came back as a string
        const request = buildDisableRequest({data: {policyID: POLICY_ID, tags: JSON.stringify([{name: 'Sales', enabled: false}]), tagListIndex: '0'}});

        // When the backend rejects it
        await membersNeedTagError(Promise.resolve(buildResponse()), request, true);

        // Then the modal still names the right list
        expect((await getModalSignal())?.tagListIndex).toBe(0);
    });

    it('does nothing when the disable succeeded', async () => {
        // Given the backend accepted the disable
        // When the response passes through the middleware
        await membersNeedTagError(Promise.resolve(buildResponse({jsonCode: CONST.JSON_CODE.SUCCESS})), buildDisableRequest(), true);

        // Then no modal is signalled
        expect(await getModalSignal()).toBeFalsy();
    });

    it('does nothing when the failure has no members, such as a generic error', async () => {
        // Given the backend failed for another reason, so it sent no accountIDs
        // When the response passes through the middleware
        await membersNeedTagError(Promise.resolve(buildResponse({additionalData: undefined})), buildDisableRequest(), true);

        // Then no modal is signalled, and the tag row's own error covers it
        expect(await getModalSignal()).toBeFalsy();
    });

    it('ignores other commands', async () => {
        // Given another tag command failed with accountIDs
        // When the response passes through the middleware
        await membersNeedTagError(Promise.resolve(buildResponse()), buildDisableRequest({command: WRITE_COMMANDS.SET_POLICY_TAGS_REQUIRED}), true);

        // Then no modal is signalled, since only disabling tags can leave members without one
        expect(await getModalSignal()).toBeFalsy();
    });
});
