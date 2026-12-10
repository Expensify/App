import Log from '@libs/Log';

import CONFIG from '@src/CONFIG';

import ReactNativeBlobUtil from 'react-native-blob-util';

import type ForwardShareExtensionLogs from './types';

/** The app group that the HybridApp share extension writes to. */
const APP_GROUP_NAME = 'group.com.expensify';

/** Must match `ShareExtensionLog.fileName` in Mobile-Expensify's `ShareViewController.swift`. */
const LOG_FILE_NAME = 'shareExtensionLog.txt';

let pendingForward: Promise<void> | undefined;

/**
 * The share extension appends every log line to a file in the app group container, so that the lines survive when the system kills the extension.
 * This reads that file, sends its lines to the server logs and deletes it.
 */
const forwardShareExtensionLogs: ForwardShareExtensionLogs = () => {
    if (!CONFIG.IS_HYBRID_APP) {
        return Promise.resolve();
    }

    // Concurrent calls would read the same file and log every line twice.
    pendingForward ??= ReactNativeBlobUtil.fs
        .pathForAppGroup(APP_GROUP_NAME)
        .then((appGroupPath) => {
            const logFilePath = `${appGroupPath}/${LOG_FILE_NAME}`;
            return ReactNativeBlobUtil.fs.exists(logFilePath).then((exists) => {
                if (!exists) {
                    return;
                }
                return ReactNativeBlobUtil.fs.readFile(logFilePath, 'utf8').then((content: string) => {
                    const lines = content.split('\n').filter((line) => !!line.trim());
                    for (const line of lines) {
                        Log.info(line);
                    }
                    // Sent now rather than with the next batch: the file is deleted next, so a crash before the next flush would lose the lines.
                    Log.info('[ShareExtension] Forwarded the share extension logs', true, {lineCount: lines.length});
                    return ReactNativeBlobUtil.fs.unlink(logFilePath);
                });
            });
        })
        .catch((error: unknown) => {
            Log.warn('[ShareExtension] Failed to forward the share extension logs', {
                error,
            });
        })
        .finally(() => {
            pendingForward = undefined;
        });

    return pendingForward;
};

export default forwardShareExtensionLogs;
