import ensureDirectory from '@libs/ensureDirectory';
import {checkFileExistsWithReason} from '@libs/fileDownload/checkFileExists';
import {cleanFileName, isLocalFile} from '@libs/fileDownload/FileUtils';
import fileURIToPath from '@libs/fileURIToPath';
import getReceiptsUploadFolderPath from '@libs/getReceiptsUploadFolderPath';
import Log from '@libs/Log';
import {rand64} from '@libs/NumberUtils';

import ReactNativeBlobUtil from 'react-native-blob-util';

import type ReceiptStorage from './types';

import {toDurableName} from './durableFolder';
import {claimForRead} from './receiptUpgrades';

// A durable name is the bare filename inside the receipts folder. Never store a full path: iOS moves
// the app data container on most upgrades, so an absolute path stored before the upgrade names a
// directory the device no longer has, even though iOS carried the file itself across.

const SWEEP_IDLE_TIMEOUT_MS = 10000;

// Specific enough that no adopted file carries them: `adopt` keeps the picked file's extension, so a plain
// `.backup` attachment would otherwise look like a swap leftover to the sweep.
const STAGED_SUFFIX = '.receipt-swap-staged';
const BACKUP_SUFFIX = '.receipt-swap-backup';

// Listing the receipts folder grows with every queued receipt and blocks every other native call on Android
// while it runs, so the sweep lists this folder of pending swaps instead.
const PENDING_SWAPS_FOLDER = '.pending-receipt-swaps';

// A cross-filesystem adoption copies into this folder before renaming the copy onto the receipt's name. Keeping the
// copies in their own folder lets the startup sweep remove the ones a killed app left behind without listing receipts.
const PARTIAL_COPIES_FOLDER = '.receipt-partial-copies';

const swapsInFlight = new Map<string, Promise<unknown>>();

const committedSwaps = new Map<string, Promise<void>>();

const restoresInFlight = new Map<string, Promise<boolean>>();

async function waitForCommittedSwap(target: string) {
    await committedSwaps.get(target)?.catch(() => {});
}

async function verify(dir: string, name: string): Promise<string> {
    if (!name || !(await ReactNativeBlobUtil.fs.exists(`${dir}/${name}`))) {
        throw new Error('[ReceiptStorage] file is not in durable storage');
    }
    return name;
}

const adopt: ReceiptStorage['adopt'] = async (uriOrPath, fileName) => {
    const dir = getReceiptsUploadFolderPath();
    if (!dir) {
        throw new Error('[ReceiptStorage] no receipts folder on this platform');
    }

    const sourcePath = fileURIToPath(uriOrPath);

    // The in-app camera saves captures straight into the receipts folder (see `captureReceipt`).
    const existingName = toDurableName(uriOrPath);
    if (existingName) {
        return verify(dir, existingName);
    }

    await ensureDirectory(dir);

    // Strip the characters (#, %, space) that make percent-encoding of the on-disk name ambiguous.
    // The user-visible filename travels on the file object `name` field and stays unchanged.
    const safeName = cleanFileName(fileName ?? sourcePath.split('/').pop() ?? '');
    const dotIndex = safeName.lastIndexOf('.');
    const uniqueName = dotIndex > 0 ? `${safeName.slice(0, dotIndex)}_${rand64()}${safeName.slice(dotIndex)}` : `${safeName}_${rand64()}`;

    await moveIntoFolder(sourcePath, `${dir}/${uniqueName}`);

    return verify(dir, uniqueName);
};

const discard: ReceiptStorage['discard'] = async (uriOrPath) => {
    const path = fileURIToPath(uriOrPath);
    if (!(await ReactNativeBlobUtil.fs.exists(path))) {
        return;
    }
    await ReactNativeBlobUtil.fs.unlink(path);
};

async function discardLeftover(path: string): Promise<boolean> {
    try {
        await discard(path);
        return true;
    } catch (error) {
        Log.warn('[ReceiptStorage] could not delete a leftover receipt copy', {path, error: error instanceof Error ? error.message : String(error)});
        return false;
    }
}

/**
 * Picks a temporary name for an adoption's copy. It does not build on the receipt's name, because a long picked file
 * name plus a suffix can pass the 255-byte filename limit even when the receipt's own name fits.
 */
