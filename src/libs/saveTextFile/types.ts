type SaveTextFileOptions = {
    fileName: string;

    content: string;

    /** On native, whether to open the share sheet so the file can be sent to another app instead of saved. Defaults to false. Ignored on web. */
    shouldShare?: boolean;
};

type SaveTextFile = (options: SaveTextFileOptions) => Promise<void>;

type SaveFileToDevice = (path: string, fileName: string) => Promise<void>;

export default SaveTextFile;
export type {SaveFileToDevice};
