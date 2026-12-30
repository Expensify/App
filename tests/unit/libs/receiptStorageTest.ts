import fileURIToPath from '@libs/fileURIToPath';
import type ReceiptStorageType from '@libs/ReceiptStorage/types';

const mockExists = jest.fn<Promise<boolean>, [string]>();
const mockMv = jest.fn<Promise<void>, [string, string]>();
const mockMkdir = jest.fn<Promise<void>, [string]>();
const mockIsDir = jest.fn<Promise<boolean>, [string]>();
const mockCp = jest.fn<Promise<void>, [string, string]>();
const mockUnlink = jest.fn<Promise<void>, [string]>();
const mockLs = jest.fn<Promise<string[]>, [string]>();
const mockWriteFile = jest.fn<Promise<number>, [string, string, string]>();

jest.mock('react-native-blob-util', () => ({
    fs: {
        exists: (path: string) => mockExists(path),
        mv: (from: string, to: string) => mockMv(from, to),
        cp: (from: string, to: string) => mockCp(from, to),
        mkdir: (path: string) => mockMkdir(path),
        isDir: (path: string) => mockIsDir(path),
        unlink: (path: string) => mockUnlink(path),
        ls: (path: string) => mockLs(path),
        writeFile: (path: string, contents: string, encoding: string) => mockWriteFile(path, contents, encoding),
    },
}));

jest.mock('@libs/NumberUtils', () => ({rand64: () => '1234'}));

const mockCheckFileExists = jest.fn<Promise<boolean>, [string | undefined]>();

jest.mock('@libs/fileDownload/checkFileExists', () => ({
    __esModule: true,
    default: (path: string | undefined) => mockCheckFileExists(path),
    checkFileExistsWithReason: (path: string | undefined) => mockCheckFileExists(path).then((exists) => ({exists})),
}));

const FOLDER = '/var/mobile/Containers/Data/Application/AAAA-1111/Documents/Receipts-Upload';
jest.mock('@libs/getReceiptsUploadFolderPath', () => ({
    __esModule: true,
    default: () => FOLDER,
}));

// Import the native implementation by path. Jest resolves the bare specifier to the web implementation.
const {default: ReceiptStorage}: {default: ReceiptStorageType} = jest.requireActual('@libs/ReceiptStorage/index.native.ts');
const {
    start: startUpgrade,
    finish: finishUpgrade,
    isClaimedForRead,
}: {start: (name: string) => void; finish: (name: string) => void; isClaimedForRead: (name: string) => boolean} = jest.requireActual('@libs/ReceiptStorage/receiptUpgrades.ts');
const {default: WebReceiptStorage}: {default: ReceiptStorageType} = jest.requireActual('@libs/ReceiptStorage/index.ts');

