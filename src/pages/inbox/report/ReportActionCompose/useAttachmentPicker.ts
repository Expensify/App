import useFilesValidation from '@hooks/useFilesValidation';
import useLocalize from '@hooks/useLocalize';

import ComposerFocusManager from '@libs/ComposerFocusManager';
import {cleanFileObject, cleanFileObjectName, getFilesFromClipboardEvent} from '@libs/fileDownload/FileUtils';
import getPlatform from '@libs/getPlatform';

import Navigation from '@navigation/Navigation';

import AttachmentModalContext from '@pages/media/AttachmentModalScreen/AttachmentModalContext';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {FileObject} from '@src/types/utils/Attachment';
import type {WebDataTransferItem, WebDragEvent} from '@src/types/utils/PlatformTypes';

import {useContext, useState} from 'react';

import {useComposerActions, useComposerMeta, useComposerSendState} from './ComposerContext';

function useAttachmentPicker(reportID: string) {
    const {translate} = useLocalize();
    const {exceededMaxLength} = useComposerSendState();
    const {clearComposer} = useComposerActions();
    const {attachmentFileRef, suggestionsRef} = useComposerMeta();
    const [isAttachmentPreviewActive, setIsAttachmentPreviewActive] = useState(false);
    const platform = getPlatform();
    const isNative = platform === CONST.PLATFORM.ANDROID || platform === CONST.PLATFORM.IOS;

    const reportAttachmentsContext = useContext(AttachmentModalContext);

    const addAttachment = (file: FileObject | FileObject[]) => {
        attachmentFileRef.current = file;
        clearComposer();
    };

    const onAttachmentPreviewClose = () => {
        if (suggestionsRef.current) {
            suggestionsRef.current.updateShouldShowSuggestionMenuToFalse(false);
        }
        setIsAttachmentPreviewActive(false);
        ComposerFocusManager.setReadyToFocus();
    };

    const onFilesValidated = (files: FileObject[], dataTransferItems: WebDataTransferItem[]) => {
        if (files.length === 0) {
            return;
        }

        if (isNative) {
            // prevent the user paste or drop files when the composer is exceeding the max length
            if (exceededMaxLength) {
                return;
            }
            addAttachment(files);
            return;
        }

        reportAttachmentsContext.setCurrentAttachment<typeof SCREENS.REPORT_ADD_ATTACHMENT>({
            reportID,
            file: files,
            dataTransferItems,
            headerTitle: translate('reportActionCompose.sendAttachment'),
            onConfirm: addAttachment,
            onShow: () => setIsAttachmentPreviewActive(true),
            onClose: onAttachmentPreviewClose,
            shouldDisableSendButton: !!exceededMaxLength,
        });
        Navigation.navigate(ROUTES.REPORT_ADD_ATTACHMENT.getRoute(reportID));
    };

    const {validateFiles, PDFValidationComponent} = useFilesValidation(onFilesValidated);

    const pickAttachments = ({dragEvent, files}: {dragEvent?: WebDragEvent; files?: FileObject | FileObject[]}) => {
        if (isAttachmentPreviewActive) {
            return;
        }

        let extractedFiles: FileObject[] = [];

        if (files) {
            extractedFiles = Array.isArray(files) ? files : [files];
        } else {
            if (!dragEvent) {
                return;
            }
            extractedFiles = getFilesFromClipboardEvent(dragEvent);
        }

        const dataTransferItems = Array.from(dragEvent?.dataTransfer?.items ?? []);
        if (extractedFiles.length === 0) {
            return;
        }

        const validIndices: number[] = [];
        const fileObjects = extractedFiles
            .map((item, index) => {
                const fileObject = cleanFileObject(item);
                const cleanedFileObject = cleanFileObjectName(fileObject);
                if (cleanedFileObject !== null) {
                    validIndices.push(index);
                }
                return cleanedFileObject;
            })
            .filter((fileObject) => fileObject !== null);

        if (!fileObjects.length) {
            return;
        }

        const filteredItems =
            dataTransferItems.length > 0 && validIndices.length > 0
                ? validIndices.reduce<WebDataTransferItem[]>((acc, index) => {
                      const item = dataTransferItems.at(index);
                      if (item) {
                          acc.push(item);
                      }
                      return acc;
                  }, [])
                : undefined;

        validateFiles(fileObjects, filteredItems, {isValidatingReceipts: false});
    };

    return {pickAttachments, PDFValidationComponent};
}

export default useAttachmentPicker;
