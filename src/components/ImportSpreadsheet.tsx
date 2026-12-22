import useConfirmModal from '@hooks/useConfirmModal';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import {setSpreadsheetData} from '@libs/actions/ImportSpreadsheet';
import {setImportedSpreadsheetIsImportingMultiLevelTags} from '@libs/actions/Policy/Tag';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import {splitExtensionFromFileName} from '@libs/fileDownload/FileUtils';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import revokeBlobURL from '@libs/revokeBlobURL';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route as Routes} from '@src/ROUTES';
import type {FileObject} from '@src/types/utils/Attachment';

import type {ComponentRef} from 'react';

import {format, isValid} from 'date-fns';
import React, {useRef, useState} from 'react';
import {PanResponder, PixelRatio, Platform, View} from 'react-native';
import RNFetchBlob from 'react-native-blob-util';
import Onyx from 'react-native-onyx';

import Button from './Button';
import DragAndDropConsumer from './DragAndDrop/Consumer';
import DragAndDropProvider from './DragAndDrop/Provider';
import FilePicker from './FilePicker';
import HeaderWithBackButton from './HeaderWithBackButton';
import ImageSVG from './ImageSVG';
import RenderHTML from './RenderHTML';
import ScreenWrapper from './ScreenWrapper';
import ScrollView from './ScrollView';
import Text from './Text';

type ImportSpreadsheetProps = {
    /** Header title, which defaults to "Import spreadsheet" */
    title?: string;

    /** The route to navigate to when the back button is pressed */
    backTo?: Routes;

    /** The route to navigate to after the file import is completed */
    goTo: Routes;

    /** If true, replace the current route after import instead of pushing on top */
    shouldForceReplaceNavigation?: boolean;

    isImportingMultiLevelTags?: boolean;

    /** Whether the imported tag lists are appended to the existing (accounting connection) tag lists */
    isAppendingToExistingLists?: boolean;

    /** Include populated columns beyond the first row, whose trailing blank cells may be omitted by the parser. Defaults to false. */
    shouldExpandToFitData?: boolean;

    /** Whether an OFX/QFX bank statement can be picked alongside a spreadsheet */
    shouldAllowBankStatements?: boolean;

    /** Uploads a picked OFX/QFX bank statement */
    onStatementPicked?: (file: FileObject) => Promise<void>;

    /** Returns the error shown when the picked file's rows (header first) are rejected, keeping the user on this page */
    getSpreadsheetDataError?: (rows: string[][]) => TranslationPaths | undefined;
};

