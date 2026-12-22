/**
 * Frees the web object URLs of uploaded receipts and chat photos once the server's copy is in Onyx,
 * unless an expense, draft, split, merge or search snapshot still names the local URL.
 */
import ONYXKEYS from '@src/ONYXKEYS';
import type {MergeTransaction, SearchResults, Transaction} from '@src/types/onyx';
import type {AnyRequest} from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

import type {OnyxCollection, OnyxKey} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import {getCurrentFlushPromise} from './actions/QueuedOnyxUpdates';
import {WRITE_COMMANDS} from './API/types';
import {isRecord} from './ObjectUtils';
import ReceiptStorage from './ReceiptStorage';
import {RECEIPT_BEARING_COMMANDS} from './telemetry/ReceiptObservability';

/** Chat uploads, whose response carries the sent action with the server's copy. Other uploads, such as avatars, keep their file. */
const CHAT_ATTACHMENT_COMMANDS = new Set<string>([WRITE_COMMANDS.ADD_ATTACHMENT, WRITE_COMMANDS.ADD_TEXT_AND_ATTACHMENT]);

const transactionCollections: Record<string, OnyxCollection<Transaction>> = {};
let mergeTransactions: OnyxCollection<MergeTransaction>;
let snapshots: OnyxCollection<SearchResults>;

// We use `connectWithoutView` because these are read only after an upload finishes, never during render.
Onyx.connectWithoutView({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (transactionCollections.transactions = value)});
Onyx.connectWithoutView({key: ONYXKEYS.COLLECTION.TRANSACTION_DRAFT, callback: (value) => (transactionCollections.drafts = value)});
Onyx.connectWithoutView({key: ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT, callback: (value) => (transactionCollections.splits = value)});
Onyx.connectWithoutView({key: ONYXKEYS.COLLECTION.MERGE_TRANSACTION, callback: (value) => (mergeTransactions = value)});
Onyx.connectWithoutView({key: ONYXKEYS.COLLECTION.SNAPSHOT, callback: (value) => (snapshots = value)});

function getValues(value: unknown): unknown[] {
    return isRecord(value) ? Object.values(value) : [];
}

function hasLocalReceipt(entry: unknown, localSource: string): boolean {
    return isRecord(entry) && isRecord(entry.receipt) && entry.receipt.source === localSource;
}

/** Whether an expense, draft, split, merge, or search snapshot still holds this local URL. */
function isStillUsed(localSource: string): boolean {
    const mergeDrafts = Object.values(mergeTransactions ?? {});
    const lists: unknown[][] = [
        ...Object.values(transactionCollections).map((collection) => getValues(collection)),
        mergeDrafts,
        ...mergeDrafts.map((merge) => merge?.eligibleTransactions ?? []),
        ...Object.values(snapshots ?? {}).map((snapshot) => getValues(snapshot?.data)),
    ];
    return lists.some((entries) => entries.some((entry) => hasLocalReceipt(entry, localSource)));
}

/** Whether a receipt or chat upload's response carries the server's own copy of the file. */
function hasServerCopy({command, data = {}}: AnyRequest, onyxData: Response<OnyxKey>['onyxData']): boolean {
    const isReceiptUpload = RECEIPT_BEARING_COMMANDS.has(command);
    if (!isReceiptUpload && !CHAT_ATTACHMENT_COMMANDS.has(command)) {
        return false;
    }
    return !!onyxData?.some(({key, value}) => {
        const update: unknown = value;
        if (!isRecord(update)) {
            return false;
        }
        if (isReceiptUpload) {
            return key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION) && isRecord(update.receipt) && !!update.receipt.source;
        }
        return key.startsWith(ONYXKEYS.COLLECTION.REPORT_ACTIONS) && !!update[String(data.reportActionID)];
    });
}

/** Frees uploaded web object URLs once the server's data has landed in Onyx. */
function releaseUploadedFiles(request: AnyRequest, response: Response<OnyxKey>) {
    const files = Object.values(request.data ?? {}).filter((value) => value instanceof File);
    if (files.length === 0 || !hasServerCopy(request, response.onyxData)) {
        return;
    }
    getCurrentFlushPromise()
        .then(() => {
            for (const {uri, source} of files) {
                for (const localSource of new Set([uri, source])) {
                    if (localSource && !isStillUsed(localSource)) {
                        ReceiptStorage.markUploaded(localSource);
                    }
                }
            }
        })
        // Server data was not applied, so screens still need the local copy.
        .catch(() => {});
}

export default releaseUploadedFiles;
