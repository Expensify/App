import type {FileObject} from '@src/types/utils/Attachment';

type HasDngFileHeader = (file: FileObject) => Promise<boolean>;

export default HasDngFileHeader;
