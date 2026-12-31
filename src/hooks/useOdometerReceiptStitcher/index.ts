import useLocalize from '@hooks/useLocalize';
import useRestartOnOdometerImagesFailure from '@hooks/useRestartOnOdometerImagesFailure';

import validateReceiptFile from '@libs/fileDownload/validateReceiptFile';
import Log from '@libs/Log';
import {deriveOdometerReceipt, stitchTask} from '@libs/OdometerReceipt';
import {getOdometerImageUri} from '@libs/OdometerUtils';

import {setMoneyRequestReceipt} from '@userActions/IOU/Receipt';

import type {Receipt, ReceiptSource} from '@src/types/onyx/Transaction';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useReducer, useRef} from 'react';

import type {OdometerReceiptState, UseOdometerReceiptStitcherArgs, UseOdometerReceiptStitcherResult} from './types';

type Action = {type: 'reset'} | {type: 'beginStitch'; derivationKey: string} | {type: 'markReady'; derivationKey: string} | {type: 'fail'; message: string};

function reducer(state: OdometerReceiptState, action: Action): OdometerReceiptState {
    switch (action.type) {
        case 'reset':
            return state.kind === 'idle' ? state : {kind: 'idle'};
        case 'beginStitch':
            return {kind: 'stitching', derivationKey: action.derivationKey};
        case 'markReady':
            return {kind: 'ready', derivationKey: action.derivationKey};
        case 'fail':
            // Carry the failed derivationKey so a re-render with the same URIs won't loop into the same failure.
            return state.kind === 'stitching' ? {kind: 'error', message: action.message, derivationKey: state.derivationKey} : state;
        default:
            return state;
    }
}

async function isReceiptReadable(receipt: Receipt): Promise<boolean> {
    let readable = false;
    try {
        await validateReceiptFile(
            receipt.filename,
            receipt.source,
            receipt.type,
            () => {
                readable = true;
            },
            () => {
                readable = false;
            },
        );
    } catch {
        // A missing or evicted file can be rebuilt from the two verified photos.
        return false;
    }
    return readable;
}

/**
 * Composes `useRestartOnOdometerImagesFailure` and layers receipt derivation + stitching on top.
 * Kicks in once the verifier reports the source blobs are verified, then derives the receipt
 * (single / stitch / empty) and writes it to `transaction.receipt`.
 */
function useOdometerReceiptStitcher({
    transaction,
    isOdometerDistanceRequest,
    reportID,
    iouType,
    backToReport,
    onBackupHandled,
}: UseOdometerReceiptStitcherArgs): UseOdometerReceiptStitcherResult {
    // Pass undefined when the flow isn't odometer so the verifier bails per its contract.
    const {hasVerifiedBlobs} = useRestartOnOdometerImagesFailure(isOdometerDistanceRequest ? transaction : undefined, reportID, iouType, backToReport, onBackupHandled);

    const [state, dispatch] = useReducer(reducer, {kind: 'idle'} as OdometerReceiptState);
    const isFocused = useIsFocused();
    const {translate} = useLocalize();

    const startImage = transaction?.comment?.odometerStartImage;
    const endImage = transaction?.comment?.odometerEndImage;
    const start = getOdometerImageUri(startImage);
    const end = getOdometerImageUri(endImage);
    const receipt = transaction?.receipt;
    const sources = receipt?.odometerSources;
    const matchingReceipt = start && end && sources?.start === start && sources.end === end && receipt?.source && receipt.filename ? receipt : undefined;
    const newKey = `${start}|${end}`;

    // Onyx can emit a new transaction object while the same check or stitch is in progress.
    const activeRef = useRef<{key: string; transactionID: string; controller: AbortController; checkingSource?: ReceiptSource} | null>(null);

    // Deactivation: abort and reset to idle.
    useEffect(() => {
        if (isOdometerDistanceRequest && transaction) {
            return;
        }
        activeRef.current?.controller.abort();
        activeRef.current = null;
        dispatch({type: 'reset'});
    }, [isOdometerDistanceRequest, transaction]);

    // Deliberately does NOT include `state` in deps and does NOT return a cleanup function. The
    // dispatches below would otherwise cause this effect to re-run and abort its own in-flight stitch
    // (the cleanup of the previous run cancels the controller of the current run). Abort on URI change
    // happens explicitly inline; abort on unmount happens in the separate unmount-cleanup effect.
    useEffect(() => {
        if (!isOdometerDistanceRequest || !hasVerifiedBlobs || !isFocused || !transaction) {
            return;
        }

        const {transactionID} = transaction;
        const active = activeRef.current;
        if (active?.transactionID === transactionID && active.key === newKey && (!active.checkingSource || active.checkingSource === matchingReceipt?.source)) {
            return;
        }

        active?.controller.abort();
        const controller = new AbortController();
        activeRef.current = {transactionID, key: newKey, controller, checkingSource: matchingReceipt?.source};

        const derivation = deriveOdometerReceipt(startImage, endImage);

        if (derivation.mode === 'empty') {
            // Don't write an empty receipt onto fresh transactions that never had one.
            if (transaction.receipt?.source) {
                setMoneyRequestReceipt(transaction.transactionID, '', '', true, '');
            }
            dispatch({type: 'markReady', derivationKey: newKey});
            return;
        }

        if (derivation.mode === 'single') {
            setMoneyRequestReceipt(transaction.transactionID, derivation.uri, derivation.name, true, derivation.type);
            dispatch({type: 'markReady', derivationKey: newKey});
            return;
        }

        const {signal} = controller;
        const prepareReceipt = async () => {
            if (matchingReceipt) {
                const readable = await isReceiptReadable(matchingReceipt);
                if (signal.aborted) {
                    return;
                }
                // The stitch below writes a new source. Its own Onyx update must not start a second check.
                activeRef.current = {transactionID, key: newKey, controller};
                if (readable) {
                    dispatch({type: 'markReady', derivationKey: newKey});
                    return;
                }
            }

            dispatch({type: 'beginStitch', derivationKey: newKey});
            try {
                const result = await stitchTask({startImage: derivation.startImage, endImage: derivation.endImage, signal});
                if (signal.aborted) {
                    return;
                }
                setMoneyRequestReceipt(transactionID, result.uri, result.name, true, result.type, false, false, undefined, undefined, {start, end});
                dispatch({type: 'markReady', derivationKey: newKey});
            } catch (error: unknown) {
                if (signal.aborted) {
                    return;
                }
                Log.warn('stitchOdometerImages failed', {error});
                dispatch({type: 'fail', message: translate('iou.error.stitchOdometerImagesFailed')});
            }
        };

        prepareReceipt();
    }, [isOdometerDistanceRequest, hasVerifiedBlobs, isFocused, transaction, translate, startImage, endImage, newKey, start, end, matchingReceipt]);

    useEffect(
        () => () => {
            activeRef.current?.controller.abort();
            activeRef.current = null;
        },
        [],
    );

    const isReady = !isOdometerDistanceRequest || (state.kind === 'ready' && state.derivationKey === newKey);
    const isStitching = state.kind === 'stitching';
    const error = state.kind === 'error' ? state.message : null;

    const isCheckingReceipt = isOdometerDistanceRequest && !!matchingReceipt && !isReady && !isStitching && !error;
    return {state, isReady, isStitching, error, hasVerifiedBlobs, isCheckingReceipt};
}

export type {UseOdometerReceiptStitcherArgs} from './types';
export default useOdometerReceiptStitcher;