describe('ReceiptStorage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockExists.mockResolvedValue(true);
        mockMv.mockResolvedValue(undefined);
        mockMkdir.mockResolvedValue(undefined);
        mockIsDir.mockResolvedValue(true);
        mockCp.mockResolvedValue(undefined);
        mockUnlink.mockResolvedValue(undefined);
        mockCheckFileExists.mockResolvedValue(true);
        mockLs.mockResolvedValue([]);
        mockWriteFile.mockResolvedValue(0);
    });

    describe('adopt', () => {
        it('stores a bare filename, never a path', async () => {
            const name = await ReceiptStorage.adopt('file:///var/mobile/Library/Caches/ImageManipulator/cropped.jpg', 'receipt.jpg');

            expect(name).toBe('receipt_1234.jpg');
            expect(name).not.toContain('/');
            expect(mockMv).toHaveBeenCalledWith('/var/mobile/Library/Caches/ImageManipulator/cropped.jpg', `${FOLDER}/receipt_1234.jpg`);
        });

        it('verifies rather than moves a file the camera already wrote into the folder', async () => {
            const name = await ReceiptStorage.adopt(`file://${FOLDER}/CAM-1.jpg`);

            expect(name).toBe('CAM-1.jpg');
            expect(mockMv).not.toHaveBeenCalled();
            expect(mockExists).toHaveBeenCalledWith(`${FOLDER}/CAM-1.jpg`);
        });

        it('appends the unique suffix at the end when the filename has no extension', async () => {
            const name = await ReceiptStorage.adopt('file:///cache/img', 'receipt');

            expect(name).toBe('receipt_1234');
        });

        it('verifies a path that names the folder under a container the device no longer has, rather than moving from it', async () => {
            const name = await ReceiptStorage.adopt('file:///private/var/mobile/Containers/Data/Application/BBBB-2222/Documents/Receipts-Upload/CAM-2.jpg');

            expect(name).toBe('CAM-2.jpg');
            expect(mockMv).not.toHaveBeenCalled();
            expect(mockExists).toHaveBeenCalledWith(`${FOLDER}/CAM-2.jpg`);
        });

        it('rejects when the move fails, instead of handing back the ephemeral path', async () => {
            mockMv.mockRejectedValue(new Error('no space left on device'));

            await expect(ReceiptStorage.adopt('file:///cache/img.jpg', 'receipt.jpg')).rejects.toThrow();
        });

        it('rejects when the file is not on disk after the move', async () => {
            mockExists.mockResolvedValue(false);

            await expect(ReceiptStorage.adopt('file:///cache/img.jpg', 'receipt.jpg')).rejects.toThrow('not in durable storage');
        });

        describe('when the move crosses filesystems', () => {
            // On Android a picked file sits in the internal app cache and the receipts folder on external storage,
            // so the rename fails and the file has to be copied across.
            const SOURCE = '/data/user/0/com.expensify.chat/cache/cropped.jpg';
            const DESTINATION = `${FOLDER}/receipt_1234.jpg`;
            const PARTIAL_COPY = `${FOLDER}/.receipt-partial-copies/1234`;

            beforeEach(() => {
                mockMv.mockImplementation((from: string) => (from === SOURCE ? Promise.reject(new Error('mv failed for unknown reasons')) : Promise.resolve()));
            });

            it('copies the file into the partial copies folder, renames the copy into place, then removes the source', async () => {
                // Given a picked file that can't be renamed into the receipts folder
                // When it is adopted
                const name = await ReceiptStorage.adopt(`file://${SOURCE}`, 'receipt.jpg');

                // Then a partial copy is renamed into place before the source goes, so the receipt is never half written
                expect(name).toBe('receipt_1234.jpg');
                expect(mockCp).toHaveBeenCalledWith(SOURCE, PARTIAL_COPY);
                expect(mockMv).toHaveBeenLastCalledWith(PARTIAL_COPY, DESTINATION);
                expect(mockUnlink).toHaveBeenCalledWith(SOURCE);
                expect(mockMv.mock.invocationCallOrder.at(-1) ?? 0).toBeLessThan(mockUnlink.mock.invocationCallOrder.at(-1) ?? 0);
            });

            it('keeps the source and removes the partial copy when the copy fails', async () => {
                // Given a copy that runs out of space halfway
                mockCp.mockRejectedValue(new Error('no space left on device'));

                // When the file is adopted
                await expect(ReceiptStorage.adopt(`file://${SOURCE}`, 'receipt.jpg')).rejects.toThrow('no space left on device');

                // Then the partial copy is cleaned up and the picked file is left where it was, so the user can retry
                expect(mockUnlink).toHaveBeenCalledWith(PARTIAL_COPY);
                expect(mockUnlink).not.toHaveBeenCalledWith(SOURCE);
            });

            it('keeps the source and removes the copy when renaming the copy into place fails', async () => {
                // Given a receipts folder that refuses the final rename
                mockMv.mockRejectedValue(new Error('rename refused'));

                // When the file is adopted
                await expect(ReceiptStorage.adopt(`file://${SOURCE}`, 'receipt.jpg')).rejects.toThrow('rename refused');

                // Then the copy is removed and the picked file is left intact
                expect(mockUnlink).toHaveBeenCalledWith(PARTIAL_COPY);
                expect(mockUnlink).not.toHaveBeenCalledWith(SOURCE);
            });

            it('copies into a short temporary name, so a long picked file name still fits the filename limit', async () => {
                // Given a picked file whose name is long enough that the receipt's name plus a suffix would pass 255 bytes
                const longName = `${'a'.repeat(235)}.jpg`;

                // When it is adopted across filesystems
                const name = await ReceiptStorage.adopt(`file://${SOURCE}`, longName);

                // Then the copy goes to a temporary name that does not build on the receipt's, and is renamed onto the receipt's name
                const copyName = mockCp.mock.calls.at(0)?.at(1)?.split('/').pop() ?? '';
                expect(copyName.length).toBeLessThanOrEqual(255);
                expect(mockCp).toHaveBeenCalledWith(SOURCE, PARTIAL_COPY);
                expect(mockMv).toHaveBeenLastCalledWith(PARTIAL_COPY, `${FOLDER}/${name}`);
            });

            it('does not copy when the source is gone, and reports the rename error', async () => {
                // Given a picked file that was deleted before it could be moved
                mockExists.mockImplementation((path: string) => Promise.resolve(path !== SOURCE));

                // When it is adopted
                await expect(ReceiptStorage.adopt(`file://${SOURCE}`, 'receipt.jpg')).rejects.toThrow('mv failed for unknown reasons');

                // Then nothing is copied, since there is nothing to copy
                expect(mockCp).not.toHaveBeenCalled();
            });
        });
    });

    describe('overwrite', () => {
        const RECEIPT = 'CAM-1.jpg';
        const STILL = '/var/mobile/tmp/still.jpg';

        // Only the receipt is on disk, not the staged or backup paths a previous swap would have used.
        const onlyTheReceiptExists = (path: string) => Promise.resolve(path === `${FOLDER}/${RECEIPT}`);

        it('swaps the bytes and hands back the same durable name, so every consumer of the receipt follows along', async () => {
            mockExists.mockImplementation(onlyTheReceiptExists);

            const name = await ReceiptStorage.overwrite(RECEIPT, `file://${STILL}`);

            expect(name).toBe(RECEIPT);
            expect(mockMv.mock.calls).toEqual([
                [STILL, `${FOLDER}/${RECEIPT}.receipt-swap-staged`],
                [`${FOLDER}/${RECEIPT}`, `${FOLDER}/${RECEIPT}.receipt-swap-backup`],
                [`${FOLDER}/${RECEIPT}.receipt-swap-staged`, `${FOLDER}/${RECEIPT}`],
            ]);
        });

        it('copies a photo from another filesystem straight into the staged slot, a name the startup sweep cleans up', async () => {
            // Given a full-resolution photo in the app cache, which on Android can't be renamed into the receipts folder
            mockExists.mockImplementation((path: string) => Promise.resolve(path === `${FOLDER}/${RECEIPT}` || path === STILL));
            mockMv.mockImplementation((from: string) => (from === STILL ? Promise.reject(new Error('mv failed for unknown reasons')) : Promise.resolve()));

            // When the receipt is overwritten with it
            const name = await ReceiptStorage.overwrite(RECEIPT, `file://${STILL}`);

            // Then the photo is copied into the staged slot itself, not to a name beside it that the sweep would never find if the
            // app were killed mid-copy, and the swap goes ahead with renames only
            expect(name).toBe(RECEIPT);
            expect(mockCp.mock.calls).toEqual([[STILL, `${FOLDER}/${RECEIPT}.receipt-swap-staged`]]);
            expect(mockMv.mock.calls).toEqual([
                [STILL, `${FOLDER}/${RECEIPT}.receipt-swap-staged`],
                [`${FOLDER}/${RECEIPT}`, `${FOLDER}/${RECEIPT}.receipt-swap-backup`],
                [`${FOLDER}/${RECEIPT}.receipt-swap-staged`, `${FOLDER}/${RECEIPT}`],
            ]);
            expect(mockUnlink).toHaveBeenCalledWith(STILL);
        });

        it('removes a staged copy cut short and keeps the receipt when the copy from another filesystem fails', async () => {
            // Given a photo that can't be renamed across, and a copy that runs out of space after writing part of the staged file
            const existing = new Set([`${FOLDER}/${RECEIPT}`, STILL]);
            mockExists.mockImplementation((path: string) => Promise.resolve(existing.has(path)));
            mockMv.mockImplementation((from: string) => (from === STILL ? Promise.reject(new Error('mv failed for unknown reasons')) : Promise.resolve()));
            mockCp.mockImplementation((from: string, to: string) => {
                existing.add(to);
                return Promise.reject(new Error('no space left on device'));
            });
            mockUnlink.mockImplementation((path: string) => {
                existing.delete(path);
                return Promise.resolve();
            });

            // When the receipt is overwritten with it
            await expect(ReceiptStorage.overwrite(RECEIPT, `file://${STILL}`)).rejects.toThrow('no space left on device');

            // Then the partial staged file is deleted, it is never renamed onto the receipt, and the receipt and the photo are both left as they were
            expect(existing.has(`${FOLDER}/${RECEIPT}.receipt-swap-staged`)).toBe(false);
            expect(mockMv).not.toHaveBeenCalledWith(`${FOLDER}/${RECEIPT}.receipt-swap-staged`, `${FOLDER}/${RECEIPT}`);
            expect(existing.has(`${FOLDER}/${RECEIPT}`)).toBe(true);
            expect(existing.has(STILL)).toBe(true);
        });

        it('drops the file it moved aside once the swap went through, so a capture leaves one receipt behind', async () => {
            mockExists.mockImplementation((path: string) => Promise.resolve(path === `${FOLDER}/${RECEIPT}` || path === `${FOLDER}/${RECEIPT}.receipt-swap-backup`));

            await ReceiptStorage.overwrite(RECEIPT, STILL);

            expect(mockUnlink).toHaveBeenCalledWith(`${FOLDER}/${RECEIPT}.receipt-swap-backup`);
        });

        it('puts the original receipt back when the swap fails, rather than leaving the receipt missing', async () => {
            const existing = new Set([`${FOLDER}/${RECEIPT}`]);
            mockExists.mockImplementation((path: string) => Promise.resolve(existing.has(path)));
            mockMv.mockImplementation((from: string, to: string) => {
                if (from === `${FOLDER}/${RECEIPT}.receipt-swap-staged` && to === `${FOLDER}/${RECEIPT}`) {
                    return Promise.reject(new Error('no space left on device'));
                }
                existing.delete(from);
                existing.add(to);
                return Promise.resolve();
            });

            await expect(ReceiptStorage.overwrite(RECEIPT, STILL)).rejects.toThrow('no space left on device');

            expect(mockMv).toHaveBeenCalledWith(`${FOLDER}/${RECEIPT}.receipt-swap-backup`, `${FOLDER}/${RECEIPT}`);
            expect(mockUnlink).toHaveBeenCalledWith(`${FOLDER}/${RECEIPT}.receipt-swap-staged`);
        });

        it('reports where the receipt was left when the swap fails and the restore fails too', async () => {
            const existing = new Set([`${FOLDER}/${RECEIPT}`]);
            mockExists.mockImplementation((path: string) => Promise.resolve(existing.has(path)));
            mockMv.mockImplementation((from: string, to: string) => {
                if (to === `${FOLDER}/${RECEIPT}`) {
                    return Promise.reject(new Error('no space left on device'));
                }
                existing.delete(from);
                existing.add(to);
                return Promise.resolve();
            });

            await expect(ReceiptStorage.overwrite(RECEIPT, STILL)).rejects.toThrow(`it is left at ${FOLDER}/${RECEIPT}.receipt-swap-backup`);

            // Freeing the staged copy gives a full disk room for the restore, so it happens even when the
            // restore then fails.
            expect(mockUnlink).toHaveBeenCalledWith(`${FOLDER}/${RECEIPT}.receipt-swap-staged`);
        });

        it('still reports success when only the housekeeping delete fails, because the receipt is already swapped', async () => {
            mockExists.mockImplementation(onlyTheReceiptExists);
            mockUnlink.mockRejectedValue(new Error('permission denied'));

            await expect(ReceiptStorage.overwrite(RECEIPT, STILL)).resolves.toBe(RECEIPT);
        });

        it('restores a receipt stranded under the backup name by a swap the app died in the middle of', async () => {
            const existing = new Set([`${FOLDER}/${RECEIPT}.receipt-swap-backup`]);
            mockExists.mockImplementation((path: string) => Promise.resolve(existing.has(path)));
            mockMv.mockImplementation((from: string, to: string) => {
                existing.delete(from);
                existing.add(to);
                return Promise.resolve();
            });

            await expect(ReceiptStorage.overwrite(RECEIPT, STILL)).resolves.toBe(RECEIPT);

            // The stranded copy is the only one left, so it goes back before any cleanup can delete it.
            expect(mockMv).toHaveBeenNthCalledWith(1, `${FOLDER}/${RECEIPT}.receipt-swap-backup`, `${FOLDER}/${RECEIPT}`);
            expect(mockMv.mock.invocationCallOrder.at(0) ?? 0).toBeLessThan(mockUnlink.mock.invocationCallOrder.at(0) ?? Number.MAX_SAFE_INTEGER);
        });

        it('rejects without touching anything when the receipt is not in durable storage', async () => {
            mockExists.mockResolvedValue(false);

            await expect(ReceiptStorage.overwrite(RECEIPT, STILL)).rejects.toThrow('not in durable storage');
            expect(mockMv).not.toHaveBeenCalled();
        });

        it('backs out at the last moment when an upload claimed the receipt while the swap was getting ready', async () => {
            const existing = new Set([`${FOLDER}/${RECEIPT}`, STILL]);
            mockExists.mockImplementation((path: string) => Promise.resolve(existing.has(path)));

            // False when `overwrite` is called, true by the time the renames are about to start: the checks
            // in between all read the filesystem, so this is the window the in-swap guard covers.
            let hasReaderGivenUp = false;
            mockMv.mockImplementation((from: string, to: string) => {
                existing.delete(from);
                existing.add(to);
                if (from === STILL) {
                    hasReaderGivenUp = true;
                }
                return Promise.resolve();
            });
            mockUnlink.mockImplementation((path: string) => {
                existing.delete(path);
                return Promise.resolve();
            });

            await expect(ReceiptStorage.overwrite(RECEIPT, STILL, () => hasReaderGivenUp)).rejects.toThrow('an upload claimed the receipt');

            // Staging only put a file beside the receipt, so backing out means dropping that copy and
            // leaving the receipt's own name untouched.
            expect(mockUnlink).toHaveBeenCalledWith(`${FOLDER}/${RECEIPT}.receipt-swap-staged`);
            expect(mockMv).not.toHaveBeenCalledWith(`${FOLDER}/${RECEIPT}`, `${FOLDER}/${RECEIPT}.receipt-swap-backup`);
            // The receipt itself is exactly where it was.
            expect(existing.has(`${FOLDER}/${RECEIPT}`)).toBe(true);
        });

        it('swaps as normal when no upload has claimed the receipt', async () => {
            mockExists.mockImplementation(onlyTheReceiptExists);

            await expect(ReceiptStorage.overwrite(RECEIPT, STILL, () => false)).resolves.toBe(RECEIPT);
            expect(mockMv).toHaveBeenCalledWith(`${FOLDER}/${RECEIPT}.receipt-swap-staged`, `${FOLDER}/${RECEIPT}`);
        });

        it('refuses a second swap over a receipt already being swapped, rather than clearing its staged copy', async () => {
            const existing = new Set([`${FOLDER}/${RECEIPT}`]);
            let finishFirstSwap: () => void = () => {};
            const firstSwapStarted = new Promise<void>((resolve) => {
                mockMv.mockImplementation((from: string, to: string) => {
                    existing.delete(from);
                    existing.add(to);
                    if (to === `${FOLDER}/${RECEIPT}.receipt-swap-staged`) {
                        resolve();
                        return new Promise<void>((settle) => {
                            finishFirstSwap = settle;
                        });
                    }
                    return Promise.resolve();
                });
            });
            mockExists.mockImplementation((path: string) => Promise.resolve(existing.has(path)));

            const first = ReceiptStorage.overwrite(RECEIPT, STILL);
            await firstSwapStarted;

            await expect(ReceiptStorage.overwrite(RECEIPT, '/var/mobile/tmp/other.jpg')).rejects.toThrow('a swap is already running');

            finishFirstSwap();
            await expect(first).resolves.toBe(RECEIPT);
        });

        it('registers the swap before it reads the filesystem, so a reader cannot slip in front of it', async () => {
            const existing = new Set([`${FOLDER}/${RECEIPT}`]);
            mockExists.mockImplementation((path: string) => Promise.resolve(existing.has(path)));
            mockMv.mockImplementation((from: string, to: string) => {
                existing.delete(from);
                existing.add(to);
                return Promise.resolve();
            });

            // No awaits yet: the checks inside `overwrite` all read the filesystem, and a reader arriving
            // during them would otherwise see nothing in flight and read the file about to be renamed.
            const swap = ReceiptStorage.overwrite(RECEIPT, STILL);
            await expect(ReceiptStorage.overwrite(RECEIPT, STILL)).rejects.toThrow('a swap is already running');

            await swap;
        });
    });

    describe('sweeping leftovers from an interrupted swap', () => {
        const RECEIPT = 'CAM-1.jpg';
        const PENDING_SWAPS = `${FOLDER}/.pending-receipt-swaps`;
        const PARTIAL_COPIES = `${FOLDER}/.receipt-partial-copies`;

        /** The sweep runs once per launch, so a test that wants to watch it needs a module that has not swept yet. */
        function loadFreshStorage(): ReceiptStorageType {
            jest.resetModules();
            const {default: storage}: {default: ReceiptStorageType} = jest.requireActual('@libs/ReceiptStorage/index.native.ts');
            return storage;
        }

        async function runStartupSweep(storage: ReceiptStorageType) {
            const originalRequestIdleCallback = global.requestIdleCallback;
            global.requestIdleCallback = ((callback: IdleRequestCallback) => {
                callback({didTimeout: false, timeRemaining: () => 50});
                return 0;
            }) as typeof requestIdleCallback;
            try {
                await storage.sweepLeftovers();
            } finally {
                global.requestIdleCallback = originalRequestIdleCallback;
            }
        }

        function setUpFakeDisk(paths: string[]): Set<string> {
            const existing = new Set(paths);
            mockExists.mockImplementation((path: string) => Promise.resolve(existing.has(path)));
            mockMv.mockImplementation((from: string, to: string) => {
                existing.delete(from);
                existing.add(to);
                return Promise.resolve();
            });
            mockUnlink.mockImplementation((path: string) => {
                existing.delete(path);
                return Promise.resolve();
            });
            mockWriteFile.mockImplementation((path: string) => {
                existing.add(path);
                return Promise.resolve(0);
            });
            return existing;
        }

        it('removes the copies a killed adoption left in the partial copies folder, without listing the receipts', async () => {
            // Given a launch after the app was killed while an adoption was copying a picked file across filesystems
            const storage = loadFreshStorage();
            setUpFakeDisk([FOLDER, PARTIAL_COPIES, `${PARTIAL_COPIES}/5678`]);

            // When the startup sweep runs
            await runStartupSweep(storage);

            // Then the folder of partial copies is removed, so the half-written copy doesn't stay in durable storage,
            // and the receipts folder itself is never listed
            expect(mockUnlink).toHaveBeenCalledWith(PARTIAL_COPIES);
            expect(mockLs).not.toHaveBeenCalledWith(FOLDER);
        });

        it('lets the sweep finish before an adoption copies into the partial copies folder, then creates the folder again', async () => {
            // Given a launch with a copy a killed adoption left behind, and a picked file that can't be renamed into the receipts folder,
            // on a disk where removing a folder removes what is in it and a copy fails when its folder is missing
            const storage = loadFreshStorage();
            const source = '/data/user/0/com.expensify.chat/cache/cropped.jpg';
            const folders = new Set([FOLDER, PARTIAL_COPIES]);
            const existing = setUpFakeDisk([FOLDER, PARTIAL_COPIES, `${PARTIAL_COPIES}/5678`, source]);
            const parentOf = (path: string) => path.slice(0, path.lastIndexOf('/'));
            mockIsDir.mockImplementation((path: string) => Promise.resolve(folders.has(path)));
            mockMkdir.mockImplementation((path: string) => {
                folders.add(path);
                existing.add(path);
                return Promise.resolve();
            });
            mockUnlink.mockImplementation((path: string) => {
                for (const entry of existing) {
                    if (entry === path || entry.startsWith(`${path}/`)) {
                        existing.delete(entry);
                    }
                }
                folders.delete(path);
                return Promise.resolve();
            });
            mockMv.mockImplementation((from: string, to: string) => {
                if (from === source) {
                    return Promise.reject(new Error('mv failed for unknown reasons'));
                }
                existing.delete(from);
                existing.add(to);
                return Promise.resolve();
            });
            mockCp.mockImplementation((from: string, to: string) => {
                if (!folders.has(parentOf(to))) {
                    return Promise.reject(new Error(`Destination directory of '${to}' does not exist`));
                }
                existing.add(to);
                return Promise.resolve();
            });

            // When the file is adopted before the startup sweep has run
            await expect(storage.adopt(`file://${source}`, 'receipt.jpg')).resolves.toBe('receipt_1234.jpg');

            // Then the leftovers go first, the folder is created again, and only then is the new copy written and renamed into place
            const sweepIndex = mockUnlink.mock.calls.findIndex(([path]) => path === PARTIAL_COPIES);
            expect(sweepIndex).toBeGreaterThanOrEqual(0);
            expect(mockMkdir).toHaveBeenCalledWith(PARTIAL_COPIES);
            expect(mockCp).toHaveBeenCalledWith(source, `${PARTIAL_COPIES}/1234`);
            const sweptAt = mockUnlink.mock.invocationCallOrder.at(sweepIndex) ?? Number.MAX_SAFE_INTEGER;
            const createdAt = mockMkdir.mock.invocationCallOrder.at(0) ?? Number.MAX_SAFE_INTEGER;
            expect(sweptAt).toBeLessThan(createdAt);
            expect(createdAt).toBeLessThan(mockCp.mock.invocationCallOrder.at(0) ?? 0);
            expect(existing.has(`${PARTIAL_COPIES}/5678`)).toBe(false);
            expect(existing.has(`${FOLDER}/receipt_1234.jpg`)).toBe(true);
        });

        it('keeps an adoption waiting until the partial copies are removed, even when the rest of the sweep fails first', async () => {
            // Given a launch where listing the pending swaps fails at once, while removing a killed adoption's partial copies is still running
            const storage = loadFreshStorage();
            const source = '/data/user/0/com.expensify.chat/cache/cropped.jpg';
            const existing = setUpFakeDisk([FOLDER, PENDING_SWAPS, PARTIAL_COPIES, `${PARTIAL_COPIES}/5678`, source]);
            mockLs.mockRejectedValue(new Error('Cannot read directory'));
            let finishRemoval: () => void = () => {};
            mockUnlink.mockImplementation((path: string) => {
                if (path !== PARTIAL_COPIES) {
                    existing.delete(path);
                    return Promise.resolve();
                }
                return new Promise<void>((resolve) => {
                    finishRemoval = () => {
                        for (const entry of existing) {
                            if (entry === path || entry.startsWith(`${path}/`)) {
                                existing.delete(entry);
                            }
                        }
                        resolve();
                    };
                });
            });
            mockMv.mockImplementation((from: string, to: string) => {
                if (from === source || !existing.has(from)) {
                    return Promise.reject(new Error('mv failed for unknown reasons'));
                }
                existing.delete(from);
                existing.add(to);
                return Promise.resolve();
            });
            mockCp.mockImplementation((from: string, to: string) => {
                existing.add(to);
                return Promise.resolve();
            });

            // When a file is adopted across filesystems before the removal finishes
            const adoption = storage.adopt(`file://${source}`, 'receipt.jpg');
            await new Promise<void>((resolve) => {
                setImmediate(resolve);
            });

            // Then nothing is copied while the removal could still delete it, and the adoption goes through once the removal is done
            expect(mockCp).not.toHaveBeenCalled();
            finishRemoval();
            await expect(adoption).resolves.toBe('receipt_1234.jpg');
            expect(existing.has(`${FOLDER}/receipt_1234.jpg`)).toBe(true);
        });

        it('never waits on the swap that asked for it, since `overwrite` registers itself before awaiting the sweep', async () => {
            // Given a receipt a swap the app died in left only under its backup name
            const storage = loadFreshStorage();
            setUpFakeDisk([FOLDER, PENDING_SWAPS, `${PENDING_SWAPS}/${RECEIPT}`, `${FOLDER}/${RECEIPT}.receipt-swap-backup`]);
            mockLs.mockResolvedValue([RECEIPT]);

            // When a new swap over that same receipt is the one that starts the sweep
            const swap = storage.overwrite(RECEIPT, '/var/mobile/tmp/still.jpg');
            let stall: ReturnType<typeof setTimeout> | undefined;
            const stalled = new Promise<string>((resolve) => {
                stall = setTimeout(() => resolve('deadlocked'), 1000);
            });

            // Then it settles: if the sweep ever waited for a running swap, it would wait on the caller
            // waiting on it and neither would finish, so this asserts completion, not a result
            await expect(Promise.race([swap.then(() => 'settled'), stalled])).resolves.toBe('settled');
            await expect(swap).resolves.toBe(RECEIPT);
            expect(mockLs).toHaveBeenCalledWith(PENDING_SWAPS);
            if (stall) {
                clearTimeout(stall);
            }
        });

        it('puts back a stranded backup and deletes the copies nothing owns before the swap renames anything', async () => {
            // Given two pending swaps: one receipt only under its backup name, one in place with a staged copy beside it
            const storage = loadFreshStorage();
            const existing = setUpFakeDisk([
                FOLDER,
                PENDING_SWAPS,
                `${PENDING_SWAPS}/${RECEIPT}`,
                `${PENDING_SWAPS}/other.jpg`,
                `${FOLDER}/${RECEIPT}.receipt-swap-backup`,
                `${FOLDER}/other.jpg`,
                `${FOLDER}/other.jpg.receipt-swap-staged`,
            ]);
            mockLs.mockResolvedValue([RECEIPT, 'other.jpg']);

            // When a swap has to find the stranded receipt, so the sweep must finish before `verify` runs
            await expect(storage.overwrite(RECEIPT, '/var/mobile/tmp/still.jpg')).resolves.toBe(RECEIPT);

            // Then the backup went back first, the ownerless staged copy is gone, and both entries are cleared
            expect(mockMv).toHaveBeenNthCalledWith(1, `${FOLDER}/${RECEIPT}.receipt-swap-backup`, `${FOLDER}/${RECEIPT}`);
            expect(mockUnlink).toHaveBeenCalledWith(`${FOLDER}/other.jpg.receipt-swap-staged`);
            expect(mockUnlink).not.toHaveBeenCalledWith(`${FOLDER}/${RECEIPT}`);
            expect(existing.has(`${PENDING_SWAPS}/other.jpg`)).toBe(false);
            expect(existing.has(`${PENDING_SWAPS}/${RECEIPT}`)).toBe(false);

            mockLs.mockClear();
            await storage.overwrite(RECEIPT, '/var/mobile/tmp/another.jpg');
            expect(mockLs).not.toHaveBeenCalled();
        });

        it('keeps the directory listing off the request path, so a read never waits on housekeeping', async () => {
            // Given a launch whose first receipt work is an upload reading its file
            const storage = loadFreshStorage();
            let hasListed = false;
            mockLs.mockImplementation(() => {
                hasListed = true;
                return Promise.resolve([]);
            });
            mockCheckFileExists.mockResolvedValue(true);

            // When `locate` runs inside the request the sequential queue is processing
            await expect(storage.locate(`file://${FOLDER}/${RECEIPT}`)).resolves.toBe(`file://${FOLDER}/${RECEIPT}`);

            // Then it read straight through, but still started the sweep so a launch that only reads gets tidied
            expect(mockMv).not.toHaveBeenCalled();
            expect(hasListed).toBe(true);
        });

        it('skips the sweep when no swap has ever been pending', async () => {
            // Given a device that has never upgraded a receipt, so the pending swaps folder was never created
            const storage = loadFreshStorage();
            mockExists.mockResolvedValue(false);

            // When the startup sweep runs
            await runStartupSweep(storage);

            // Then it lists nothing, since `ls` on a missing folder rejects and logs on every launch
            expect(mockLs).not.toHaveBeenCalled();
        });

        it('never lists the receipts folder itself, since that grows with every receipt ever taken', async () => {
            // Given a device with pending swaps from earlier launches
            const storage = loadFreshStorage();

            // When the startup sweep runs
            await runStartupSweep(storage);

            // Then only the pending swaps folder is listed, because on Android listing the receipts folder blocks every other native call while it runs
            expect(mockLs).toHaveBeenCalledWith(PENDING_SWAPS);
            expect(mockLs).not.toHaveBeenCalledWith(FOLDER);
        });

        it('keeps a stranded backup and its entry when putting it back fails, since it is the only copy of that receipt', async () => {
            // Given a receipt that exists only under its backup name, and a rename that fails
            const storage = loadFreshStorage();
            const backupPath = `${FOLDER}/${RECEIPT}.receipt-swap-backup`;
            const existing = setUpFakeDisk([FOLDER, PENDING_SWAPS, `${PENDING_SWAPS}/${RECEIPT}`, backupPath]);
            mockLs.mockResolvedValue([RECEIPT]);
            mockMv.mockRejectedValue(new Error('rename failed'));

            // When the startup sweep runs
            await runStartupSweep(storage);

            // Then it tried the restore but left the backup and the entry for the next launch to retry
            expect(mockMv).toHaveBeenCalledWith(backupPath, `${FOLDER}/${RECEIPT}`);
            expect(existing.has(backupPath)).toBe(true);
            expect(existing.has(`${PENDING_SWAPS}/${RECEIPT}`)).toBe(true);
        });

        it('keeps the entry when a leftover copy cannot be deleted, so a later sweep can still find it', async () => {
            // Given a receipt in place with its old backup still beside it, and a delete that fails
            const storage = loadFreshStorage();
            const backupPath = `${FOLDER}/${RECEIPT}.receipt-swap-backup`;
            const existing = setUpFakeDisk([FOLDER, PENDING_SWAPS, `${PENDING_SWAPS}/${RECEIPT}`, `${FOLDER}/${RECEIPT}`, backupPath]);
            mockLs.mockResolvedValue([RECEIPT]);
            mockUnlink.mockImplementation((path: string) => {
                if (path === backupPath) {
                    return Promise.reject(new Error('permission denied'));
                }
                existing.delete(path);
                return Promise.resolve();
            });

            // When the startup sweep runs
            await runStartupSweep(storage);

            // Then the backup is still there and so is the entry that points at it
            expect(existing.has(backupPath)).toBe(true);
            expect(existing.has(`${PENDING_SWAPS}/${RECEIPT}`)).toBe(true);
        });

        it('keeps the entry when a finished swap could not delete the copy it moved aside', async () => {
            // Given a receipt in durable storage, and a delete of the backup that fails
            const storage = loadFreshStorage();
            const backupPath = `${FOLDER}/${RECEIPT}.receipt-swap-backup`;
            const existing = setUpFakeDisk([FOLDER, `${FOLDER}/${RECEIPT}`]);
            mockUnlink.mockImplementation((path: string) => {
                if (path === backupPath) {
                    return Promise.reject(new Error('permission denied'));
                }
                existing.delete(path);
                return Promise.resolve();
            });

            // When the swap runs, which still succeeds because the receipt is already swapped
            await expect(storage.overwrite(RECEIPT, '/var/mobile/tmp/still.jpg')).resolves.toBe(RECEIPT);

            // Then the entry stays, so the next launch's sweep deletes the backup instead of it leaking forever
            expect(existing.has(backupPath)).toBe(true);
            expect(existing.has(`${PENDING_SWAPS}/${RECEIPT}`)).toBe(true);
        });

        it('drops the entry of a receipt that is gone along with its backup, so later launches stop checking it', async () => {
            // Given an entry whose receipt and backup were both deleted outside the app
            const storage = loadFreshStorage();
            const existing = setUpFakeDisk([FOLDER, PENDING_SWAPS, `${PENDING_SWAPS}/${RECEIPT}`]);
            mockLs.mockResolvedValue([RECEIPT]);

            // When the startup sweep runs
            await runStartupSweep(storage);

            // Then there is nothing left to put back, so the entry is removed
            expect(mockMv).not.toHaveBeenCalled();
            expect(existing.has(`${PENDING_SWAPS}/${RECEIPT}`)).toBe(false);
        });

        it('restores a stranded receipt during the deferred startup sweep, without needing an upload', async () => {
            // Given the app died between the two renames of a swap
            const storage = loadFreshStorage();
            const existing = setUpFakeDisk([FOLDER, PENDING_SWAPS, `${PENDING_SWAPS}/${RECEIPT}`, `${FOLDER}/${RECEIPT}.receipt-swap-backup`, `${FOLDER}/${RECEIPT}.receipt-swap-staged`]);
            mockLs.mockResolvedValue([RECEIPT]);

            // When the startup sweep runs
            await runStartupSweep(storage);

            // Then the receipt is back under its own name, and nothing of the swap is left
            expect(mockMv).toHaveBeenCalledWith(`${FOLDER}/${RECEIPT}.receipt-swap-backup`, `${FOLDER}/${RECEIPT}`);
            expect(existing.has(`${FOLDER}/${RECEIPT}`)).toBe(true);
            expect(existing.has(`${FOLDER}/${RECEIPT}.receipt-swap-backup`)).toBe(false);
            expect(existing.has(`${FOLDER}/${RECEIPT}.receipt-swap-staged`)).toBe(false);
            expect(existing.has(`${PENDING_SWAPS}/${RECEIPT}`)).toBe(false);
        });

        it('marks a swap pending before moving any file and clears the entry once the receipt is in place', async () => {
            // Given a receipt in durable storage
            const storage = loadFreshStorage();
            const existing = setUpFakeDisk([FOLDER, `${FOLDER}/${RECEIPT}`]);

            // When it is swapped for the full-resolution still
            await expect(storage.overwrite(RECEIPT, '/var/mobile/tmp/still.jpg')).resolves.toBe(RECEIPT);

            // Then the entry was written before the first move, so dying mid-swap always leaves one, and is gone after
            expect(mockWriteFile).toHaveBeenCalledWith(`${PENDING_SWAPS}/${RECEIPT}`, '', 'utf8');
            expect(mockWriteFile.mock.invocationCallOrder.at(0) ?? Number.MAX_SAFE_INTEGER).toBeLessThan(mockMv.mock.invocationCallOrder.at(0) ?? 0);
            expect(existing.has(`${PENDING_SWAPS}/${RECEIPT}`)).toBe(false);
        });

        it('keeps the entry when a failed swap could not put the receipt back', async () => {
            // Given a swap whose second rename fails and whose restore fails too
            const storage = loadFreshStorage();
            const existing = setUpFakeDisk([FOLDER, `${FOLDER}/${RECEIPT}`]);
            mockMv.mockImplementation((from: string, to: string) => {
                if (to === `${FOLDER}/${RECEIPT}`) {
                    return Promise.reject(new Error('no space left on device'));
                }
                existing.delete(from);
                existing.add(to);
                return Promise.resolve();
            });

            // When the swap runs
            await expect(storage.overwrite(RECEIPT, '/var/mobile/tmp/still.jpg')).rejects.toThrow('it is left at');

            // Then the entry stays, so the next launch's sweep finds the receipt under its backup name
            expect(existing.has(`${PENDING_SWAPS}/${RECEIPT}`)).toBe(true);
        });
    });

    describe('locate', () => {
        const RECEIPT_URI = `file://${FOLDER}/CAM-1.jpg`;
        const RECEIPT_PATH = `${FOLDER}/CAM-1.jpg`;

        /** Drains the microtask queue, so an assertion sees where a promise chain actually stopped. */
        const flushPendingWork = () =>
            new Promise<void>((resolve) => {
                setImmediate(resolve);
            });

        it('hands back a receipt that is where it should be', async () => {
            await expect(ReceiptStorage.locate(RECEIPT_URI)).resolves.toBe(RECEIPT_URI);
            expect(mockMv).not.toHaveBeenCalled();
        });

        it('puts back a receipt stranded under the backup name by an interrupted swap', async () => {
            mockCheckFileExists.mockResolvedValue(false);
            mockExists.mockImplementation((path: string) => Promise.resolve(path === `${RECEIPT_PATH}.receipt-swap-backup`));

            await expect(ReceiptStorage.locate(RECEIPT_URI)).resolves.toBe(RECEIPT_URI);
            expect(mockMv).toHaveBeenCalledWith(`${RECEIPT_PATH}.receipt-swap-backup`, RECEIPT_PATH);
        });

        it('finds a receipt the startup sweep put back between its two checks, instead of sending the upload without it', async () => {
            // Given a receipt missing under its own name, whose backup the sweep moves back while the read is checking
            mockCheckFileExists.mockResolvedValue(false);
            let targetChecks = 0;
            mockExists.mockImplementation((path: string) => {
                if (path === RECEIPT_PATH) {
                    targetChecks += 1;
                    return Promise.resolve(targetChecks > 1);
                }
                return Promise.resolve(false);
            });

            // When the upload locates the receipt
            const located = await ReceiptStorage.locate(RECEIPT_URI);

            // Then it sees the receipt the sweep restored rather than reporting it missing
            expect(located).toBe(RECEIPT_URI);
        });

        it('reads straight through while a swap is still staging, since that half can be called off', async () => {
            const existing = new Set([RECEIPT_PATH]);
            let finishStaging: () => void = () => {};
            const stagingStarted = new Promise<void>((resolve) => {
                mockMv.mockImplementation((from: string, to: string) => {
                    if (to === `${RECEIPT_PATH}.receipt-swap-staged`) {
                        resolve();
                        return new Promise<void>((settle) => {
                            finishStaging = settle;
                        });
                    }
                    existing.delete(from);
                    existing.add(to);
                    return Promise.resolve();
                });
            });
            mockExists.mockImplementation((path: string) => Promise.resolve(existing.has(path)));
            mockCheckFileExists.mockImplementation((path?: string) => Promise.resolve(existing.has(fileURIToPath(path ?? ''))));

            // The upgrade has to be registered for a claim to land on it, as it is in the real flow.
            startUpgrade('CAM-1.jpg');
            const swap = ReceiptStorage.overwrite('CAM-1.jpg', '/var/mobile/tmp/still.jpg', () => isClaimedForRead('CAM-1.jpg'));
            await stagingStarted;

            // Staging is a copy into the receipts folder, which on a cross-filesystem move is the whole
            // image. Waiting it out would put that copy in front of every other queued request.
            await expect(ReceiptStorage.locate(RECEIPT_URI)).resolves.toBe(RECEIPT_URI);
            expect(isClaimedForRead('CAM-1.jpg')).toBe(true);

            finishStaging();
            // The claim reaches the guard below the staging move, so the swap leaves the receipt alone.
            await expect(swap).rejects.toThrow('an upload claimed the receipt');

            finishUpgrade('CAM-1.jpg');
        });

        it('waits for a swap that has started renaming, which is the one gap a claim cannot call off', async () => {
            const existing = new Set([RECEIPT_PATH]);
            let finishRename: () => void = () => {};
            const renameStarted = new Promise<void>((resolve) => {
                mockMv.mockImplementation((from: string, to: string) => {
                    if (to === `${RECEIPT_PATH}.receipt-swap-backup`) {
                        resolve();
                        return new Promise<void>((settle) => {
                            finishRename = settle;
                        });
                    }
                    existing.delete(from);
                    existing.add(to);
                    return Promise.resolve();
                });
            });
            mockExists.mockImplementation((path: string) => Promise.resolve(existing.has(path)));
            mockCheckFileExists.mockImplementation((path?: string) => Promise.resolve(existing.has(fileURIToPath(path ?? ''))));

            const swap = ReceiptStorage.overwrite('CAM-1.jpg', '/var/mobile/tmp/still.jpg');
            await renameStarted;

            let hasLocated = false;
            const located = ReceiptStorage.locate(RECEIPT_URI).then((uri) => {
                hasLocated = true;
                return uri;
            });
            await flushPendingWork();

            // The receipt's own name is moving, so reading it now returns the old bytes, the new ones, or
            // nothing at all. This is the only part of a swap a reader ever sits through.
            expect(hasLocated).toBe(false);

            finishRename();
            await swap;
            await expect(located).resolves.toBe(RECEIPT_URI);
        });

        it('does not wait on an upgrade that has no swap running, so a submit never queues behind a capture', async () => {
            const existing = new Set([RECEIPT_PATH]);
            mockExists.mockImplementation((path: string) => Promise.resolve(existing.has(path)));
            mockCheckFileExists.mockImplementation((path?: string) => Promise.resolve(existing.has(fileURIToPath(path ?? ''))));

            // The upgrade is registered but still capturing or rotating: nothing has reached the renames.
            startUpgrade('CAM-1.jpg');

            const located = await ReceiptStorage.locate(RECEIPT_URI);

            // Read straight through, and the upgrade is told to leave the file alone rather than waited on.
            expect(located).toBe(RECEIPT_URI);
            expect(isClaimedForRead('CAM-1.jpg')).toBe(true);

            finishUpgrade('CAM-1.jpg');
        });

        it('waits for a swap that is running rather than putting the backup back over it', async () => {
            const existing = new Set([RECEIPT_PATH]);
            let finishSwap: () => void = () => {};
            const swapReachedItsGap = new Promise<void>((resolve) => {
                mockMv.mockImplementation((from: string, to: string) => {
                    existing.delete(from);
                    existing.add(to);
                    if (to === `${RECEIPT_PATH}.receipt-swap-backup`) {
                        // The receipt is now missing from its own path, which is the gap a reader can land in.
                        resolve();
                        return new Promise<void>((settle) => {
                            finishSwap = () => {
                                existing.delete(`${RECEIPT_PATH}.receipt-swap-staged`);
                                existing.add(RECEIPT_PATH);
                                settle();
                            };
                        });
                    }
                    return Promise.resolve();
                });
            });
            mockExists.mockImplementation((path: string) => Promise.resolve(existing.has(path)));
            mockCheckFileExists.mockImplementation((path?: string) => Promise.resolve(existing.has(fileURIToPath(path ?? ''))));

            const swap = ReceiptStorage.overwrite('CAM-1.jpg', '/var/mobile/tmp/still.jpg');
            await swapReachedItsGap;

            const located = ReceiptStorage.locate(RECEIPT_URI);
            finishSwap();
            await swap;

            // The swapped-in file is what the reader gets, and the backup was never moved back over it.
            await expect(located).resolves.toBe(RECEIPT_URI);
            expect(mockMv).not.toHaveBeenCalledWith(`${RECEIPT_PATH}.receipt-swap-backup`, RECEIPT_PATH);
        });

        it('treats a receipt that reappeared while the restore was failing as readable', async () => {
            mockCheckFileExists.mockResolvedValue(false);
            let hasMoved = false;
            mockExists.mockImplementation((path: string) => Promise.resolve(path === `${RECEIPT_PATH}.receipt-swap-backup` || (path === RECEIPT_PATH && hasMoved)));
            mockMv.mockImplementation(() => {
                hasMoved = true;
                return Promise.reject(new Error('file exists'));
            });

            await expect(ReceiptStorage.locate(RECEIPT_URI)).resolves.toBe(RECEIPT_URI);
        });

        it('reports a receipt that is gone and has no backup, so the caller can log it as dropped', async () => {
            mockCheckFileExists.mockResolvedValue(false);
            mockExists.mockResolvedValue(false);

            await expect(ReceiptStorage.locate(RECEIPT_URI)).resolves.toBeUndefined();
        });

        it('reports a remote source that could not be read, rather than handing back a URL to upload', async () => {
            mockCheckFileExists.mockResolvedValue(false);

            await expect(ReceiptStorage.locate('https://www.expensify.com/receipts/w_9.jpg')).resolves.toBeUndefined();
            expect(mockMv).not.toHaveBeenCalled();
        });
    });

    describe('recheckAfterSwap', () => {
        const RECEIPT_URI = `file://${FOLDER}/CAM-1.jpg`;
        const RECEIPT_PATH = `${FOLDER}/CAM-1.jpg`;

        const flushPendingWork = () =>
            new Promise<void>((resolve) => {
                setImmediate(resolve);
            });

        function holdSwapWithReceiptMissing() {
            const existing = new Set([RECEIPT_PATH]);
            let release: () => void = () => {};
            const receiptMissing = new Promise<void>((resolve) => {
                mockMv.mockImplementation((from: string, to: string) => {
                    existing.delete(from);
                    if (from === `${RECEIPT_PATH}.receipt-swap-staged` && to === RECEIPT_PATH) {
                        resolve();
                        return new Promise<void>((settle) => {
                            release = () => {
                                existing.add(to);
                                settle();
                            };
                        });
                    }
                    existing.add(to);
                    return Promise.resolve();
                });
            });
            mockExists.mockImplementation((path: string) => Promise.resolve(existing.has(path)));
            return {existing, receiptMissing, release: () => release()};
        }

        it('confirms a receipt that is where it should be', async () => {
            // Given a receipt on disk with nothing swapping it
            mockExists.mockResolvedValue(true);

            // When a reader that failed rechecks it
            const isPresent = await ReceiptStorage.recheckAfterSwap(RECEIPT_URI);

            // Then the receipt counts as present and nothing is moved
            expect(isPresent).toBe(true);
            expect(mockMv).not.toHaveBeenCalled();
        });

        it('waits for a swap caught between its two renames, then confirms the receipt', async () => {
            // Given a swap that has moved the receipt aside and not yet moved the upgraded file in
            const {existing, receiptMissing, release} = holdSwapWithReceiptMissing();
            const swap = ReceiptStorage.overwrite('CAM-1.jpg', '/var/mobile/tmp/still.jpg');
            await receiptMissing;

            // When a reader that failed in that gap rechecks the receipt
            let hasAnswered = false;
            const recheck = ReceiptStorage.recheckAfterSwap(RECEIPT_URI).then((isPresent) => {
                hasAnswered = true;
                return isPresent;
            });
            await flushPendingWork();

            // Then it answers only once the swap is done, and the receipt is there
            expect(hasAnswered).toBe(false);
            release();
            await swap;
            await expect(recheck).resolves.toBe(true);
            expect(existing.has(RECEIPT_PATH)).toBe(true);
        });

        it('waits for a swap that is still staging, so the retried read cannot land in its gap', async () => {
            // Given a swap still staging its new file, with the receipt still at its own path
            const existing = new Set([RECEIPT_PATH]);
            let finishStaging: () => void = () => {};
            const stagingStarted = new Promise<void>((resolve) => {
                mockMv.mockImplementation((from: string, to: string) => {
                    const move = () => {
                        existing.delete(from);
                        existing.add(to);
                    };
                    if (to === `${RECEIPT_PATH}.receipt-swap-staged`) {
                        resolve();
                        return new Promise<void>((settle) => {
                            finishStaging = () => {
                                move();
                                settle();
                            };
                        });
                    }
                    move();
                    return Promise.resolve();
                });
            });
            mockExists.mockImplementation((path: string) => Promise.resolve(existing.has(path)));
            const swap = ReceiptStorage.overwrite('CAM-1.jpg', '/var/mobile/tmp/still.jpg');
            await stagingStarted;

            // When a reader whose read failed for another reason rechecks the receipt
            let hasAnswered = false;
            const recheck = ReceiptStorage.recheckAfterSwap(RECEIPT_URI).then((isPresent) => {
                hasAnswered = true;
                return isPresent;
            });
            await flushPendingWork();

            // Then it does not answer while the swap can still rename the receipt, and answers once the swap is done
            expect(hasAnswered).toBe(false);
            finishStaging();
            await swap;
            await expect(recheck).resolves.toBe(true);
        });

        it('leaves a registered upgrade alone, since a reader rechecking the receipt is not an upload claiming it', async () => {
            // Given an upgrade that is still capturing
            startUpgrade('CAM-1.jpg');

            // When a reader rechecks the receipt
            await ReceiptStorage.recheckAfterSwap(RECEIPT_URI);

            // Then the upgrade is not claimed, so it can still swap the better photo in. `locate` would call it off.
            expect(isClaimedForRead('CAM-1.jpg')).toBe(false);

            finishUpgrade('CAM-1.jpg');
        });

        it('puts back a receipt stranded under the backup name by an interrupted swap', async () => {
            // Given a swap the app died in, with the receipt left under its backup name
            mockExists.mockImplementation((path: string) => Promise.resolve(path === `${RECEIPT_PATH}.receipt-swap-backup`));

            // When a reader rechecks the receipt
            await expect(ReceiptStorage.recheckAfterSwap(RECEIPT_URI)).resolves.toBe(true);

            // Then the backup is moved back, so the retried read finds the receipt
            expect(mockMv).toHaveBeenCalledWith(`${RECEIPT_PATH}.receipt-swap-backup`, RECEIPT_PATH);
        });

        it('puts back a stranded receipt once when two readers recheck it at the same time, so neither deletes it', async () => {
            // Given a receipt left only under its backup name, on a filesystem whose `mv` clears an occupied destination
            // before it finds the source missing, as react-native-blob-util does on iOS
            const existing = new Set([`${RECEIPT_PATH}.receipt-swap-backup`]);
            mockExists.mockImplementation((path: string) => Promise.resolve(existing.has(path)));
            mockMv.mockImplementation((from: string, to: string) => {
                existing.delete(to);
                if (!existing.has(from)) {
                    return Promise.reject(new Error(`No such file '${from}'`));
                }
                existing.delete(from);
                existing.add(to);
                return Promise.resolve();
            });

            // When two readers recheck the receipt at the same time
            const results = await Promise.all([ReceiptStorage.recheckAfterSwap(RECEIPT_URI), ReceiptStorage.recheckAfterSwap(RECEIPT_URI)]);

            // Then the backup is moved back once and both readers find the receipt. A second move would have deleted the restored receipt.
            expect(results).toEqual([true, true]);
            expect(mockMv).toHaveBeenCalledTimes(1);
            expect(existing.has(RECEIPT_PATH)).toBe(true);
        });

        it('reports a receipt that is gone and has no backup, so the reader can fail for real', async () => {
            // Given a receipt that is missing with no swap and no backup
            mockExists.mockResolvedValue(false);

            // When a reader rechecks it
            const isPresent = await ReceiptStorage.recheckAfterSwap(RECEIPT_URI);

            // Then it is reported gone
            expect(isPresent).toBe(false);
        });

        it('reports a remote source as gone without touching the filesystem', async () => {
            // Given a remote receipt whose read failed
            const remoteSource = 'https://www.expensify.com/receipts/w_9.jpg';

            // When the reader rechecks it
            const isPresent = await ReceiptStorage.recheckAfterSwap(remoteSource);

            // Then there is no local swap to wait for, so the failure stands
            expect(isPresent).toBe(false);
            expect(mockExists).not.toHaveBeenCalled();
        });
    });

    describe('discard', () => {
        it('deletes a temporary file', async () => {
            await ReceiptStorage.discard('file:///var/mobile/tmp/still.jpg');

            expect(mockUnlink).toHaveBeenCalledWith('/var/mobile/tmp/still.jpg');
        });

        it('resolves without deleting when the file is already gone', async () => {
            mockExists.mockResolvedValue(false);

            await ReceiptStorage.discard('/var/mobile/tmp/still.jpg');

            expect(mockUnlink).not.toHaveBeenCalled();
        });
    });

    describe('toLocalUri', () => {
        it('resolves against the folder as it is right now', () => {
            expect(ReceiptStorage.toLocalUri('receipt_1234.jpg')).toBe(`file://${FOLDER}/receipt_1234.jpg`);
        });
    });

    describe('resolve', () => {
        const stale = 'file:///var/mobile/Containers/Data/Application/BBBB-2222/Documents/Receipts-Upload/receipt_9.jpg';

        it('re-roots the filename in a stored path onto the folder as it stands now, whichever container the path names', () => {
            expect(ReceiptStorage.resolve(stale)).toBe(`file://${FOLDER}/receipt_9.jpg`);
        });

        it('re-roots a stored path that carries no file:// scheme', () => {
            expect(ReceiptStorage.resolve('/var/mobile/Containers/Data/Application/BBBB-2222/Documents/Receipts-Upload/receipt_9.jpg')).toBe(`file://${FOLDER}/receipt_9.jpg`);
        });

        it('leaves a path that never belonged to the folder alone, so a purged cache file is not reported as recoverable', () => {
            const purged = 'file:///var/mobile/Library/Caches/ImageManipulator/cropped.jpg';

            expect(ReceiptStorage.resolve(purged)).toBe(purged);
            expect(ReceiptStorage.resolve('file:///private/var/mobile/Containers/Shared/AppGroup/CCCC/sharedFiles/x.jpg')).toBe(
                'file:///private/var/mobile/Containers/Shared/AppGroup/CCCC/sharedFiles/x.jpg',
            );
        });

        it('passes a remote source through, so an uploaded receipt is not mistaken for a local one', () => {
            expect(ReceiptStorage.resolve('https://www.expensify.com/receipts/w_9.jpg')).toBe('https://www.expensify.com/receipts/w_9.jpg');
        });
    });

    describe('retain (native)', () => {
        it('is a no-op that does not change resolve behaviour', () => {
            const path = `file://${FOLDER}/receipt_9.jpg`;
            ReceiptStorage.retain(path);
            expect(ReceiptStorage.resolve(path)).toBe(path);
        });
    });
});

