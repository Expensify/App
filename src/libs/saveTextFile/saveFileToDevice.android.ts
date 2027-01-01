import MissingStoragePermissionError from '@libs/Errors/MissingStoragePermissionError';
import hasGalleryWritePermission from '@libs/fileDownload/hasGalleryWritePermission';
import saveLocalFileToGallery from '@libs/fileDownload/saveLocalFileToGallery';

import type {SaveFileToDevice} from './types';

const saveFileToDevice: SaveFileToDevice = async (path, fileName) => {
    if (!(await hasGalleryWritePermission())) {
        throw new MissingStoragePermissionError('No permission to write to the Downloads folder');
    }
    await saveLocalFileToGallery(path, fileName);
};

export default saveFileToDevice;
