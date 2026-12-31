import type CreateBlobFromBytes from './types';

const createBlobFromBytes: CreateBlobFromBytes = (bytes, type) => new Blob([bytes], {type});

export default createBlobFromBytes;
