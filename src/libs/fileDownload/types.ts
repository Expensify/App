import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import type {RequestType} from '@src/types/onyx/Request';

import type {Asset} from 'react-native-image-picker';

/** Why a file download failed, so the handler can react to a specific error instead of showing generic copy */
type DownloadError = {
    /** Expensify API jsonCode, read from the response body since a failure can still come back as HTTP 200 */
    jsonCode?: number;

    /** HTTP status of the response */
    httpStatus?: number;
};

type OnDownloadFailed = (error?: DownloadError) => void;

type FileDownload = (
    translate: LocalizedTranslate,
    url: string,
    fileName?: string,
    successMessage?: string,
    shouldOpenExternalLink?: boolean,
    formData?: FormData,
    requestType?: RequestType,
    onDownloadFailed?: OnDownloadFailed,
    shouldUnlink?: boolean,
    appendTimestamp?: boolean,
) => Promise<void>;
type ImageResolution = {width: number; height: number};
type GetImageResolution = (url: File | Asset) => Promise<ImageResolution>;

type ExtensionAndFileName = {fileName: string; fileExtension: string};
type SplitExtensionFromFileName = (fileName: string) => ExtensionAndFileName;

type ReadFileAsync = (path: string, fileName: string, onSuccess: (file: File) => void, onFailure?: (error?: unknown) => void, fileType?: string) => Promise<File | void>;

type AttachmentDetails = {
    previewSourceURL: null | string;
    sourceURL: null | string;
    originalFileName: null | string;
};
type GetAttachmentDetails = (html: string, reportActionID?: string) => AttachmentDetails;

export type {SplitExtensionFromFileName, GetAttachmentDetails, ReadFileAsync, FileDownload, GetImageResolution, DownloadError, OnDownloadFailed};
