import ReceiptStorage from '@libs/ReceiptStorage';

import type {ResolveReceiptFile} from './types';

const resolveReceiptFile: ResolveReceiptFile = async (source, filename) => {
    const uri = ReceiptStorage.resolve(source);
    if (!uri) {
        return undefined;
    }
    try {
        const blob = await (await fetch(uri)).blob();
        return new File([blob], filename, {type: blob.type});
    } catch {
        return undefined;
    }
};

export default resolveReceiptFile;
