// We need to keep this in a separate file, so that we can mock this function in tests.
import type {AnyDeferredUpdatesDictionary} from '@libs/actions/OnyxUpdateManager/types';
import {saveQueueFlushedData} from '@libs/Network/SequentialQueue';

import * as OnyxUpdates from '@userActions/OnyxUpdates';

import CONST from '@src/CONST';

// This function applies a list of updates to Onyx in order and resolves when all updates have been applied
const applyUpdates = (updates: AnyDeferredUpdatesDictionary) =>
    Promise.all(
        Object.values(updates).map((update) =>
            OnyxUpdates.apply(update).then(() => {
                // SequentialQueue skips the flush data of a response it deferred, so save it now that the response is staged, and it lands after it
                const queueFlushedData =
                    update.type === CONST.ONYX_UPDATE_TYPES.HTTPS && update.response?.jsonCode === CONST.JSON_CODE.SUCCESS ? update.request?.queueFlushedData : undefined;
                if (!queueFlushedData) {
                    return;
                }
                return saveQueueFlushedData(...queueFlushedData);
            }),
        ),
    );

// eslint-disable-next-line hosted/prefer-default-export
export {applyUpdates};
