import {cleanup, render, screen} from '@testing-library/react-native';

import type {ReceiptImageProps} from '@components/ReceiptImage';
import ReportActionItemImage from '@components/ReportActionItem/ReportActionItemImage';

import {clear as clearPersistedRequests, getLength as getPersistedRequestsLength} from '@libs/actions/PersistedRequests';
import * as QueuedOnyxUpdates from '@libs/actions/QueuedOnyxUpdates';
import {WRITE_COMMANDS} from '@libs/API/types';
import * as SequentialQueue from '@libs/Network/SequentialQueue';
import * as NetworkState from '@libs/NetworkState';
import ReceiptStorage from '@libs/ReceiptStorage';
import {getThumbnailAndImageURIs} from '@libs/ReceiptUtils';
import releaseUploadedFiles from '@libs/releaseUploadedFiles';
import * as RequestModule from '@libs/Request';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';
import type {AnyOnyxUpdate, AnyRequest} from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

import type {ComponentType, ReactNode} from 'react';
import type {ImageProps} from 'react-native';
import type {NullishDeep, OnyxKey} from 'react-native-onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../../utils/getOnyxValue';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/ReceiptStorage', () => jest.requireActual<Record<string, unknown>>('@libs/ReceiptStorage/index.ts'));

jest.mock('@libs/ActiveClientManager', () => ({
    isClientTheLeader: jest.fn(() => true),
    isReady: jest.fn(() => Promise.resolve()),
    init: jest.fn(),
    getLogTab: jest.fn(),
}));

jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => ({})));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: jest.fn(() => ({}))}));
jest.mock('@components/ShowContextMenuContext', () => ({useShowContextMenuState: jest.fn(() => ({}))}));
jest.mock('@components/ReportActionItem/ReceiptPDFOverlay', () => () => null);
jest.mock('@components/ReportActionItem/deferReceiptNavigation', () => ({__esModule: true, default: (callback: () => void) => callback()}));

jest.mock('@components/ConfirmedRoute', () => {
    const {Text: MockText} = jest.requireActual<{Text: ComponentType<{children: ReactNode}>}>('react-native');
    return () => <MockText>confirmed-route</MockText>;
});

jest.mock('@components/ReceiptImage', () => {
    const {Image: MockImage} = jest.requireActual<{Image: ComponentType<ImageProps>}>('react-native');
    return ({source, onLoadFailure}: ReceiptImageProps) => (
        <MockImage
            testID="receipt-image"
            source={typeof source === 'string' ? {uri: source} : source}
            onError={onLoadFailure}
        />
    );
});

const REMOTE_RECEIPT_1 = 'https://www.expensify.com/receipts/w_web_test_1.jpg';
const REMOTE_RECEIPT_2 = 'https://www.expensify.com/receipts/w_web_test_2.jpg';
const SUCCESS = CONST.JSON_CODE.SUCCESS;

let revokeObjectURLSpy: jest.SpyInstance<void, [string]>;

/** A picked web file with its object URL, which the app retains for the receipt it shows. */
function pickFile(uri: string): File {
    ReceiptStorage.retain(uri);
    return Object.assign(new File(['receipt-bytes'], 'receipt.jpg', {type: 'image/jpeg'}), {uri});
}

function transactionKey(transactionID: string): `${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}` {
    return `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`;
}

function buildTransaction(transactionID: string, receipt: Transaction['receipt'], overrides: Partial<Transaction> = {}): Transaction {
    return {
        transactionID,
        reportID: 'report1',
        amount: 1200,
        currency: CONST.CURRENCY.USD,
        created: '2026-12-22',
        merchant: 'Coffee Shop',
        receipt,
        ...overrides,
    };
}

