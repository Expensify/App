import HeaderWithBackButton from '@components/HeaderWithBackButton';
import ScreenWrapper from '@components/ScreenWrapper';
import TabNavigatorSkeleton from '@components/Skeletons/TabNavigatorSkeleton';
import TabSelector from '@components/TabSelector/TabSelector';

import useFilesValidation from '@hooks/useFilesValidation';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {addTempShareFile, addValidatedShareFile, clearShareData} from '@libs/actions/Share';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import {getErrorCode, getErrorMessage} from '@libs/ErrorUtils';
import {splitExtensionFromFileName, validateImageForCorruption} from '@libs/fileDownload/FileUtils';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import OnyxTabNavigator, {TopTab} from '@libs/Navigation/OnyxTabNavigator';
import {shouldValidateFile} from '@libs/ReceiptUtils';
import ShareActionHandler from '@libs/ShareActionHandlerModule';
import forwardShareExtensionLogs from '@libs/ShareExtensionLogs';

import {close as closeModal} from '@userActions/Modal';
import Tab from '@userActions/Tab';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {ShareTempFile} from '@src/types/onyx';
import type {FileObject} from '@src/types/utils/Attachment';

import React, {useEffect, useRef, useState} from 'react';
import {Alert, Linking, View} from 'react-native';

import getFileSize from './getFileSize';
import getShareFileSizeError from './getShareFileSizeError';
import ShareTab from './ShareTab';
import SubmitTab from './SubmitTab';

function showErrorAlert(title: string, message: string) {
    Log.info('[ShareRootPage] Showing an error alert and navigating home', false, {title, message});
    Alert.alert(title, message, [
        {
            onPress: () => {
                Navigation.navigate(ROUTES.HOME);
            },
        },
    ]);
    Navigation.navigate(ROUTES.HOME);
}

