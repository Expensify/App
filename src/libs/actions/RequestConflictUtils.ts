import AgentZeroOptimisticStore from '@libs/AgentZeroOptimisticStore';
import type {OpenReportParams, SignInUserWithLinkParams, UpdateCommentParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import type {ApiRequestCommandParameters} from '@libs/API/types';
import {splitExtensionFromFileName} from '@libs/fileDownload/FileUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type OnyxRequest from '@src/types/onyx/Request';
import type {AnyRequest, ConflictActionData, ConflictData} from '@src/types/onyx/Request';

import type {OnyxKey, OnyxUpdate} from 'react-native-onyx';
import type {TupleToUnion} from 'type-fest';

import Onyx from 'react-native-onyx';

type AnyRequestMatcher = (request: AnyRequest) => boolean;

const addNewMessage = new Set<string>([WRITE_COMMANDS.ADD_COMMENT, WRITE_COMMANDS.ADD_ATTACHMENT, WRITE_COMMANDS.ADD_TEXT_AND_ATTACHMENT]);

const commentsToBeDeleted = new Set<string>([
    WRITE_COMMANDS.ADD_COMMENT,
    WRITE_COMMANDS.ADD_ATTACHMENT,
    WRITE_COMMANDS.ADD_TEXT_AND_ATTACHMENT,
    WRITE_COMMANDS.UPDATE_COMMENT,
    WRITE_COMMANDS.ADD_EMOJI_REACTION,
    WRITE_COMMANDS.REMOVE_EMOJI_REACTION,
]);

const enablePolicyFeatureCommand = [
    WRITE_COMMANDS.ENABLE_POLICY_DISTANCE_RATES,
    WRITE_COMMANDS.ENABLE_POLICY_EXPENSIFY_CARDS,
    WRITE_COMMANDS.ENABLE_POLICY_COMPANY_CARDS,
    WRITE_COMMANDS.ENABLE_POLICY_CONNECTIONS,
    WRITE_COMMANDS.ENABLE_POLICY_HR,
    WRITE_COMMANDS.ENABLE_POLICY_RECRUITING,
    WRITE_COMMANDS.ENABLE_POLICY_MCP,
    WRITE_COMMANDS.TOGGLE_RECEIPT_PARTNERS,
    WRITE_COMMANDS.ENABLE_POLICY_CATEGORIES,
    WRITE_COMMANDS.ENABLE_POLICY_TAGS,
    WRITE_COMMANDS.ENABLE_POLICY_TAXES,
    WRITE_COMMANDS.ENABLE_POLICY_REPORT_FIELDS,
    WRITE_COMMANDS.ENABLE_POLICY_INVOICE_FIELDS,
    WRITE_COMMANDS.ENABLE_POLICY_WORKFLOWS,
    WRITE_COMMANDS.SET_POLICY_RULES_ENABLED,
    WRITE_COMMANDS.ENABLE_POLICY_INVOICING,
    WRITE_COMMANDS.ENABLE_POLICY_TRAVEL,
    WRITE_COMMANDS.ENABLE_POLICY_TIME_TRACKING,
] as const;

type EnablePolicyFeatureCommand = TupleToUnion<typeof enablePolicyFeatureCommand>;

function createUpdateCommentMatcher(reportActionID: string) {
    return function (request: AnyRequest) {
        return request.command === WRITE_COMMANDS.UPDATE_COMMENT && request.data?.reportActionID === reportActionID;
    };
}

/**
 * Determines the appropriate action for handling duplication conflicts in persisted requests.
 *
 * This method checks if any request in the list of persisted requests matches the criteria defined by the request matcher function.
 * - If no match is found, it suggests adding the request to the list, indicating a 'push' action.
 * - If a match is found, it suggests updating the existing entry, indicating a 'replace' action at the found index.
 */
function resolveDuplicationConflictAction(persistedRequests: AnyRequest[], requestMatcher: AnyRequestMatcher): ConflictActionData {
    const index = persistedRequests.findIndex(requestMatcher);
    if (index === -1) {
        return {
            conflictAction: {
                type: 'push',
            },
        };
    }

    return {
        conflictAction: {
            type: 'replace',
            index,
        },
    };
}

/**
 * Duplicate resolver for an incoming OpenApp. See the Conflict Resolution section of
 * contributingGuides/SEQUENTIAL_QUEUE.md.
 *
 * OpenApp re-fetches the whole account, so one already in flight makes an incoming one redundant. The generic
 * resolver cannot see that, because the in-flight request has already left the persisted queue.
 */
function resolveOpenAppDuplicationConflictAction(persistedRequests: AnyRequest[], ongoingRequest: AnyRequest | null, shouldDedupeWithInFlight: boolean): ConflictActionData {
    if (shouldDedupeWithInFlight && ongoingRequest?.command === WRITE_COMMANDS.OPEN_APP) {
        return {
            conflictAction: {
                type: 'noAction',
            },
        };
    }

    return resolveDuplicationConflictAction(persistedRequests, (request) => request.command === WRITE_COMMANDS.OPEN_APP);
}

function resolveOpenReportDuplicationConflictAction<TKey extends OnyxKey>(persistedRequests: Array<OnyxRequest<TKey>>, parameters: OpenReportParams): ConflictActionData {
    for (let index = 0; index < persistedRequests.length; index++) {
        const request = persistedRequests.at(index);
        if (request?.command === WRITE_COMMANDS.OPEN_REPORT && request.data?.reportID === parameters.reportID && request.data?.emailList === parameters.emailList) {
            // If the previous request had guided setup data, we can safely ignore the new request
            if (request.data.guidedSetupData) {
                return {
                    conflictAction: {
                        type: 'noAction',
                    },
                };
            }

            // The queued request carries the participants needed to create the optimistic chat on the
            // server (e.g. from navigateToAndOpenReportWithAccountIDs). A follow-up OpenReport fired by
            // ReportFetchHandler when the screen mounts has no participants. Replacing would drop the
            // accountIDList, leaving the server with no way to resolve the optimistic reportID — Auth
            // returns NIL reportSummary and PHP throws "Report not found" (da7984df).
            const queuedHasParticipants = !!(request.data?.emailList || request.data?.accountIDList);
            const newHasParticipants = !!(parameters.emailList || parameters.accountIDList);
            if (queuedHasParticipants && !newHasParticipants) {
                return {
                    conflictAction: {
                        type: 'noAction',
                    },
                };
            }

            // In other cases it's safe to replace the previous request with the new one
            return {
                conflictAction: {
                    type: 'replace',
                    index,
                },
            };
        }
    }

    // If we didn't find any request to replace, we should push the new request
    return {
        conflictAction: {
            type: 'push',
        },
    };
}

function isReconnectFamilyRequest(request: AnyRequest | null | undefined): request is AnyRequest {
    return !!request && (request.command === WRITE_COMMANDS.OPEN_APP || request.command === WRITE_COMMANDS.RECONNECT_APP);
}

/**
 * Read the `updateIDFrom` coverage marker off untyped reconnect params. Returns the number, or undefined
 * when the param is missing or not a number.
 */
function readUpdateIDFrom(params: unknown): number | undefined {
    if (typeof params === 'object' && params !== null && 'updateIDFrom' in params && typeof params.updateIDFrom === 'number') {
        return params.updateIDFrom;
    }
    return undefined;
}

/**
 * How far back a reconnect re-fetches: a lower number means more coverage. OpenApp and a full
 * ReconnectApp re-fetch everything (0); an incremental ReconnectApp covers only from its
 * `updateIDFrom` onward. Mirrors the `!updateIDFrom` "is full reconnect" notion in App.ts.
 */
function reconnectCoverageFrom(request: AnyRequest): number {
    const updateIDFrom = request.data?.updateIDFrom;
    return typeof updateIDFrom === 'number' ? updateIDFrom : 0;
}

function isFullDownloadRequest(request: AnyRequest): boolean {
    return isReconnectFamilyRequest(request) && reconnectCoverageFrom(request) === 0;
}

/**
 * Coverage-based duplicate resolver for an incoming ReconnectApp. See the Conflict Resolution section of
 * contributingGuides/SEQUENTIAL_QUEUE.md for how coverage and the ongoing-request check decide the outcome.
 * Preserve it in the SequentialQueue refactor.
 */
function resolveReconnectDuplicationConflictAction(persistedRequests: AnyRequest[], ongoingRequest: AnyRequest | null, incomingRequest: AnyRequest): ConflictActionData {
    const incomingCoverage = reconnectCoverageFrom(incomingRequest);
    const isCovered = [ongoingRequest, ...persistedRequests].some((live) => isReconnectFamilyRequest(live) && reconnectCoverageFrom(live) <= incomingCoverage);

    if (isCovered) {
        return {
            conflictAction: {
                type: 'noAction',
            },
        };
    }

    // The incoming reconnect is wider than everything live, so drop the now-redundant narrower
    // reconnects still waiting in the queue (never the in-flight one) to avoid an extra fetch.
    const indicesToDelete = persistedRequests.reduce<number[]>((indices, request, index) => {
        if (isReconnectFamilyRequest(request) && reconnectCoverageFrom(request) > incomingCoverage) {
            indices.push(index);
        }
        return indices;
    }, []);

    if (indicesToDelete.length > 0) {
        return {
            conflictAction: {
                type: 'delete',
                indices: indicesToDelete,
                pushNewRequest: true,
            },
        };
    }

    return {
        conflictAction: {
            type: 'push',
        },
    };
}

function resolveCommentDeletionConflicts<TKey extends OnyxKey>(persistedRequests: Array<OnyxRequest<TKey>>, reportActionID: string, originalReportID: string): ConflictActionData {
    const commentIndicesToDelete: number[] = [];
    const commentCouldBeThread: Record<string, number> = {};
    let addCommentFound = false;
    for (const [index, request] of persistedRequests.entries()) {
        // If the request will open a Thread, we should not delete the comment and we should send all the requests
        if (request.command === WRITE_COMMANDS.OPEN_REPORT && request.data?.parentReportActionID === reportActionID && reportActionID in commentCouldBeThread) {
            const indexToRemove = commentCouldBeThread[reportActionID];
            commentIndicesToDelete.splice(indexToRemove, 1);
            // The new message performs some changes in Onyx, we want to keep those changes.
            addCommentFound = false;
            continue;
        }

        if (!commentsToBeDeleted.has(request.command) || request.data?.reportActionID !== reportActionID) {
            continue;
        }

        // If we find a new message, we probably want to remove it and not perform any request given that the server
        // doesn't know about it yet.
        if (addNewMessage.has(request.command) && !request.isRollback) {
            addCommentFound = true;
            commentCouldBeThread[reportActionID] = commentIndicesToDelete.length;
        }
        commentIndicesToDelete.push(index);
    }

    if (commentIndicesToDelete.length === 0) {
        return {
            conflictAction: {
                type: 'push',
            },
        };
    }

    if (addCommentFound) {
        // The new message performs some changes in Onyx, so we need to rollback those changes.
        const rollbackData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalReportID}`,
                value: {
                    [reportActionID]: null,
                },
            },
        ];
        Onyx.update(rollbackData);
        // The queued send is dropped before reaching the server, so clear any local Concierge turn waiting for it.
        AgentZeroOptimisticStore.completeTurn(reportActionID);
    }

    return {
        conflictAction: {
            type: 'delete',
            indices: commentIndicesToDelete,
            pushNewRequest: !addCommentFound,
        },
    };
}

/**
 * The server reads the stored file's extension from the name it is uploaded under, and a download can only put back
 * an extension the stored copy already has. So dropping it in a rename would leave the file with none for good.
 */
function keepExtension(currentName: string, newName: string): string {
    if (splitExtensionFromFileName(newName).fileExtension) {
        return newName;
    }
    const currentExtension = splitExtensionFromFileName(currentName).fileExtension;
    return currentExtension ? `${newName}.${currentExtension}` : newName;
}

/**
 * The server builds the stored attachment from the uploaded file, so a rename only survives if the queued file
 * carries the new name. `File.name` is readonly on web, hence the rebuild; native picker results are plain objects.
 */
function renameQueuedAttachment(file: unknown, name: string): unknown {
    if (typeof File !== 'undefined' && file instanceof File) {
        // The constructor copies only the standard fields, so `uri` and `source` are put back: the native payload
        // reads them to find the file on disk, and a share lands here as a File rather than a plain object.
        const renamed = keepExtension(file.name, name);
        return Object.assign(new File([file], renamed, {type: file.type, lastModified: file.lastModified}), {uri: file.uri, source: file.source});
    }
    if (typeof file !== 'object' || file === null) {
        return file;
    }
    const currentName = 'name' in file && typeof file.name === 'string' ? file.name : '';
    return {...file, name: keepExtension(currentName, name)};
}

function resolveEditCommentWithNewAddCommentRequest<TKey extends OnyxKey>(
    persistedRequests: Array<OnyxRequest<TKey>>,
    parameters: UpdateCommentParams,
    reportActionID: string,
    addCommentIndex: number,
    removedAttachmentIDs: string[] = [],
    renamedAttachmentLabels: Partial<Record<string, string>> = {},
): ConflictActionData {
    const indicesToDelete: number[] = [];
    for (const [index, request] of persistedRequests.entries()) {
        if (request.command !== WRITE_COMMANDS.UPDATE_COMMENT || request.data?.reportActionID !== reportActionID) {
            continue;
        }
        indicesToDelete.push(index);
    }

    const currentAddComment = persistedRequests.at(addCommentIndex);
    let nextAction: ConflictData | undefined;
    if (currentAddComment) {
        currentAddComment.data = {...currentAddComment.data, ...parameters};

        // The queued request keeps its own files, so without dropping them the server would re-add attachments the edit removed.
        if (removedAttachmentIDs.length > 0 || Object.keys(renamedAttachmentLabels).length > 0) {
            const data = currentAddComment.data;
            const fileKeys = ['file', ...Object.keys(data).filter((key) => CONST.ADDITIONAL_ATTACHMENT_FILE_KEY_REGEX.test(key))];
            const attachmentIDs = typeof data.attachmentIDs === 'string' ? data.attachmentIDs.split(',') : [data.attachmentID];
            const keptAttachments = fileKeys
                .map((key, index) => ({file: data[key], attachmentID: attachmentIDs.at(index)}))
                .filter(({file, attachmentID}) => !!file && !(typeof attachmentID === 'string' && removedAttachmentIDs.includes(attachmentID)))
                .map(({file, attachmentID}) => {
                    const renamedLabel = typeof attachmentID === 'string' ? renamedAttachmentLabels[attachmentID] : undefined;
                    return {file: renamedLabel ? renameQueuedAttachment(file, renamedLabel) : file, attachmentID};
                });

            for (const key of fileKeys) {
                delete data[key];
            }
            for (const [index, {file}] of keptAttachments.entries()) {
                data[index === 0 ? 'file' : `file_${index}`] = file;
            }
            data.attachmentID = keptAttachments.at(0)?.attachmentID;
            data.attachmentIDs = keptAttachments.length > 1 ? keptAttachments.map(({attachmentID}) => attachmentID).join(',') : undefined;
            if (keptAttachments.length === 0) {
                currentAddComment.command = WRITE_COMMANDS.ADD_COMMENT;
            }
        }

        nextAction = {
            type: 'replace',
            index: addCommentIndex,
            request: currentAddComment,
        };

        if (indicesToDelete.length === 0) {
            return {
                conflictAction: nextAction,
            };
        }
    }

    return {
        conflictAction: {
            type: 'delete',
            indices: indicesToDelete,
            pushNewRequest: false,
            nextAction,
        },
    };
}

function resolveEnableFeatureConflicts<TKey extends OnyxKey>(
    command: EnablePolicyFeatureCommand,
    persistedRequests: Array<OnyxRequest<TKey>>,
    parameters: ApiRequestCommandParameters[EnablePolicyFeatureCommand],
): ConflictActionData {
    const deleteRequestIndex = persistedRequests.findIndex(
        (request) => request.command === command && request.data?.policyID === parameters.policyID && request.data?.enabled !== parameters.enabled,
    );

    if (deleteRequestIndex === -1) {
        return {
            conflictAction: {
                type: 'push',
            },
        };
    }

    return {
        conflictAction: {
            type: 'delete',
            indices: [deleteRequestIndex],
            pushNewRequest: false,
        },
    };
}

/**
 * Removing the vacation delegate supersedes any change to it still waiting in the queue, e.g. a clear after date changed offline
 * before the removal. Sending that change first would let its response bring the removed delegate back until the removal lands.
 * Only the current user's own delegate is matched, so a domain admin's change for a member is left alone.
 */
function resolveVacationDelegateDeletionConflicts<TKey extends OnyxKey>(persistedRequests: Array<OnyxRequest<TKey>>): ConflictActionData {
    const indicesToDelete = persistedRequests.reduce<number[]>((indices, request, index) => {
        if (request.command === WRITE_COMMANDS.SET_VACATION_DELEGATE && !request.data?.domainAccountID) {
            indices.push(index);
        }
        return indices;
    }, []);

    if (indicesToDelete.length === 0) {
        return {
            conflictAction: {
                type: 'push',
            },
        };
    }

    return {
        conflictAction: {
            type: 'delete',
            indices: indicesToDelete,
            pushNewRequest: true,
        },
    };
}

/**
 * Replacements before a detach belong to the receipt history. An upload already attempted may also be stored on the
 * server, so only later unsent replacements can be dropped. Return their indices oldest first for rollback inheritance.
 */
function getSupersededReplaceReceiptIndices(persistedRequests: AnyRequest[], transactionID: string): number[] {
    const indices: number[] = [];
    for (let index = persistedRequests.length - 1; index >= 0; index--) {
        const request = persistedRequests.at(index);
        if (request?.data?.transactionID !== transactionID) {
            continue;
        }
        if (request.command === WRITE_COMMANDS.DETACH_RECEIPT || (request.command === WRITE_COMMANDS.REPLACE_RECEIPT && request.isRollback)) {
            break;
        }
        if (request.command === WRITE_COMMANDS.REPLACE_RECEIPT) {
            indices.unshift(index);
        }
    }
    return indices;
}

/** Append the latest upload after dependencies queued since the superseded uploads, such as the thread's OpenReport. */
function resolveReplaceReceiptConflicts(persistedRequests: AnyRequest[], transactionID: string): ConflictActionData {
    const indices = getSupersededReplaceReceiptIndices(persistedRequests, transactionID);
    if (indices.length === 0) {
        return {conflictAction: {type: 'push'}};
    }
    return {conflictAction: {type: 'delete', indices, pushNewRequest: true}};
}

/**
 * Duplicate resolver for an incoming SigninUserWithLink. After a reload the queue replays the saved request while the
 * magic link page sends its own with the same single-use code, and the second one is refused. So a request for the same
 * account and code that is in flight or queued makes the incoming one redundant, and that request decides the result.
 * Locale, device and 2FA code are not compared, since they can differ between two page loads of the same sign-in.
 */
function resolveSignInWithLinkConflict(persistedRequests: AnyRequest[], ongoingRequest: AnyRequest | null, params: SignInUserWithLinkParams): ConflictActionData {
    const isDuplicate = [ongoingRequest, ...persistedRequests].some(
        (request) => request?.command === WRITE_COMMANDS.SIGN_IN_USER_WITH_LINK && request.data?.accountID === params.accountID && request.data?.validateCode === params.validateCode,
    );

    if (isDuplicate) {
        return {conflictAction: {type: 'noAction'}};
    }

    return {conflictAction: {type: 'push'}};
}

export {
    getSupersededReplaceReceiptIndices,
    resolveReplaceReceiptConflicts,
    resolveDuplicationConflictAction,
    resolveOpenAppDuplicationConflictAction,
    resolveOpenReportDuplicationConflictAction,
    resolveReconnectDuplicationConflictAction,
    readUpdateIDFrom,
    reconnectCoverageFrom,
    isFullDownloadRequest,
    isReconnectFamilyRequest,
    resolveCommentDeletionConflicts,
    resolveEditCommentWithNewAddCommentRequest,
    createUpdateCommentMatcher,
    resolveEnableFeatureConflicts,
    enablePolicyFeatureCommand,
    resolveVacationDelegateDeletionConflicts,
    resolveSignInWithLinkConflict,
};

export type {EnablePolicyFeatureCommand, AnyRequestMatcher};
