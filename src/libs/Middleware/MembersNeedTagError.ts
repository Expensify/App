import {WRITE_COMMANDS} from '@libs/API/types';
import Log from '@libs/Log';
import {isRecord} from '@libs/ObjectUtils';

import {setMembersNeedTagModal} from '@userActions/Policy/Tag';

import CONST from '@src/CONST';
import type {PaginatedRequest} from '@src/types/onyx/Request';
import type Request from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

import type {OnyxKey} from 'react-native-onyx';

import type Middleware from './types';

/**
 * Middleware that catches the backend rejecting SetPolicyTagsEnabled because disabling the tags would leave members
 * without a tag they can use in that list. Write requests don't hand their response back to the caller, so it signals
 * the "Cannot disable tag" modal through Onyx with the members the backend sent. The request's failureData already
 * puts the tags back.
 */
const MembersNeedTagError: Middleware = <TKey extends OnyxKey>(responsePromise: Promise<Response<TKey> | void>, request: Request<TKey> | PaginatedRequest<TKey>) =>
    responsePromise.then((response) => {
        if (request?.command !== WRITE_COMMANDS.SET_POLICY_TAGS_ENABLED || !response || response.jsonCode === CONST.JSON_CODE.SUCCESS) {
            return response;
        }

        const accountIDs = response.additionalData?.accountIDs;
        const policyID = request.data?.policyID;
        const tags = request.data?.tags;
        // The request keeps tagListIndex as a number, but a request replayed from storage may hold it as a string.
        const tagListIndex = Number(request.data?.tagListIndex);
        if (!accountIDs?.length || typeof policyID !== 'string' || typeof tags !== 'string' || Number.isNaN(tagListIndex)) {
            return response;
        }

        // The request sends each tag as {name, enabled}. Without the names the modal falls back to its bulk title.
        let tagNames: string[] = [];
        try {
            const parsedTags: unknown = JSON.parse(tags);
            if (Array.isArray(parsedTags)) {
                tagNames = parsedTags.map((tag: unknown) => (isRecord(tag) && typeof tag.name === 'string' ? tag.name : '')).filter((name) => !!name);
            }
        } catch (error) {
            Log.warn('MembersNeedTagError: could not parse the request tags', {error});
        }

        setMembersNeedTagModal(policyID, accountIDs, tagNames, tagListIndex);
        return response;
    });

export default MembersNeedTagError;
