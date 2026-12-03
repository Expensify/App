import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import type {RequestType} from '@src/types/onyx/Request';

import type {Asset} from 'react-native-image-picker';

/** Validated metadata about a failed file download, passed to the failure handler so consumers can react to specific errors */
type DownloadError = {
    /** Expensify API jsonCode from the error response body header (responses can be HTTP 200 with a jsonCode failure) */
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