async function preparePartialCopyPath(folder: string): Promise<string> {
    // The startup sweep deletes the partial copies folder, so a copy is only written there once the sweep is done.
    await whenLeftoversSwept(folder);
    const partialCopiesDir = `${folder}/${PARTIAL_COPIES_FOLDER}`;
    await ensureDirectory(partialCopiesDir);
    return `${partialCopiesDir}/${rand64()}`;
}

type MoveIntoFolderOptions = {
    /** The destination is a swap's staged file, which is never read as a receipt and which the startup sweep removes after a crash. */
    isStagedSwapFile?: boolean;
};

/**
 * Moves a file into the receipts folder. On Android the receipts folder sits on external storage while picked,
 * cropped and rotated files sit in the app cache, so the move can cross filesystems, and react-native-blob-util's
 * `mv` only renames. When the rename fails, the bytes are copied, and the source is removed only once its copy is in place.
 */
async function moveIntoFolder(sourcePath: string, destinationPath: string, {isStagedSwapFile = false}: MoveIntoFolderOptions = {}) {
    try {
        await ReactNativeBlobUtil.fs.mv(sourcePath, destinationPath);
        return;
    } catch (renameError) {
        // A failed rename leaves the source in place, so a missing source means there is nothing to copy.
        if (!(await ReactNativeBlobUtil.fs.exists(sourcePath))) {
            throw renameError;
        }
    }

    // A receipt name must never hold a partial file, so an adoption copies into the partial copies folder and renames
    // the copy into place. A staged swap file takes the copy directly: the swap only renames it onto the receipt once
    // the copy is complete. Either way the startup sweep removes a copy cut short when the app is killed.
    const copyPath = isStagedSwapFile ? destinationPath : await preparePartialCopyPath(destinationPath.slice(0, destinationPath.lastIndexOf('/')));
    try {
        await ReactNativeBlobUtil.fs.cp(sourcePath, copyPath);
        if (!isStagedSwapFile) {
            await ReactNativeBlobUtil.fs.mv(copyPath, destinationPath);
        }
    } catch (copyError) {
        await discardLeftover(copyPath);
        throw copyError;
    }

    // The receipt is already in place, so a source that can't be removed only leaves a duplicate in the app cache.
    await discardLeftover(sourcePath);
}

function putBackStrandedBackup(target: string): Promise<boolean> {
    // Readers, the startup sweep and a starting swap can all find the same stranded backup at once. On iOS `mv`
    // deletes an occupied destination before it finds the source missing, so a second move racing the first would
    // delete the receipt the first one put back. Callers for the same receipt share one attempt instead.
    const runningRestore = restoresInFlight.get(target);
    if (runningRestore) {
        return runningRestore;
    }

    const restore = (async () => {
        const backupPath = `${target}${BACKUP_SUFFIX}`;
        if (!(await ReactNativeBlobUtil.fs.exists(backupPath))) {
            return ReactNativeBlobUtil.fs.exists(target);
        }

        try {
            await ReactNativeBlobUtil.fs.mv(backupPath, target);
        } catch (error) {
            Log.warn('[ReceiptStorage] could not put back a receipt left by an interrupted swap', {error: error instanceof Error ? error.message : String(error)});
            return ReactNativeBlobUtil.fs.exists(target);
        }

        Log.info('[ReceiptStorage] put back a receipt left by an interrupted swap');
        return true;
    })().finally(() => {
        restoresInFlight.delete(target);
    });
    restoresInFlight.set(target, restore);
    return restore;
}

async function restoreInterruptedSwap(target: string, {shouldWaitForRunningSwap = true} = {}): Promise<boolean> {
    if (await ReactNativeBlobUtil.fs.exists(target)) {
        return true;
    }

    if (shouldWaitForRunningSwap && swapsInFlight.has(target)) {
        await swapsInFlight.get(target)?.catch(() => {});
        return ReactNativeBlobUtil.fs.exists(target);
    }

    return putBackStrandedBackup(target);
}

