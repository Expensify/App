type SaveTextFile = (options: {fileName: string; content: string}) => Promise<void>;

type SaveFileToDevice = (path: string, fileName: string) => Promise<void>;

export default SaveTextFile;
export type {SaveFileToDevice};
