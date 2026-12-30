import {useEffect} from 'react';

import type UseBackButtonHandler from './types';

const useBackButtonHandler: UseBackButtonHandler = (onBackButtonPress) => {
    useEffect(() => {
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' || !onBackButtonPress()) {
                return;
            }
            event.stopImmediatePropagation();
        };

        document.body.addEventListener('keyup', handleEscape, {capture: true});
        return () => document.body.removeEventListener('keyup', handleEscape, {capture: true});
    }, [onBackButtonPress]);
};

export default useBackButtonHandler;
