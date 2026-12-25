import fileURIToPath from '@libs/fileURIToPath';

import ReactNativeBlobUtil from 'react-native-blob-util';

import type GetFileSizeType from './types';

const getFileSize: GetFileSizeType = async (uri: string) => {
    const fileStat = await ReactNativeBlobUtil.fs.stat(fileURIToPath(uri));
    return fileStat.size;
};

export default getFileSize;