/** A scanned receipt: the server copy is the source, and the upload's local copy is kept for display. */
function scannedReceipt(localSource: string, source = REMOTE_RECEIPT_1): Transaction['receipt'] {
    return {source, localSource, filename: 'receipt.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_READY};
}

function receiptUpdate(transactionID: string, source: string, extra: Record<string, unknown> = {}): AnyOnyxUpdate {
    return {onyxMethod: Onyx.METHOD.MERGE, key: transactionKey(transactionID), value: {receipt: {source, filename: 'receipt.jpg'}, ...extra}};
}

function reportActionUpdate(reportID: string, reportActionID: string): AnyOnyxUpdate {
    return {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, value: {[reportActionID]: {reportActionID}}};
}

function answer(onyxData: AnyOnyxUpdate[], jsonCode: number = SUCCESS): Response<OnyxKey> {
    return {jsonCode, onyxData};
}

/** The server answers each request in turn; its updates wait in the queue like real WRITE responses. */
function serverAnswers(...answers: Array<Response<OnyxKey>>) {
    let callCount = 0;
    return jest.spyOn(RequestModule, 'processWithMiddleware').mockImplementation(async () => {
        const response = answers.at(Math.min(callCount, answers.length - 1)) ?? answer([]);
        callCount += 1;
        await QueuedOnyxUpdates.queueOnyxUpdates(response.onyxData ?? []);
        return response;
    });
}

async function settle() {
    await waitForBatchedUpdates();
    await new Promise<void>((resolve) => {
        setImmediate(resolve);
    });
    await Promise.resolve();
}

/** Lets the release that an unmounting image defers by one tick run. */
function waitForDeferredRelease() {
    return new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
    });
}

/** Sends the requests through the queue together, as if they were queued while busy or offline, and waits until it drains. */
async function sendRequests(...requests: AnyRequest[]) {
    SequentialQueue.pause();
    for (const request of requests) {
        // eslint-disable-next-line no-await-in-loop -- the queue keeps the order of the pushes
        await SequentialQueue.push(request);
    }
    SequentialQueue.unpause();
    await SequentialQueue.waitForIdle();
    await settle();
}

function expectKept(uri: string) {
    expect(revokeObjectURLSpy).not.toHaveBeenCalledWith(uri);
    expect(ReceiptStorage.resolve(uri)).toBe(uri);
}

function expectReleased(uri: string) {
    expect(revokeObjectURLSpy).toHaveBeenCalledWith(uri);
    expect(ReceiptStorage.resolve(uri)).toBeUndefined();
}

function ReceiptImages({transaction, keys}: {transaction: Transaction; keys: string[]}) {
    const receiptURIs = getThumbnailAndImageURIs(transaction);
    return keys.map((key) => (
        <ReportActionItemImage
            key={key}
            {...receiptURIs}
            transaction={transaction}
            shouldUseThumbnailImage
        />
    ));
}

