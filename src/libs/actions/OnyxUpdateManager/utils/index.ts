import {getMissingOnyxUpdates} from '@libs/actions/App';
import Log from '@libs/Log';

import type {AnyDeferredUpdatesDictionary, AnyDetectGapAndSplitResult} from '@userActions/OnyxUpdateManager/types';
import {getEffectiveLastUpdateID, getPersistedLastUpdateID, hasRequestOnyxData} from '@userActions/OnyxUpdates';

import CONST from '@src/CONST';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import Onyx from 'react-native-onyx';

import {applyUpdates} from './applyUpdates';
import {clear, enqueue, getUpdates} from './DeferredOnyxUpdates';

/** An HTTPS response still owes its request's success, failure, and finally data when its onyxData is outdated, so its caller learns that it settled. */
function hasRequestData(update: AnyDeferredUpdatesDictionary[number]) {
    const {request} = update;
    return !!request && (!isEmptyObject(request.successData) || !isEmptyObject(request.failureData) || !isEmptyObject(request.finallyData));
}

/**
 * Recovery gave up on these deferred updates, so their server data is dropped. Each request still owes its finallyData,
 * because nothing else tells its caller that the request settled.
 */
function settleDroppedRequests(updates: AnyDeferredUpdatesDictionary): Promise<void> {
    const finallyData = Object.values(updates).flatMap((update) => update.request?.finallyData ?? []);
    return finallyData.length > 0 ? Onyx.update(finallyData) : Promise.resolve();
}

/**
 * In order for the deferred updates to be applied correctly in order,
 * we need to check if there are any gaps between deferred updates.
 * If there are gaps, we need to split the deferred updates into two parts:
 * 1. The applicable updates that can be applied immediately
 * 2. The updates after the gaps that need to be fetched and applied first
 * @param updates The deferred updates to be checked for gaps
 * @param lastUpdateIDFromClient An optional lastUpdateID passed to use instead of the lastUpdateIDAppliedToClient
 * @returns
 */
