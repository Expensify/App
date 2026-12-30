import {useEffect} from 'react';

import type UseDocumentPasteListener from './types';

const useDocumentPasteListener: UseDocumentPasteListener = (onPaste) => {
    useEffect(() => {
        document.addEventListener('paste', onPaste, true);
        return () => document.removeEventListener('paste', onPaste, true);
    }, [onPaste]);
};

export default useDocumentPasteListener;
