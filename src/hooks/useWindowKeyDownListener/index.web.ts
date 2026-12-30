import {useEffect} from 'react';

import type UseWindowKeyDownListener from './types';

const useWindowKeyDownListener: UseWindowKeyDownListener = (onKeyDown) => {
    useEffect(() => {
        window.addEventListener('keydown', onKeyDown, true);
        return () => window.removeEventListener('keydown', onKeyDown, true);
    }, [onKeyDown]);
};

export default useWindowKeyDownListener;
