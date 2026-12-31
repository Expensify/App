/** Creates a Blob from raw bytes. React Native can only create one from text or other Blobs, so it throws there. */
type CreateBlobFromBytes = (bytes: Uint8Array<ArrayBuffer>, type?: string) => Blob;

export default CreateBlobFromBytes;