describe('ReceiptStorage (web)', () => {
    it('returns a retained blob: URL from resolve for the rest of the session', () => {
        const blobURL = `blob:https://new.expensify.com/${Math.random()}`;
        WebReceiptStorage.retain(blobURL);

        expect(WebReceiptStorage.resolve(blobURL)).toBe(blobURL);
    });

    it('returns undefined for a blob: URL that was never retained this session (e.g. restored from Onyx after reload)', () => {
        expect(WebReceiptStorage.resolve('blob:https://new.expensify.com/stale-from-previous-document')).toBeUndefined();
    });

    it('returns undefined for a file: URL that was never retained this session', () => {
        expect(WebReceiptStorage.resolve('file:///tmp/stale-receipt.jpg')).toBeUndefined();
    });

    it('passes remote and root-relative sources through without requiring retain', () => {
        expect(WebReceiptStorage.resolve('https://www.expensify.com/receipts/w_9.jpg')).toBe('https://www.expensify.com/receipts/w_9.jpg');
        expect(WebReceiptStorage.resolve('/staging/chat-attachments/abc.jpg')).toBe('/staging/chat-attachments/abc.jpg');
    });

    it('ignores retain for non-session-local URIs', () => {
        const remote = 'https://www.expensify.com/receipts/w_9.jpg';
        WebReceiptStorage.retain(remote);
        expect(WebReceiptStorage.resolve(remote)).toBe(remote);
    });
});