async function swapFiles(dir: string, durableName: string, target: string, uriOrPath: string, shouldAbort?: () => boolean): Promise<string> {
    // `mv` deletes an occupied destination before it renames, so moving the new bytes straight onto the
    // receipt would leave no receipt if that rename then failed. Stage the new bytes beside the receipt, then
    // swap them in with two renames inside the directory. The original keeps a second name until the swap succeeds.
    const stagedPath = `${target}${STAGED_SUFFIX}`;
    const backupPath = `${target}${BACKUP_SUFFIX}`;
    // An attempt that died mid-swap can leave these behind.
    await discard(stagedPath);
    await discard(backupPath);
    // The new photo comes from the app cache, so on Android this move crosses filesystems like an adoption does.
    await moveIntoFolder(fileURIToPath(uriOrPath), stagedPath, {isStagedSwapFile: true});

    if (shouldAbort?.()) {
        await discardLeftover(stagedPath);
        throw new Error('[ReceiptStorage] an upload claimed the receipt, so it was left as it stands');
    }

    let releaseCommitted: () => void = () => {};
    committedSwaps.set(
        target,
        new Promise<void>((resolve) => {
            releaseCommitted = resolve;
        }),
    );

    try {
        await ReactNativeBlobUtil.fs.mv(target, backupPath);
        await ReactNativeBlobUtil.fs.mv(stagedPath, target);
    } catch (error) {
        await discardLeftover(stagedPath);

        if (await ReactNativeBlobUtil.fs.exists(target)) {
            throw error;
        }

        try {
            await ReactNativeBlobUtil.fs.mv(backupPath, target);
        } catch (restoreError) {
            const reason = restoreError instanceof Error ? restoreError.message : String(restoreError);
            throw new Error(`[ReceiptStorage] could not restore the receipt, it is left at ${backupPath}: ${reason}`);
        }

        throw error;
    } finally {
        committedSwaps.delete(target);
        releaseCommitted();
    }

    await discardLeftover(backupPath);

    return verify(dir, durableName);
}

async function markSwapStarted(dir: string, durableName: string) {
    const pendingSwapsDir = `${dir}/${PENDING_SWAPS_FOLDER}`;
    await ensureDirectory(pendingSwapsDir);
    await ReactNativeBlobUtil.fs.writeFile(`${pendingSwapsDir}/${durableName}`, '', 'utf8');
}

async function markSwapFinished(dir: string, durableName: string, target: string) {
    try {
        const [isInPlace, hasStaged, hasBackup] = await Promise.all([
            ReactNativeBlobUtil.fs.exists(target),
            ReactNativeBlobUtil.fs.exists(`${target}${STAGED_SUFFIX}`),
            ReactNativeBlobUtil.fs.exists(`${target}${BACKUP_SUFFIX}`),
        ]);
        if (!isInPlace || hasStaged || hasBackup) {
            return;
        }
        await discard(`${dir}/${PENDING_SWAPS_FOLDER}/${durableName}`);
    } catch (error) {
        Log.warn('[ReceiptStorage] could not clear a finished swap from the pending swaps', {error: error instanceof Error ? error.message : String(error)});
    }
}

async function swapIntoPlace(dir: string, durableName: string, target: string, uriOrPath: string, shouldAbort?: () => boolean): Promise<string> {
    await markSwapStarted(dir, durableName);
    try {
        return await swapFiles(dir, durableName, target, uriOrPath, shouldAbort);
    } finally {
        await markSwapFinished(dir, durableName, target);
    }
}

async function sweepInterruptedSwaps(dir: string) {
    const pendingSwapsDir = `${dir}/${PENDING_SWAPS_FOLDER}`;
    if (!(await ReactNativeBlobUtil.fs.exists(pendingSwapsDir))) {
        return;
    }

    const names = await ReactNativeBlobUtil.fs.ls(pendingSwapsDir);

    await Promise.all(
        names.map(async (name) => {
            const target = `${dir}/${name}`;
            const isRestored = await restoreInterruptedSwap(target, {shouldWaitForRunningSwap: false});
            const isStagedGone = await discardLeftover(`${target}${STAGED_SUFFIX}`);

            if (!isRestored) {
                if (isStagedGone && !(await ReactNativeBlobUtil.fs.exists(`${target}${BACKUP_SUFFIX}`))) {
                    await discardLeftover(`${pendingSwapsDir}/${name}`);
                }
                return;
            }
            const isBackupGone = await discardLeftover(`${target}${BACKUP_SUFFIX}`);

            if (isStagedGone && isBackupGone) {
                await discardLeftover(`${pendingSwapsDir}/${name}`);
            }
        }),
    );
}

async function sweepInterruptedWork(dir: string) {
    // Adoptions wait for this sweep before they copy into the partial copies folder, so whatever it holds now was left
    // by an adoption that never finished. It is removed first, on its own, so the sweep can't finish, even by failing,
    // while that removal is still running and could delete a copy an adoption has just started.
    await discardLeftover(`${dir}/${PARTIAL_COPIES_FOLDER}`);
    await sweepInterruptedSwaps(dir);
}