function detectGapsAndSplit(lastUpdateIDFromClient: number): AnyDetectGapAndSplitResult {
    // We only want to apply deferred updates that are newer than the last update that was applied to the client.
    // At this point, the missing updates from "GetMissingOnyxUpdates" have been applied already,
    // so we can safely filter out any outdated deferred updates.
    const pendingDeferredUpdates = getUpdates({minUpdateID: lastUpdateIDFromClient});

    // OnyxUpdates.apply() applies only the request data of an outdated response.
    const applicableUpdates: AnyDeferredUpdatesDictionary = {};
    for (const [lastUpdateID, update] of Object.entries(getUpdates())) {
        if (Number(lastUpdateID) <= lastUpdateIDFromClient && hasRequestData(update)) {
            applicableUpdates[Number(lastUpdateID)] = update;
        }
    }

    // If there are no remaining deferred updates after filtering out outdated updates,
    // we don't need to iterate over the deferred updates and check for gaps.
    if (Object.values(pendingDeferredUpdates).length === 0) {
        return {applicableUpdates, updatesAfterGaps: {}, latestMissingUpdateID: undefined};
    }

    const updateValues = Object.values(pendingDeferredUpdates);

    let gapExists = false;
    let firstUpdateIDAfterGaps: number | undefined;
    let latestMissingUpdateID: number | undefined;

    for (const [index, update] of updateValues.entries()) {
        const isFirst = index === 0;

        const lastUpdateID = Number(update.lastUpdateID);
        const previousUpdateID = Number(update.previousUpdateID);

        // Whether the previous update (of the current update) is outdated, because there was a newer update applied to the client.
        const isPreviousUpdateAlreadyApplied = previousUpdateID <= lastUpdateIDFromClient;

        // If any update's previousUpdateID doesn't match the lastUpdateID of the previous update,
        // the deferred updates aren't chained and we detected a gap.
        // For the first update, we need to check that the previousUpdateID of the current update is the same as the lastUpdateIDAppliedToClient.
        // For any other updates, we need to check if the previousUpdateID of the current update is found in the deferred updates.
        // If an update is chained, we can add it to the applicable updates.
        const isChainedToPreviousUpdate = isFirst ? isPreviousUpdateAlreadyApplied : !!pendingDeferredUpdates[previousUpdateID];
        if (isChainedToPreviousUpdate) {
            // If we found a gap in the deferred updates, we will not add any more updates to the applicable updates.
            // Instead, if we find two chained updates, we can set "firstUpdateIDAfterGaps" to the first update after the gap.
            if (gapExists) {
                // If there was a gap, "firstUpdateIDAfterGaps" isn't set and we find two chained updates,
                // we need to set "firstUpdateIDAfterGaps" to the first update after the gap.
                if (!firstUpdateIDAfterGaps) {
                    firstUpdateIDAfterGaps = previousUpdateID;
                }
            } else {
                // If no gap exists yet, we can add the update to the applicable updates
                applicableUpdates[lastUpdateID] = update;
            }
        } else {
            // If a previous update has already been applied to the client we should not detect a gap.
            // This can cause a recursion loop, because "validateAndApplyDeferredUpdates" will refetch
            // missing updates up to the previous update, which will then be applied again.
            if (isPreviousUpdateAlreadyApplied) {
                continue;
            }

            // When we find a (new) gap, we initially need to set "gapExists" to true
            // and reset "firstUpdateIDAfterGaps" and continue searching the first update after all gaps.
            gapExists = true;
            firstUpdateIDAfterGaps = undefined;

            // We need to set update the latest missing update to the previous update of the current unchained update.
            latestMissingUpdateID = previousUpdateID;
        }
    }

    const updatesAfterGaps: AnyDeferredUpdatesDictionary = {};
    if (gapExists) {
        // If there is a gap and we didn't detect two chained updates, "firstUpdateToBeAppliedAfterGap" will always be the the last deferred update.
        // We will fetch all missing updates up to the previous update and can always apply the last deferred update.
        const firstUpdateToBeAppliedAfterGap = firstUpdateIDAfterGaps ?? Number(updateValues.at(-1)?.lastUpdateID);

        // Add all deferred updates after the gap(s) to "updatesAfterGaps".
        // If "firstUpdateToBeAppliedAfterGap" is set to the last deferred update, the array will be empty.
        // The fetch covers the onyxData of the payloads before that update, but not their request data, so keep those for the next validation.
        for (const [lastUpdateID, update] of Object.entries(pendingDeferredUpdates)) {
            if (Number(lastUpdateID) < firstUpdateToBeAppliedAfterGap && (!hasRequestData(update) || applicableUpdates[Number(lastUpdateID)])) {
                continue;
            }

            updatesAfterGaps[Number(lastUpdateID)] = update;
        }
    }

    return {applicableUpdates, updatesAfterGaps, latestMissingUpdateID};
}

/**
 * Returns the deferred HTTPS responses that the client already covers and whose requests carry local Onyx data.
 * A catch-up can cover a deferred response before it is replayed. The response's server data is then redundant, but its
 * request's successData, failureData and finallyData never reached Onyx, so OnyxUpdates.apply still has to apply them.
 */
function getCoveredUpdatesWithRequestData(lastUpdateIDFromClient: number): AnyDeferredUpdatesDictionary {
    const coveredUpdates: AnyDeferredUpdatesDictionary = {};
    for (const [lastUpdateID, update] of Object.entries(getUpdates())) {
        if (Number(lastUpdateID) > lastUpdateIDFromClient || update.type !== CONST.ONYX_UPDATE_TYPES.HTTPS || !hasRequestOnyxData(update.request)) {
            continue;
        }
        coveredUpdates[Number(lastUpdateID)] = update;
    }
    return coveredUpdates;
}

// A catch-up queued behind staged WRITE updates lands only when the SequentialQueue flushes, which waits for the
// OnyxUpdateManager to finish. It made progress, but deferred updates applied now would land before it and get rewound by it.
function isFetchQueuedBehindStagedWrites(response: Awaited<ReturnType<typeof getMissingOnyxUpdates>>, lastUpdateIDFromClient: number): boolean {
    if (!response || response.jsonCode !== 200 || getPersistedLastUpdateID() > lastUpdateIDFromClient) {
        return false;
    }
    const responseLastUpdateID = Number(response.lastUpdateID ?? CONST.DEFAULT_NUMBER_ID);
    return responseLastUpdateID > lastUpdateIDFromClient && getEffectiveLastUpdateID() >= responseLastUpdateID;
}

/**
 * This function will check for gaps in the deferred updates and
 * apply the updates in order after the missing updates are fetched and applied.
 * Resolves with the deferred updates it held back because a gap fetch got queued behind staged WRITE updates;
 * the caller must replay them once the queue flushes.
 */
