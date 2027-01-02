import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import type {RequestType} from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

import type {Asset} from 'react-native-image-picker';
import type {OnyxKey} from 'react-native-onyx';

/** What the API answers when it returns an error instead of the file */
type FileDownloadAPIError = Pick<Response<OnyxKey>, 'jsonCode' | 'message' | 'UUID'>;

type FileDownload = (
    translate: LocalizedTranslate,
    url: string,
    fileName?: string,
    successMessage?: string,
    shouldOpenExternalLink?: boolean,
    formData?: FormData,
    requestType?: RequestType,
    onDownloadFailed?: (apiError?: FileDownloadAPIError) => void,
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

export type {SplitExtensionFromFileName, GetAttachmentDetails, ReadFileAsync, FileDownload, FileDownloadAPIError, GetImageResolution};
