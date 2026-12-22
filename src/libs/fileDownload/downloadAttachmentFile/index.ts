import type DownloadAttachmentFile from './types';

import fileDownload from '..';

// An empty file name means the caller doesn't know it. `fileDownload` only falls back to the file name from the URL for `undefined`, so an empty string would save the file without a name.
const downloadAttachmentFile: DownloadAttachmentFile = (translate, url, fileName, shouldUnlink, shouldOpenExternalLink) =>
    fileDownload(translate, url, fileName || undefined, undefined, shouldOpenExternalLink, undefined, undefined, undefined, shouldUnlink);

export default downloadAttachmentFile;