function ShareRootPage() {
    const {validateFiles} = useFilesValidation(addValidatedShareFile);

    const validateFileIfNecessary = (file: ShareTempFile, isOutdatedRead: () => boolean) => {
        if (!file || !shouldValidateFile(file)) {
            return;
        }

        getFileSize(file.content)
            .catch((error: unknown) => {
                Log.warn('[ShareRootPage] Failed to get file size for validation', {code: getErrorCode(error)});
                return undefined;
            })
            .then((size) => {
                Log.info('[ShareRootPage] Validating the shared file', false, {
                    size,
                    mimeType: file.mimeType,
                    isOutdatedRead: isOutdatedRead(),
                });
                if (isOutdatedRead()) {
                    return;
                }
                validateFiles(
                    [
                        {
                            name: file.id,
                            uri: file.content,
                            type: file.mimeType,
                            size,
                        },
                    ],
                    undefined,
                    {isValidatingReceipts: false},
                );
            });
    };

    // Native reads run concurrently and can finish in any order, so only the most recent read may update the screen, and none may once it unmounts.
    const latestShareReadIDRef = useRef(0);
    const [isFileReady, setIsFileReady] = useState(false);

    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [isFileScannable, setIsFileScannable] = useState(false);
    const receiptFileFormats = Object.values(CONST.RECEIPT_ALLOWED_FILE_TYPES) as string[];
    const shareFileMimeTypes = Object.values(CONST.SHARE_FILE_MIMETYPE) as string[];
    const [errorTitle, setErrorTitle] = useState<string | undefined>(undefined);
    const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);

    useEffect(() => {
        if (!errorTitle || !errorMessage) {
            return;
        }

        showErrorAlert(errorTitle, errorMessage);
    }, [errorTitle, errorMessage]);

    const checkFileSize = async (tempFile: ShareTempFile, isOutdatedRead: () => boolean) => {
        try {
            const size = await getFileSize(tempFile.content);
            Log.info('[ShareRootPage] Read the shared file size', false, {size, mimeType: tempFile.mimeType});
            if (isOutdatedRead()) {
                return;
            }
            const sizeError = getShareFileSizeError(size, translate);
            if (!sizeError) {
                return;
            }
            setErrorTitle(sizeError.title);
            setErrorMessage(sizeError.message);
        } catch (error: unknown) {
            Log.warn('[ShareRootPage] Failed to get the shared file size', {code: getErrorCode(error)});
        }
    };

    const checkImageForCorruption = async (tempFile: ShareTempFile, isOutdatedRead: () => boolean) => {
        const fileObject: FileObject = {name: tempFile.id, uri: tempFile.content, type: tempFile.mimeType};
        try {
            await validateImageForCorruption(fileObject);
        } catch (error: unknown) {
            Log.warn('[ShareRootPage] The shared image failed the corruption check', {error: getErrorMessage(error), mimeType: tempFile.mimeType});
            if (isOutdatedRead()) {
                return;
            }
            setErrorTitle(translate('attachmentPicker.attachmentError'));
            setErrorMessage(translate('attachmentPicker.errorWhileSelectingCorruptedAttachment'));
        }
    };

    const handleProcessFiles = () => {
        latestShareReadIDRef.current += 1;
        const shareReadID = latestShareReadIDRef.current;
        const isOutdatedRead = () => shareReadID !== latestShareReadIDRef.current;

        // The extension's lines go first so that the server logs read in the order things happened.
        // This read stays a promise chain because the mount effect calls this function, and the React Compiler lint treats state set after an await as state set during the effect.
        forwardShareExtensionLogs()
            .then(() => ShareActionHandler.processFiles())
            .then((sharedFiles) => {
                const tempFile = sharedFiles.at(0);
                Log.info('[ShareRootPage] Processed the shared files', false, {
                    shareReadID,
                    isOutdatedRead: isOutdatedRead(),
                    count: sharedFiles.length,
                    // Copied files keep their original names, so the extension is whatever the user typed. Only whether there is one is
                    // logged, because a file needs one to be scannable. The MIME type comes from a fixed list, so it is safe to log.
                    files: sharedFiles.map((sharedFile) => ({
                        mimeType: sharedFile.mimeType,
                        aspectRatio: sharedFile.aspectRatio,
                        hasFileExtension: sharedFile.mimeType === CONST.SHARE_FILE_MIMETYPE.TXT ? undefined : !!splitExtensionFromFileName(sharedFile.content).fileExtension,
                    })),
                });
                if (errorTitle || isOutdatedRead()) {
                    return;
                }
                if (!tempFile) {
                    setErrorTitle(translate('attachmentPicker.attachmentError'));
                    setErrorMessage(translate('attachmentView.attachmentNotFound'));
                    return;
                }
                if (!shareFileMimeTypes.includes(tempFile.mimeType)) {
                    setErrorTitle(translate('attachmentPicker.wrongFileType'));
                    setErrorMessage(translate('attachmentPicker.notAllowedExtension'));
                    return;
                }

                // The size and corruption checks aren't awaited, so the tabs show while they run, and either can still show an error afterwards.
                const isImage = /image\/.*/.test(tempFile.mimeType);
                if (tempFile.mimeType !== CONST.SHARE_FILE_MIMETYPE.TXT && !isImage) {
                    checkFileSize(tempFile, isOutdatedRead);
                }

                // Skip the standalone corruption check for files that go through `validateFileIfNecessary`,
                // because `validateFiles` already runs corruption checks internally. Running both would
                // surface a duplicate (and potentially misleading) "corrupt attachment" alert.
                if (isImage && !shouldValidateFile(tempFile)) {
                    checkImageForCorruption(tempFile, isOutdatedRead);
                }

                const {fileExtension} = splitExtensionFromFileName(tempFile.content);
                if (receiptFileFormats.includes(tempFile.mimeType) && fileExtension) {
                    setIsFileScannable(true);
                    // Reset the persisted tab to SUBMIT so that defaultSelectedTab takes effect
                    // even when a previous Share session left the tab on SHARE.
                    Tab.setSelectedTab(CONST.TAB.SHARE.NAVIGATOR_ID, CONST.TAB.SHARE.SUBMIT);
                } else {
                    setIsFileScannable(false);
                }
                Log.info('[ShareRootPage] The shared file is ready', false, {
                    mimeType: tempFile.mimeType,
                    hasFileExtension: !!fileExtension,
                    isScannable: receiptFileFormats.includes(tempFile.mimeType) && !!fileExtension,
                    shouldValidateFile: shouldValidateFile(tempFile),
                });
                validateFileIfNecessary(tempFile, isOutdatedRead);
                setIsFileReady(true);
                addTempShareFile(tempFile);
            })
            .catch((error: unknown) => {
                Log.warn('[ShareRootPage] Failed to process the shared files', {error: getErrorMessage(error)});
                if (errorTitle || isOutdatedRead()) {
                    return;
                }
                setErrorTitle(translate('attachmentPicker.attachmentError'));
                setErrorMessage(translate('attachmentView.attachmentNotFound'));
            });
    };

    useEffect(() => {
        // Re-read only on a new share. Foreground events also fire after permission dialogs, when the file may already be moved.
        const subscription = Linking.addEventListener('url', ({url}) => {
            if (!url.includes(ROUTES.SHARE_ROOT)) {
                return;
            }

            handleProcessFiles();
        });

        return () => {
            subscription.remove();
        };
    }, [handleProcessFiles]);

    useEffect(() => {
        clearShareData();
        handleProcessFiles();

        return () => {
            latestShareReadIDRef.current += 1;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        closeModal();
    }, []);

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            shouldEnableMinHeight={canUseTouchScreen()}
            testID="ShareRootPage"
        >
            <View style={[styles.flex1]}>
                <HeaderWithBackButton
                    title={translate('share.shareToExpensify')}
                    shouldShowBackButton
                    onBackButtonPress={() => Navigation.navigate(ROUTES.HOME)}
                />
                {isFileReady ? (
                    <OnyxTabNavigator
                        id={CONST.TAB.SHARE.NAVIGATOR_ID}
                        tabBar={TabSelector}
                        defaultSelectedTab={isFileScannable ? CONST.TAB.SHARE.SUBMIT : CONST.TAB.SHARE.SHARE}
                        lazyLoadEnabled
                    >
                        <TopTab.Screen name={CONST.TAB.SHARE.SHARE}>{() => <ShareTab />}</TopTab.Screen>
                        {isFileScannable && <TopTab.Screen name={CONST.TAB.SHARE.SUBMIT}>{() => <SubmitTab />}</TopTab.Screen>}
                    </OnyxTabNavigator>
                ) : (
                    <TabNavigatorSkeleton />
                )}
            </View>
        </ScreenWrapper>
    );
}

export default ShareRootPage;

export {showErrorAlert};
