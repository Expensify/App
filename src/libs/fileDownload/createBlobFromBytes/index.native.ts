import type CreateBlobFromBytes from './types';

const createBlobFromBytes: CreateBlobFromBytes = () => {
    throw new Error("Creating blobs from 'ArrayBuffer' and 'ArrayBufferView' are not supported");
};

export default createBlobFromBytes;