function validateAndApplyDeferredUpdates(
    clientLastUpdateID?: number,
    previousParams?: {newLastUpdateIDFromClient: number; latestMissingUpdateID: number},
): Promise<AnyDeferredUpdatesDictionary | undefined> {
    const lastUpdateIDFromClient = Math.max(clientLastUpdateID ?? CONST.DEFAULT_NUMBER_ID, getEffectiveLastUpdateID());

    Log.info('[DeferredUpdates] Processing deferred updates', false, {lastUpdateIDFromClient, previousParams});

    const {applicableUpdates: newUpdates, updatesAfterGaps, latestMissingUpdateID} = detectGapsAndSplit(lastUpdateIDFromClient);

    // The covered updates have lower IDs than the new ones, so applyUpdates still dispatches them in update order
    const applicableUpdates = {...getCoveredUpdatesWithRequestData(lastUpdateIDFromClient), ...newUpdates};

    // If there are no applicably deferred updates and no missing deferred updates,
    // we don't need to apply or re-fetch any updates. We can just unpause the queue by resolving.
    if (Object.values(applicableUpdates).length === 0 && latestMissingUpdateID === undefined) {
        return Promise.resolve(undefined);
    }

    // If newer updates got applied, we don't need to refetch for missing updates
    // and will re-trigger the "validateAndApplyDeferredUpdates" process
    if (latestMissingUpdateID) {
        Log.info('[DeferredUpdates] Gap detected in deferred updates', false, {lastUpdateIDFromClient, latestMissingUpdateID});

        return new Promise<AnyDeferredUpdatesDictionary | undefined>((resolve, reject) => {
            clear({shouldUnpauseSequentialQueue: false, shouldResetGetMissingOnyxUpdatesPromise: false});

            applyUpdates(applicableUpdates).then(() => {
                // After we have applied the applicable updates, there might have been new deferred updates added.
                // In the next (recursive) call of "validateAndApplyDeferredUpdates",
                // the initial "updatesAfterGaps" and all new deferred updates will be applied in order,
                // as long as there was no new gap detected. Otherwise, repeat the process.

                const newLastUpdateIDFromClient = Math.max(clientLastUpdateID ?? CONST.DEFAULT_NUMBER_ID, getEffectiveLastUpdateID());

                enqueue(updatesAfterGaps, {shouldPauseSequentialQueue: false});

                // If lastUpdateIDAppliedToClient got updated, we will just re-trigger the validation
                // and application of the current deferred updates.
                if (latestMissingUpdateID <= newLastUpdateIDFromClient) {
                    validateAndApplyDeferredUpdates(undefined, {newLastUpdateIDFromClient, latestMissingUpdateID}).then(resolve).catch(reject);
                    return;
                }

                // Prevent info loops of calls to GetMissingOnyxMessages
                if (previousParams?.newLastUpdateIDFromClient === newLastUpdateIDFromClient && previousParams?.latestMissingUpdateID === latestMissingUpdateID) {
                    Log.alert('[DeferredUpdates] Aborting call to GetMissingOnyxMessages, repeated params', {lastUpdateIDFromClient, latestMissingUpdateID, previousParams});
                    settleDroppedRequests(getUpdates())
                        .then(() => resolve(undefined))
                        .catch(reject);
                    return;
                }

                // Then we can fetch the missing updates and apply them
                getMissingOnyxUpdates(newLastUpdateIDFromClient, latestMissingUpdateID)
                    .then((response) => {
                        if (isFetchQueuedBehindStagedWrites(response, newLastUpdateIDFromClient)) {
                            Log.info('[DeferredUpdates] GetMissingOnyxMessages response is queued behind staged WRITE updates, holding back deferred updates until it flushes', false, {
                                newLastUpdateIDFromClient,
                                responseLastUpdateID: response?.lastUpdateID,
                            });
                            return getUpdates();
                        }
                        return validateAndApplyDeferredUpdates(undefined, {newLastUpdateIDFromClient, latestMissingUpdateID});
                    })
                    .then(resolve)
                    .catch(reject);
            });
        });
    }

    // If there are no gaps in the deferred updates, we can apply all deferred updates in order
    return applyUpdates(applicableUpdates).then(() => undefined);
}

export {applyUpdates, detectGapsAndSplit, isFetchQueuedBehindStagedWrites, settleDroppedRequests, validateAndApplyDeferredUpdates};
