/** Makes a JPEG preview of a local photo that is at most `maxWidth` pixels wide, and resolves with its URI. */
type RenderThumbnail = (sourceUri: string, maxWidth: number) => Promise<string>;

export default RenderThumbnail;
