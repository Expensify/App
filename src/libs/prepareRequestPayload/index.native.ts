import copyFileMetadataToOwnProperties from '@libs/copyFileMetadataToOwnProperties';
import {checkFileExistsWithReason} from '@libs/fileDownload/checkFileExists';
import {readFileAsync} from '@libs/fileDownload/FileUtils';
import getReceiptsUploadFolderPath from '@libs/getReceiptsUploadFolderPath';
import {isRecord} from '@libs/ObjectUtils';
import ReceiptStorage from '@libs/ReceiptStorage';
import {logReceiptDropped} from '@libs/telemetry/ReceiptObservability';
import validateFormDataParameter from '@libs/validateFormDataParameter';

import CONST from '@src/CONST';
import type {Receipt} from '@src/types/onyx/Transaction';

import RNFS from 'react-native-fs';

import type PrepareRequestPayload from './types';

/** The fields read from a file or receipt in the request data. A receipt's source can also be a bundled image id. */
type FileParameter = Pick<Receipt, 'receiptTraceId' | 'source'> & {uri?: string; name?: string; type?: string};

/** Request data is kept untyped, so only the fields read below are taken, each one only when it has the expected type. */
function getFileParameter(value: unknown): FileParameter {
    if (!isRecord(value)) {
        return {};
    }
    const {uri, source, name, type, receiptTraceId} = value;
    return {
        uri: typeof uri === 'string' ? uri : undefined,
        source: typeof source === 'string' || typeof source === 'number' ? source : undefined,
        name: typeof name === 'string' ? name : undefined,
        type: typeof type === 'string' ? type : undefined,
        receiptTraceId: typeof receiptTraceId === 'string' ? receiptTraceId : undefined,
    };
}

/** React Native's FormData sends {uri, name, type} objects as files and turns other values into strings, but the app is type-checked with the DOM FormData. */
function appendToFormData(formData: FormData, key: string, value: unknown) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the DOM FormData type only allows strings and Blobs, and does not know React Native file objects
    formData.append(key, value as string | Blob);
}

async function getReceiptsFolderState(): Promise<{exists: boolean; entryCount?: number}> {
    let folderPath: string;
    try {
        folderPath = getReceiptsUploadFolderPath();
        if (!(await RNFS.exists(folderPath))) {
            return {exists: false};
        }
    } catch {
        return {exists: false};
    }

    try {
        const entries = await RNFS.readDir(folderPath);
        return {exists: true, entryCount: entries.length};
    } catch {
        return {exists: true};
    }
}

/**
 * Prepares the request payload (body) for a given command and data.
 * This function is specifically designed for native platforms (IOS and Android) to handle the regeneration of blob files. It ensures that files, such as receipts, are properly read and appended to the FormData object before the request is sent.
 */
const prepareRequestPayload: PrepareRequestPayload = (command, data, initiatedOffline) => {
    const formData = new FormData();
    let promiseChain = Promise.resolve();

    for (const key of Object.keys(data)) {
        promiseChain = promiseChain.then(() => {
            const value = data[key];

            if (value === undefined || value === null) {
                return Promise.resolve();
            }

            const appendValueAsIs = () => {
                validateFormDataParameter(command, key, value);
                appendToFormData(formData, key, value);
            };

            if (key === 'receipt') {
                const {source, name, type, receiptTraceId} = getFileParameter(value);

                if (source) {
                    // A bundled placeholder image (distance, per diem) is a require() asset id, so no file exists on disk.
                    if (typeof source === 'number') {
                        return Promise.resolve();
                    }

                    return ReceiptStorage.locate(source).then((localUri) => {
                        if (!localUri) {
                            const transactionID = typeof data.transactionID === 'string' ? data.transactionID : undefined;
                            const resolvedUri = ReceiptStorage.resolve(source) ?? source;
                            return Promise.all([checkFileExistsWithReason(resolvedUri), getReceiptsFolderState()]).then(([{error}, receiptsFolder]) => {
                                logReceiptDropped({receiptTraceId, transactionID, command, source, localUri: resolvedUri, fileName: name, statError: error, receiptsFolder});
                            });
                        }
                        const receiptFormData = {
                            uri: localUri,
                            name,
                            type,
                        };
                        validateFormDataParameter(command, key, receiptFormData);
                        appendToFormData(formData, key, receiptFormData);
                    });
                }

                if (name) {
                    return ReceiptStorage.settle(name).then(appendValueAsIs);
                }
            }

            if ((key === 'file' || CONST.ADDITIONAL_ATTACHMENT_FILE_KEY_REGEX.test(key)) && initiatedOffline) {
                const {uri: path = '', source, name, type} = getFileParameter(value);
                if (!source) {
                    validateFormDataParameter(command, key, value);
                    appendToFormData(formData, key, value);

                    return Promise.resolve();
                }
                // A bundled image id has no file on disk, so reading it always failed and nothing was appended
                if (typeof source === 'number') {
                    return Promise.resolve();
                }
                // Use the actual file name if available, otherwise fall back to extracting from path/uri
                const fileName = name || (path ? (path.split('/').pop() ?? '') : '') || '';
                return readFileAsync(source, fileName, () => {}, undefined, type).then((file) => {
                    if (!file) {
                        return;
                    }

                    // Without this the upload goes out unnamed and is stored as "file"
                    copyFileMetadataToOwnProperties(file);
                    validateFormDataParameter(command, key, file);
                    formData.append(key, file);
                });
            }

            appendValueAsIs();

            return Promise.resolve();
        });
    }

    return promiseChain.then(() => formData);
};

export default prepareRequestPayload;