function ImportSpreadsheet({
    title,
    backTo,
    goTo,
    shouldForceReplaceNavigation = false,
    isImportingMultiLevelTags,
    isAppendingToExistingLists,
    shouldExpandToFitData = false,
    shouldAllowBankStatements,
    onStatementPicked,
    getSpreadsheetDataError,
}: ImportSpreadsheetProps) {
    const icons = useMemoizedLazyExpensifyIcons(['SpreadsheetComputer']);
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const [isReadingFile, setIsReadingFile] = useState(false);
    const [fileTopPosition, setFileTopPosition] = useState(0);
    const uploadIllustrationRef = useRef<ComponentRef<typeof View>>(null);
    // We need to use isSmallScreenWidth instead of shouldUseNarrowLayout to use different copies depending on the screen size
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();
    const [isDraggingOver, setIsDraggingOver] = useState(false);

    const panResponder = useRef(
        PanResponder.create({
            onPanResponderTerminationRequest: () => false,
        }),
    ).current;

    const showUploadFileError = (errorTitle: TranslationPaths, reason: TranslationPaths) => {
        showConfirmModal({
            title: translate(errorTitle),
            prompt: translate(reason),
            confirmText: translate('common.close'),
            shouldShowCancelButton: false,
            shouldHandleNavigationBack: true,
        });
    };

    const getAllowedExtensions = (): readonly string[] => {
        if (isImportingMultiLevelTags) {
            return CONST.MULTILEVEL_TAG_ALLOWED_SPREADSHEET_EXTENSIONS;
        }
        if (shouldAllowBankStatements) {
            return [...CONST.ALLOWED_SPREADSHEET_EXTENSIONS, ...CONST.OFX_STATEMENT_EXTENSIONS];
        }
        return CONST.ALLOWED_SPREADSHEET_EXTENSIONS;
    };

    const validateFile = (file: FileObject) => {
        const {fileExtension} = splitExtensionFromFileName(file?.name ?? '');
        const allowedExtensions = getAllowedExtensions();

        if (!allowedExtensions.includes(fileExtension.toLowerCase())) {
            showUploadFileError('attachmentPicker.wrongFileType', 'attachmentPicker.notAllowedExtension');
            return false;
        }

        if ((file?.size ?? 0) <= 0) {
            showUploadFileError('attachmentPicker.attachmentTooSmall', 'spreadsheet.sizeNotMet');
            return false;
        }
        return true;
    };

    const readFile = (file: FileObject) => {
        if (!validateFile(file) || typeof file.name !== 'string') {
            // The picker made this blob URL only for this read, so a rejected file doesn't need it
            revokeBlobURL(file.uri);
            return;
        }

        const fileName = file.name;
        const {fileExtension} = splitExtensionFromFileName(fileName);
        const statementExtensions: readonly string[] = CONST.OFX_STATEMENT_EXTENSIONS;

        // A statement carries its own columns, so the backend parses it and the column mapping step is skipped.
        if (shouldAllowBankStatements && onStatementPicked && statementExtensions.includes(fileExtension.toLowerCase())) {
            setIsReadingFile(true);
            onStatementPicked(file)
                .catch((error: Error) => {
                    Log.warn('[ImportSpreadsheet] Failed to upload the statement', {message: String(error)});
                })
                .finally(() => {
                    setIsReadingFile(false);
                });
            return;
        }

        let fileURI = file.uri ?? (file instanceof Blob ? URL.createObjectURL(file) : undefined);
        if (!fileURI) {
            return;
        }
        if (Platform.OS === 'ios') {
            fileURI = fileURI.replaceAll(/^.*\/Documents\//g, `${RNFetchBlob.fs.dirs.DocumentDir}/`);
        }
        const shouldReadAsText = CONST.TEXT_SPREADSHEET_EXTENSIONS.some((extension) => extension === fileExtension);

        // Imports only need the parsed rows, so the file's blob URL is released once it has been read. A stored multi-level tag
        // spreadsheet is the exception: its file is uploaded later, so setSpreadsheetData takes over releasing it.
        let isFileKeptForUpload = false;

        setIsReadingFile(true);

        import('xlsx')
            .then((XLSX) => {
                const readWorkbook = () => {
                    if (shouldReadAsText) {
                        return fetch(fileURI)
                            .then((data) => {
                                return data.text();
                            })
                            .then((text) => XLSX.read(text, {type: 'string', raw: true}));
                    }
                    // cellDates is only set on the binary read: it turns date-formatted cells into Date objects instead of Excel serial
                    // numbers. The text read above keeps raw: true so CSV values are passed through untouched.
                    // Only the first worksheet is imported, so avoid parsing unused worksheets in large workbooks.
                    return fetch(fileURI)
                        .then((data) => {
                            return data.arrayBuffer();
                        })
                        .then((arrayBuffer) => XLSX.read(new Uint8Array(arrayBuffer), {type: 'buffer', raw: true, cellDates: true, sheets: 0}));
                };
                readWorkbook()
                    .then(async (workbook) => {
                        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
                        // Use raw: true to preserve original string values from CSV (especially dates)
                        const data = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {header: 1, blankrows: false, raw: true});
                        const formattedSpreadsheetData = data.map((row) =>
                            row.map((cell) => {
                                if (cell == null) {
                                    return '';
                                }
                                // xlsx builds cellDates values at midnight in the local time zone, so format them locally too
                                if (cell instanceof Date) {
                                    return isValid(cell) ? format(cell, CONST.DATE.FNS_FORMAT_STRING) : '';
                                }
                                // Handle primitives (string, number, boolean) directly
                                if (typeof cell === 'string' || typeof cell === 'number' || typeof cell === 'boolean') {
                                    return String(cell);
                                }
                                // For objects (Date, arrays, etc.), serialize to JSON
                                return JSON.stringify(cell);
                            }),
                        );
                        const dataError = getSpreadsheetDataError?.(formattedSpreadsheetData);
                        if (dataError) {
                            showUploadFileError('spreadsheet.importFailedTitle', dataError);
                            return;
                        }
                        const importedSpreadsheet = await Onyx.get(ONYXKEYS.IMPORTED_SPREADSHEET);
                        return setSpreadsheetData(
                            formattedSpreadsheetData,
                            fileURI,
                            file.type,
                            fileName,
                            isImportingMultiLevelTags ?? false,
                            importedSpreadsheet?.importTransactionSettings,
                            isAppendingToExistingLists,
                            shouldExpandToFitData,
                        ).then(() => {
                            isFileKeptForUpload = !!isImportingMultiLevelTags;
                            Navigation.navigate(goTo, {forceReplace: shouldForceReplaceNavigation});
                        });
                    })
                    .catch(() => {
                        showUploadFileError('spreadsheet.importFailedTitle', 'spreadsheet.invalidFileMessage');
                    })
                    .finally(() => {
                        setIsReadingFile(false);
                        if (isFileKeptForUpload) {
                            return;
                        }
                        revokeBlobURL(fileURI);
                    });
            })
            .catch((error) => {
                console.error('Failed to load XLSX library:', error);
                showUploadFileError('spreadsheet.importFailedTitle', 'spreadsheet.importSpreadsheetLibraryError');
                setIsReadingFile(false);
                revokeBlobURL(fileURI);
            });
    };

    const getTextForImportModal = () => {
        let text = '';
        if (isImportingMultiLevelTags) {
            text = isSmallScreenWidth ? translate('spreadsheet.chooseSpreadsheetMultiLevelTag') : translate('spreadsheet.dragAndDropMultiLevelTag');
        } else if (shouldAllowBankStatements) {
            text = isSmallScreenWidth ? translate('spreadsheet.chooseSpreadsheetTransactions') : translate('spreadsheet.dragAndDropTransactions');
        } else {
            text = isSmallScreenWidth ? translate('spreadsheet.chooseSpreadsheet') : translate('spreadsheet.dragAndDrop');
        }
        return text;
    };

    const acceptableFileTypes = getAllowedExtensions()
        .map((extension) => `.${extension}`)
        .join(',');

    const desktopView = (
        <>
            <View
                ref={uploadIllustrationRef}
                onLayout={() => {
                    // The drop overlay places its image at this view's viewport position, so it doesn't jump when a drag starts
                    const top = uploadIllustrationRef.current?.getBoundingClientRect().top;
                    if (top !== undefined) {
                        setFileTopPosition(PixelRatio.roundToNearestPixel(top));
                    }
                }}
            >
                <ImageSVG
                    src={icons.SpreadsheetComputer}
                    contentFit="contain"
                    style={styles.mb4}
                    width={CONST.IMPORT_SPREADSHEET.ICON_WIDTH}
                    height={CONST.IMPORT_SPREADSHEET.ICON_HEIGHT}
                />
            </View>
            <View
                style={[styles.uploadFileViewTextContainer, styles.userSelectNone]}
                {...panResponder.panHandlers}
            >
                <Text style={[styles.textFileUpload, styles.mb1]}>{isImportingMultiLevelTags ? translate('spreadsheet.import') : translate('spreadsheet.upload')}</Text>
                <View style={[styles.flexRow]}>
                    <RenderHTML html={getTextForImportModal()} />
                </View>
            </View>
            <FilePicker acceptableFileTypes={acceptableFileTypes}>
                {({openPicker}) => (
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.IMPORT_SPREADSHEET.CHOOSE_FILE}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        accessibilityLabel={translate('common.chooseFile')}
                        style={[styles.pt9]}
                        isLoading={isReadingFile}
                        onPress={() => {
                            openPicker({
                                onPicked: (file) => {
                                    readFile(file);
                                },
                            });
                        }}
                    >
                        <Button.Text>{translate('common.chooseFile')}</Button.Text>
                    </Button>
                )}
            </FilePicker>
        </>
    );

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom={false}
            shouldEnableKeyboardAvoidingView={false}
            testID="ImportSpreadsheet"
            shouldEnableMaxHeight={canUseTouchScreen()}
        >
            {({safeAreaPaddingBottomStyle}) => (
                <DragAndDropProvider setIsDraggingOver={setIsDraggingOver}>
                    <View style={[styles.flex1, safeAreaPaddingBottomStyle]}>
                        <HeaderWithBackButton
                            title={title ?? translate('spreadsheet.importSpreadsheet')}
                            onBackButtonPress={() => {
                                if (isImportingMultiLevelTags) {
                                    setImportedSpreadsheetIsImportingMultiLevelTags(false);
                                }
                                Navigation.goBack(backTo);
                            }}
                        />

                        <ScrollView contentContainerStyle={[styles.flexGrow1, styles.flexShrink0]}>
                            <View style={[styles.flex1, styles.uploadFileView, styles.uploadFileViewBorderWidth(isSmallScreenWidth)]}>
                                {!(isDraggingOver ?? isDraggingOver) && desktopView}

                                <DragAndDropConsumer
                                    onDrop={(e) => {
                                        const file = e?.dataTransfer?.files[0];
                                        if (!file || isReadingFile) {
                                            return;
                                        }
                                        readFile(file);
                                    }}
                                >
                                    <View style={[styles.fileDropOverlay, styles.w100, styles.h100, styles.justifyContentCenter, styles.alignItemsCenter]}>
                                        <View style={[styles.pAbsolute, styles.fileUploadImageWrapper(fileTopPosition)]}>
                                            <ImageSVG
                                                src={icons.SpreadsheetComputer}
                                                contentFit="contain"
                                                style={styles.mb4}
                                                width={CONST.IMPORT_SPREADSHEET.ICON_WIDTH}
                                                height={CONST.IMPORT_SPREADSHEET.ICON_HEIGHT}
                                            />
                                            <Text style={[styles.textFileUpload]}>{translate('common.dropTitle')}</Text>
                                            <Text style={[styles.subTextFileUpload, styles.themeTextColor]}>{translate('common.dropMessage')}</Text>
                                        </View>
                                    </View>
                                </DragAndDropConsumer>
                            </View>
                        </ScrollView>
                    </View>
                </DragAndDropProvider>
            )}
        </ScreenWrapper>
    );
}

export default ImportSpreadsheet;