describe('web releaseUploadedFiles and ReceiptStorage', () => {
    beforeAll(() => {
        // Match src/setup/index.ts so Onyx.update merges transaction receipt updates into cached search snapshots.
        Onyx.init({keys: ONYXKEYS, snapshotMergeKeys: ['pendingAction', 'pendingFields', 'receipt']});
    });

    beforeEach(async () => {
        revokeObjectURLSpy = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
        NetworkState.setForceOffline(false);
        SequentialQueue.resetQueue();
        await clearPersistedRequests();
        await Onyx.clear();
        await SequentialQueue.clearQueueFlushedData();
        await QueuedOnyxUpdates.flushQueue();
        await waitForBatchedUpdates();
    });

    afterEach(() => {
        cleanup();
        jest.restoreAllMocks();
        SequentialQueue.resetQueue();
        NetworkState.setForceOffline(false);
    });

    describe('which uploads release their file', () => {
        it('releases a receipt once the server answer carries its copy', async () => {
            // Given a receipt upload whose answer stores the server's copy on the expense
            const uri = 'blob:https://new.expensify.com/receipt-success';
            serverAnswers(answer([receiptUpdate('tx1', REMOTE_RECEIPT_1)]));

            // When the upload succeeds
            await sendRequests({command: WRITE_COMMANDS.REQUEST_MONEY, data: {transactionID: 'tx1', receipt: pickFile(uri)}});

            // Then nothing names the local copy anymore, so it is released once
            expect(revokeObjectURLSpy).toHaveBeenCalledTimes(1);
            expectReleased(uri);
        });

        it('releases a chat photo once the server answer carries the sent action', async () => {
            // Given a chat photo whose answer carries the sent report action
            const uri = 'blob:https://new.expensify.com/chat-success';
            serverAnswers(answer([reportActionUpdate('report1', 'action1')]));

            // When the upload succeeds
            await sendRequests({command: WRITE_COMMANDS.ADD_ATTACHMENT, data: {reportActionID: 'action1', file: pickFile(uri)}});

            // Then the photo's local copy is released
            expect(revokeObjectURLSpy).toHaveBeenCalledTimes(1);
            expectReleased(uri);
        });

        it.each([
            ['a refused upload', answer([receiptUpdate('tx1', REMOTE_RECEIPT_1)], 400)],
            ['a successful answer without the server copy', answer([{onyxMethod: Onyx.METHOD.MERGE, key: transactionKey('tx1'), value: {errors: {uploadError: 'Not saved'}}}])],
        ])('keeps the receipt after %s', async (_, response) => {
            // Given a receipt upload whose answer does not give the server's copy
            const uri = 'blob:https://new.expensify.com/receipt-not-stored';
            serverAnswers(response);

            // When the queue processes it
            await sendRequests({command: WRITE_COMMANDS.REQUEST_MONEY, data: {transactionID: 'tx1', receipt: pickFile(uri)}});

            // Then the screens still need the local copy
            expectKept(uri);
        });

        it('keeps the receipt while the answer pauses the queue', async () => {
            // Given an answer that reports a gap in updates, so its data is not applied yet
            const uri = 'blob:https://new.expensify.com/receipt-paused';
            jest.spyOn(RequestModule, 'processWithMiddleware').mockResolvedValue({...answer([receiptUpdate('tx1', REMOTE_RECEIPT_1)]), shouldPauseQueue: true});

            // When the queue processes the upload
            await SequentialQueue.push({command: WRITE_COMMANDS.REQUEST_MONEY, data: {transactionID: 'tx1', receipt: pickFile(uri)}});
            await settle();

            // Then the queue pauses and the local copy stays
            expect(SequentialQueue.isPaused()).toBe(true);
            expectKept(uri);
        });

        it('keeps a room avatar, whose answer carries an action but not the new avatar address', async () => {
            // Given a room avatar change: the room shows the picked file until the server's address arrives
            const uri = 'blob:https://new.expensify.com/room-avatar';
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}room1`, {reportID: 'room1', avatarUrl: uri});
            serverAnswers(answer([reportActionUpdate('room1', 'avatarAction1')]));

            // When the change succeeds with an answer that has the avatar action only
            await sendRequests({command: WRITE_COMMANDS.UPDATE_ROOM_AVATAR, data: {reportID: 'room1', reportActionID: 'avatarAction1', file: pickFile(uri)}});

            // Then the avatar file is not released, because the room still names it
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}room1`))?.avatarUrl).toBe(uri);
            expectKept(uri);
        });

        it('keeps a group chat avatar', async () => {
            // Given a group chat avatar change
            const uri = 'blob:https://new.expensify.com/group-avatar';
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}group1`, {reportID: 'group1', avatarUrl: uri});
            serverAnswers(answer([{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}group1`, value: {pendingFields: {avatar: null}}}]));

            // When the change succeeds
            await sendRequests({command: WRITE_COMMANDS.UPDATE_GROUP_CHAT_AVATAR, data: {reportID: 'group1', file: pickFile(uri)}});

            // Then only receipt and chat uploads release their file, so the avatar keeps it
            expectKept(uri);
        });

        it('keeps the file of a command it does not know, even when the answer looks like a server copy', async () => {
            // Given an unknown upload command whose answer has both a receipt source and the request's action
            const uri = 'blob:https://new.expensify.com/unknown-command';
            serverAnswers(answer([receiptUpdate('tx1', REMOTE_RECEIPT_1), reportActionUpdate('report1', 'action1')]));

            // When it succeeds
            await sendRequests({command: 'UploadSomethingNew', data: {transactionID: 'tx1', reportActionID: 'action1', file: pickFile(uri)}});

            // Then nothing is released, because only named commands may release
            expect(revokeObjectURLSpy).not.toHaveBeenCalled();
            expectKept(uri);
        });
    });

    describe('when the server data is applied', () => {
        it('releases only after the queued updates are in Onyx', async () => {
            // Given a successful answer whose updates are still queued
            const uri = 'blob:https://new.expensify.com/deferred-flush';
            const response = answer([receiptUpdate('tx1', REMOTE_RECEIPT_1)]);
            await QueuedOnyxUpdates.queueOnyxUpdates(response.onyxData ?? []);

            // When the release is asked for before the queue flushes
            releaseUploadedFiles({command: WRITE_COMMANDS.REQUEST_MONEY, data: {transactionID: 'tx1', receipt: pickFile(uri)}}, response);
            await settle();

            // Then the file stays until the flush, and goes right after it
            expectKept(uri);
            await QueuedOnyxUpdates.flushQueue();
            await settle();
            expectReleased(uri);
        });

        it('keeps the file when the queued updates fail to apply', async () => {
            // Given a successful answer whose queued updates will fail to apply
            const uri = 'blob:https://new.expensify.com/flush-fails';
            const response = answer([receiptUpdate('tx1', REMOTE_RECEIPT_1)]);
            await QueuedOnyxUpdates.queueOnyxUpdates(response.onyxData ?? []);
            const updateSpy = jest.spyOn(Onyx, 'update').mockRejectedValueOnce(new Error('Onyx write failed'));

            // When the release waits for that flush
            releaseUploadedFiles({command: WRITE_COMMANDS.REQUEST_MONEY, data: {transactionID: 'tx1', receipt: pickFile(uri)}}, response);
            await expect(QueuedOnyxUpdates.flushQueue()).rejects.toThrow('Onyx write failed');
            await settle();
            updateSpy.mockRestore();

            // Then the screens still show the local copy, so it stays
            expectKept(uri);
        });
    });

    describe('receipts on screen', () => {
        it('keeps the file while either of two images shows it, and releases it after the last one closes', async () => {
            // Given two images of one scanned receipt, and its upload is done
            const uri = 'blob:https://new.expensify.com/two-views';
            ReceiptStorage.retain(uri);
            const transaction = buildTransaction('tx1', scannedReceipt(uri));
            const view = render(
                <ReceiptImages
                    transaction={transaction}
                    keys={['first', 'second']}
                />,
            );
            for (const image of screen.getAllByTestId('receipt-image')) {
                expect(image).toHaveProp('source', {uri});
            }
            ReceiptStorage.markUploaded(uri);

            // When the first image closes
            view.rerender(
                <ReceiptImages
                    transaction={transaction}
                    keys={['second']}
                />,
            );
            await waitForDeferredRelease();

            // Then the second one still holds the file, until it closes too
            expectKept(uri);
            view.unmount();
            await waitForDeferredRelease();
            expect(revokeObjectURLSpy).toHaveBeenCalledTimes(1);
            expectReleased(uri);
        });

        it('keeps the file when one image replaces another in the same commit', async () => {
            // Given one image of an uploaded scanned receipt
            const uri = 'blob:https://new.expensify.com/same-commit-handover';
            ReceiptStorage.retain(uri);
            const transaction = buildTransaction('tx1', scannedReceipt(uri));
            const view = render(
                <ReceiptImages
                    transaction={transaction}
                    keys={['before']}
                />,
            );
            ReceiptStorage.markUploaded(uri);

            // When a new image of the same receipt mounts in the commit that removes the old one
            view.rerender(
                <ReceiptImages
                    transaction={transaction}
                    keys={['after']}
                />,
            );
            await waitForDeferredRelease();

            // Then the new image keeps a readable file, which is released once it closes
            expect(screen.getByTestId('receipt-image')).toHaveProp('source', {uri});
            expectKept(uri);
            view.unmount();
            await waitForDeferredRelease();
            expectReleased(uri);
        });

        it('keeps the file for an image that mounts after the upload while another still shows it', async () => {
            // Given one image of an uploaded scanned receipt
            const uri = 'blob:https://new.expensify.com/second-mounts-after-mark';
            ReceiptStorage.retain(uri);
            const transaction = buildTransaction('tx1', scannedReceipt(uri));
            const view = render(
                <ReceiptImages
                    transaction={transaction}
                    keys={['first']}
                />,
            );
            ReceiptStorage.markUploaded(uri);

            // When a second image mounts and then the first one closes
            view.rerender(
                <ReceiptImages
                    transaction={transaction}
                    keys={['first', 'second']}
                />,
            );
            expect(screen.getAllByTestId('receipt-image').at(1)).toHaveProp('source', {uri});
            view.rerender(
                <ReceiptImages
                    transaction={transaction}
                    keys={['second']}
                />,
            );
            await waitForDeferredRelease();

            // Then the second image keeps it until it closes
            expectKept(uri);
            view.unmount();
            await waitForDeferredRelease();
            expectReleased(uri);
        });

        it('shows the server copy when an image mounts after the local copy was released', () => {
            // Given a scanned receipt whose local copy was released when nothing showed it
            const uri = 'blob:https://new.expensify.com/mounted-after-release';
            ReceiptStorage.retain(uri);
            ReceiptStorage.markUploaded(uri);
            expectReleased(uri);

            // When an image of it mounts later
            render(
                <ReceiptImages
                    transaction={buildTransaction('tx1', scannedReceipt(uri))}
                    keys={['late']}
                />,
            );

            // Then it shows the server's thumbnail
            expect(screen.getByTestId('receipt-image')).toHaveProp('source', {uri: `${REMOTE_RECEIPT_1}.1024.jpg`});
        });

        it('keeps a second pick of the same file, which has its own address', () => {
            // Given the same file picked twice, giving two addresses
            const firstUri = 'blob:https://new.expensify.com/picked-first';
            const secondUri = 'blob:https://new.expensify.com/picked-second';
            ReceiptStorage.retain(firstUri);
            ReceiptStorage.retain(secondUri);

            // When the first one is uploaded
            ReceiptStorage.markUploaded(firstUri);

            // Then only the first address is released, and the second receipt still shows its local copy
            expect(revokeObjectURLSpy).toHaveBeenCalledTimes(1);
            expectReleased(firstUri);
            render(
                <ReceiptImages
                    transaction={buildTransaction('tx2', scannedReceipt(secondUri, REMOTE_RECEIPT_2))}
                    keys={['second']}
                />,
            );
            expect(screen.getByTestId('receipt-image')).toHaveProp('source', {uri: secondUri});
        });
    });

    describe('other places that still name the local copy', () => {
        it('keeps the file while a second queued request with it is in flight, and releases it after the queue drains', async () => {
            // Given a tracked expense and its categorization queued with the same file, the second still waiting for its answer
            const uri = 'blob:https://new.expensify.com/second-write-in-flight';
            const file = pickFile(uri);
            let answerSecondRequest: (response: Response<OnyxKey>) => void = () => {};
            const secondRequestStarted = new Promise<void>((resolve) => {
                let callCount = 0;
                jest.spyOn(RequestModule, 'processWithMiddleware').mockImplementation(async () => {
                    callCount += 1;
                    const response =
                        callCount === 1
                            ? answer([receiptUpdate('tx1', REMOTE_RECEIPT_1)])
                            : await new Promise<Response<OnyxKey>>((settleAnswer) => {
                                  resolve();
                                  answerSecondRequest = settleAnswer;
                              });
                    await QueuedOnyxUpdates.queueOnyxUpdates(response.onyxData ?? []);
                    return response;
                });
            });
            SequentialQueue.pause();
            await SequentialQueue.push({command: WRITE_COMMANDS.TRACK_EXPENSE, data: {transactionID: 'tx1', receipt: file}});
            await SequentialQueue.push({command: WRITE_COMMANDS.CATEGORIZE_TRACKED_EXPENSE, data: {transactionID: 'tx1', receipt: file}});
            SequentialQueue.unpause();

            // When the first answer arrives
            await secondRequestStarted;
            await settle();

            // Then its data waits until the queue drains, so the file stays, and goes after the second answer
            expectKept(uri);
            answerSecondRequest(answer([receiptUpdate('tx1', REMOTE_RECEIPT_2)]));
            await SequentialQueue.waitForIdle();
            await settle();
            expectReleased(uri);
        });

        it('keeps the first receipt when a queued replacement is refused and its rollback restores the first receipt in the same flush', async () => {
            // Given a manual expense whose receipt was replaced before the first upload ended
            const firstUri = 'blob:https://new.expensify.com/first-manual';
            const secondUri = 'blob:https://new.expensify.com/replacement-refused';
            const firstFile = pickFile(firstUri);
            const secondFile = Object.assign(new File(['replacement'], 'replacement.jpg', {type: 'image/jpeg'}), {uri: secondUri});
            await Onyx.set(transactionKey('tx1'), buildTransaction('tx1', {source: secondUri, localSource: null, filename: 'replacement.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN}));
            const rollback = {receipt: {source: firstUri, filename: 'receipt.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN}, errors: {replaceError: 'Replace receipt failed'}};
            serverAnswers(answer([receiptUpdate('tx1', REMOTE_RECEIPT_1)]), answer([{onyxMethod: Onyx.METHOD.MERGE, key: transactionKey('tx1'), value: rollback}], 402));

            // When the first upload succeeds and the replacement is refused
            await sendRequests(
                {command: WRITE_COMMANDS.REQUEST_MONEY, data: {transactionID: 'tx1', receipt: firstFile}},
                {command: WRITE_COMMANDS.REPLACE_RECEIPT, data: {transactionID: 'tx1', receipt: secondFile}},
            );

            // Then the rollback put the first local copy back on the expense, so it is kept
            expect((await getOnyxValue(transactionKey('tx1')))?.receipt?.source).toBe(firstUri);
            expectKept(firstUri);
        });

        it('keeps the file while an expense form draft still names it (Submit, Categorize or Share of a tracked expense)', async () => {
            // Given a tracked scan copied into transactionsDraft_ while its receipt was uploading
            const uri = 'blob:https://new.expensify.com/tracked-draft';
            const draftKey = `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}tx1` as const;
            const trackedTransaction = buildTransaction('tx1', {source: uri, localSource: uri, filename: 'receipt.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_READY});
            await Onyx.set(transactionKey('tx1'), trackedTransaction);
            await Onyx.set(draftKey, trackedTransaction);
            serverAnswers(answer([receiptUpdate('tx1', REMOTE_RECEIPT_1)]));

            // When the upload succeeds
            await sendRequests({command: WRITE_COMMANDS.TRACK_EXPENSE, data: {transactionID: 'tx1', receipt: pickFile(uri)}});

            // Then the expense has the server copy, but the draft still shows the local one, so it stays
            expect((await getOnyxValue(transactionKey('tx1')))?.receipt?.source).toBe(REMOTE_RECEIPT_1);
            expect((await getOnyxValue(draftKey))?.receipt?.source).toBe(uri);
            expectKept(uri);
        });

        it('keeps the file of a scanned split whose creation draft was replaced while a split draft still names it', async () => {
            // Given a scanned split edited into a split draft, after another Create expense form replaced transactionsDraft_1
            const uri = 'blob:https://new.expensify.com/split-draft';
            const splitTransaction = buildTransaction(
                'tx1',
                {source: uri, filename: 'receipt.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_READY},
                {reportID: CONST.REPORT.SPLIT_REPORT_ID, amount: 0, merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT},
            );
            const creationDraftKey = `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}` as const;
            await Onyx.set(transactionKey('tx1'), splitTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}tx1`, splitTransaction);
            await Onyx.set(creationDraftKey, buildTransaction(CONST.IOU.OPTIMISTIC_TRANSACTION_ID, undefined));
            serverAnswers(answer([receiptUpdate('tx1', REMOTE_RECEIPT_1)]));

            // When the split's upload succeeds
            await sendRequests({command: WRITE_COMMANDS.START_SPLIT_BILL, data: {transactionID: 'tx1', receipt: pickFile(uri)}});

            // Then the split draft still shows the local copy, so it stays
            expect((await getOnyxValue(creationDraftKey))?.receipt?.source).toBeUndefined();
            expectKept(uri);
        });

        it.each([
            [
                'the chosen receipt of a merge',
                (uri: string) => ({sourceTransactionID: 'tx1', receipt: {source: uri, localSource: null, filename: 'receipt.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN}}),
            ],
            [
                'the merge list before a receipt is chosen',
                (uri: string) => ({eligibleTransactions: [buildTransaction('tx1', {source: uri, localSource: null, filename: 'receipt.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN})]}),
            ],
        ])('keeps the file while %s names it', async (_, buildMergeFields) => {
            // Given a merge that started while the receipt was uploading
            const uri = 'blob:https://new.expensify.com/merge';
            const mergeKey = `${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}txTarget` as const;
            await Onyx.set(transactionKey('tx1'), buildTransaction('tx1', {source: uri, localSource: null, filename: 'receipt.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN}));
            await Onyx.merge(mergeKey, {targetTransactionID: 'txTarget', ...buildMergeFields(uri)});
            serverAnswers(answer([receiptUpdate('tx1', REMOTE_RECEIPT_1)]));

            // When the upload succeeds
            await sendRequests({command: WRITE_COMMANDS.REQUEST_MONEY, data: {transactionID: 'tx1', receipt: pickFile(uri)}});

            // Then the merge pages still show the local copy, so it stays
            expect((await getOnyxValue(transactionKey('tx1')))?.receipt?.source).toBe(REMOTE_RECEIPT_1);
            expectKept(uri);
        });

        it('keeps the file while a search snapshot still names it after an edit answer without the receipt source', async () => {
            // Given a search snapshot listing the expense, and an edit queued during the upload
            const uri = 'blob:https://new.expensify.com/snapshot-stale';
            const manualTransaction = buildTransaction('tx1', {source: uri, filename: 'receipt.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN});
            const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}171759` as const;
            const snapshotData: NullishDeep<SearchResultDataType> = {};
            snapshotData[`${ONYXKEYS.COLLECTION.REPORT}report1`] = {reportID: 'report1'};
            snapshotData[transactionKey('tx1')] = manualTransaction;
            await Onyx.set(transactionKey('tx1'), manualTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}999999`, {search: {hash: 999999, type: CONST.SEARCH.DATA_TYPES.EXPENSE, hasResults: false}});
            await Onyx.merge(snapshotKey, {search: {hash: 171759, type: CONST.SEARCH.DATA_TYPES.EXPENSE, hasResults: true}, data: snapshotData});
            // The edit's answer has a receipt without source. Onyx's shallow snapshot merge then keeps the local address in the snapshot.
            const editAnswer = answer([{onyxMethod: Onyx.METHOD.MERGE, key: transactionKey('tx1'), value: {merchant: 'Edited Cafe', receipt: {state: CONST.IOU.RECEIPT_STATE.OPEN}}}]);
            serverAnswers(answer([receiptUpdate('tx1', REMOTE_RECEIPT_1)]), editAnswer);

            // When both answers land in the same flush
            await sendRequests(
                {command: WRITE_COMMANDS.REQUEST_MONEY, data: {transactionID: 'tx1', receipt: pickFile(uri)}},
                {command: WRITE_COMMANDS.UPDATE_MONEY_REQUEST_MERCHANT, data: {transactionID: 'tx1', merchant: 'Edited Cafe'}},
            );

            // Then Spend still shows the local copy from the snapshot, so it stays
            expect((await getOnyxValue(transactionKey('tx1')))?.receipt?.source).toBe(REMOTE_RECEIPT_1);
            expect((await getOnyxValue(snapshotKey))?.data?.[transactionKey('tx1')]?.receipt?.source).toBe(uri);
            expectKept(uri);
        });
    });

    describe('offline', () => {
        it('keeps the file while the upload waits offline, and releases it after it is sent', async () => {
            // Given a receipt upload made offline
            const uri = 'blob:https://new.expensify.com/offline-reconnect';
            const processSpy = serverAnswers(answer([receiptUpdate('tx1', REMOTE_RECEIPT_1)]));
            NetworkState.setForceOffline(true);
            await SequentialQueue.push({command: WRITE_COMMANDS.REQUEST_MONEY, data: {transactionID: 'tx1', receipt: pickFile(uri)}});
            await settle();
            expect(getPersistedRequestsLength()).toBe(1);
            expect(processSpy).not.toHaveBeenCalled();
            expectKept(uri);

            // When the app is back online and the queue sends it
            NetworkState.setForceOffline(false);
            SequentialQueue.flush();
            await SequentialQueue.waitForIdle();
            await settle();

            // Then it was sent once and its local copy is released
            expect(processSpy).toHaveBeenCalledTimes(1);
            expect(getPersistedRequestsLength()).toBe(0);
            expect(revokeObjectURLSpy).toHaveBeenCalledTimes(1);
            expectReleased(uri);
        });
    });
});