let leftoversSwept: Promise<void> | undefined;

function whenLeftoversSwept(dir: string): Promise<void> {
    leftoversSwept ??= sweepInterruptedWork(dir).catch((error: unknown) => {
        Log.warn('[ReceiptStorage] could not sweep leftover receipt copies', {error: error instanceof Error ? error.message : String(error)});
    });
    return leftoversSwept;
}

const overwrite: ReceiptStorage['overwrite'] = async (durableName, uriOrPath, shouldAbort) => {
    const dir = getReceiptsUploadFolderPath();
    if (!dir) {
        throw new Error('[ReceiptStorage] no receipts folder on this platform');
    }

    const target = `${dir}/${durableName}`;

    if (swapsInFlight.has(target)) {
        throw new Error('[ReceiptStorage] a swap is already running for this receipt');
    }

    const swap = (async () => {
        await whenLeftoversSwept(dir);
        await restoreInterruptedSwap(target, {shouldWaitForRunningSwap: false});
        await verify(dir, durableName);
        return swapIntoPlace(dir, durableName, target, uriOrPath, shouldAbort);
    })();
    swapsInFlight.set(target, swap);

    try {
        return await swap;
    } finally {
        swapsInFlight.delete(target);
    }
};

const toLocalUri: ReceiptStorage['toLocalUri'] = (durableName) => `file://${getReceiptsUploadFolderPath()}/${durableName}`;

const retain: ReceiptStorage['retain'] = () => {};

const holdWhileShown: ReceiptStorage['holdWhileShown'] = () => undefined;

const markUploaded: ReceiptStorage['markUploaded'] = () => {};

const resolve: ReceiptStorage['resolve'] = (source) => {
    if (typeof source !== 'string') {
        return undefined;
    }
    if (!isLocalFile(source)) {
        return source;
    }
    const durableName = toDurableName(source);
    return durableName ? toLocalUri(durableName) : source;
};

const settle: ReceiptStorage['settle'] = async (durableName) => {
    if (!durableName) {
        return;
    }

    claimForRead(durableName);

    const dir = getReceiptsUploadFolderPath();
    if (!dir) {
        return;
    }

    await waitForCommittedSwap(`${dir}/${durableName}`);
};

const locate: ReceiptStorage['locate'] = async (source) => {
    const uri = resolve(source);
    if (!uri) {
        return undefined;
    }

    if (isLocalFile(uri)) {
        const dir = getReceiptsUploadFolderPath();
        const target = fileURIToPath(uri);

        if (dir) {
            whenLeftoversSwept(dir).catch(() => {});
        }

        await settle(target.split('/').pop() ?? '');
    }

    if ((await checkFileExistsWithReason(uri)).exists) {
        return uri;
    }

    if (!isLocalFile(uri) || !(await restoreInterruptedSwap(fileURIToPath(uri)))) {
        return undefined;
    }

    return uri;
};

const recheckAfterSwap: ReceiptStorage['recheckAfterSwap'] = async (source) => {
    const uri = resolve(source);
    if (!uri || !isLocalFile(uri)) {
        return false;
    }

    const target = fileURIToPath(uri);
    try {
        await swapsInFlight.get(target)?.catch(() => {});
        return await restoreInterruptedSwap(target);
    } catch (error) {
        Log.warn('[ReceiptStorage] could not recheck a receipt after a failed read', {error: error instanceof Error ? error.message : String(error)});
        return false;
    }
};

const sweepLeftovers: ReceiptStorage['sweepLeftovers'] = async () => {
    try {
        const dir = getReceiptsUploadFolderPath();
        if (!dir) {
            return;
        }

        await new Promise<void>((onIdle) => {
            requestIdleCallback(() => onIdle(), {timeout: SWEEP_IDLE_TIMEOUT_MS});
        });
        await whenLeftoversSwept(dir);
    } catch (error) {
        Log.warn('[ReceiptStorage] could not sweep leftover receipt copies at startup', {error: error instanceof Error ? error.message : String(error)});
    }
};

const receiptStorage: ReceiptStorage = {adopt, overwrite, discard, locate, settle, recheckAfterSwap, toLocalUri, retain, resolve, holdWhileShown, markUploaded, sweepLeftovers};

export default receiptStorage;
