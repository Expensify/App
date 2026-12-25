import type RNFetchBlob from 'react-native-blob-util';

import createMock from 'tests/utils/createMock';

// An empty file system, so code that touches files can run in tests that don't mock the file system themselves.
const ReactNativeBlobUtilMock = createMock<typeof RNFetchBlob>({
    fs: {
        dirs: {
            DocumentDir: '/mock/documents',
            CacheDir: '/mock/caches',
            TemporaryDir: '/mock/tmp',
            DownloadDir: '/mock/downloads',
            LegacyDownloadDir: '/mock/public-downloads',
        },
        exists: jest.fn(() => Promise.resolve(false)),
        isDir: jest.fn(() => Promise.resolve(false)),
        ls: jest.fn(() => Promise.resolve([])),
        mkdir: jest.fn(() => Promise.resolve()),
        unlink: jest.fn(() => Promise.resolve()),
        mv: jest.fn(() => Promise.resolve()),
        cp: jest.fn(() => Promise.resolve()),
        writeFile: jest.fn(() => Promise.resolve(0)),
    },
});

export default ReactNativeBlobUtilMock;
