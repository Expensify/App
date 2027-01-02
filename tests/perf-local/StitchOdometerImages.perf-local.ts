/**
 * Mount the shared confirmation hook with a receipt from the previous visit.
 * CanvasKit models JPEG encoding only. File access, navigation and storage are mocked.
 */
import {act, renderHook} from '@testing-library/react-native';

import useOdometerReceiptStitcher from '@hooks/useOdometerReceiptStitcher';

import type validateReceiptFile from '@libs/fileDownload/validateReceiptFile';
import {stitchTask} from '@libs/OdometerReceipt';

import CONST from '@src/CONST';
import type {Transaction} from '@src/types/onyx';

import CanvasKitInit from 'canvaskit-wasm/full';
import {measureAsyncFunction} from 'reassure';

import createMock from '../utils/createMock';

jest.mock('@hooks/useLocalize', () => () => ({translate: jest.fn()}));
jest.mock('@hooks/useRestartOnOdometerImagesFailure', () => () => ({hasVerifiedBlobs: true}));
jest.mock('@react-navigation/native', () => ({useIsFocused: () => true}));
jest.mock('@libs/Log', () => ({warn: jest.fn()}));
jest.mock('@userActions/IOU/Receipt', () => ({setMoneyRequestReceipt: jest.fn()}));
jest.mock('@libs/fileDownload/validateReceiptFile', () => async (...args: Parameters<typeof validateReceiptFile>) => {
    const [filename, source, type, onSuccess] = args;
    onSuccess({name: filename, uri: String(source), type});
});
jest.mock('@libs/OdometerUtils', () => ({getOdometerImageUri: (uri: string) => uri}));
jest.mock('@libs/OdometerReceipt/stitchTask', () => jest.fn());

test('Odometer: reopen confirmation with two unchanged photos', async () => {
    const start = 'blob:start';
    const end = 'blob:end';
    const transaction = createMock<Transaction>({
        transactionID: '1',
        comment: {odometerStartImage: start, odometerEndImage: end},
        receipt: {source: 'blob:receipt', filename: 'receipt.jpg', type: 'image/jpeg', odometerSources: {start, end}},
    });
    const kit = await CanvasKitInit();
    const surface = kit.MakeSurface(2048, 3072);
    if (!surface) {
        throw new Error('Unable to create the benchmark surface');
    }
    try {
        surface.getCanvas().clear(kit.WHITE);
        jest.mocked(stitchTask).mockImplementation(async () => {
            const snapshot = surface.makeImageSnapshot();
            try {
                if (!snapshot.encodeToBytes(kit.ImageFormat.JPEG, 92)) {
                    throw new Error('Unable to encode the receipt');
                }
                return {uri: 'blob:new', name: 'receipt.jpg', type: 'image/jpeg'};
            } finally {
                snapshot.delete();
            }
        });

        const reopen = async () => {
            const {result, unmount} = renderHook(() =>
                useOdometerReceiptStitcher({transaction, isOdometerDistanceRequest: true, reportID: '1', iouType: CONST.IOU.TYPE.CREATE, backToReport: undefined}),
            );
            await act(async () => {
                await Promise.resolve();
            });
            expect(result.current.isReady).toBe(true);
            unmount();
        };
        await measureAsyncFunction(reopen, {runs: 10, warmupRuns: 2});
    } finally {
        surface.dispose();
    }
});
