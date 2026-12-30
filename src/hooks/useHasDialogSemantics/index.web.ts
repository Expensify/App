import isHTMLElement from '@libs/isHTMLElement';

import {useSyncExternalStore} from 'react';

import type UseHasDialogSemantics from './types';

const useHasDialogSemantics: UseHasDialogSemantics = (containerNode, shouldObserve) =>
    useSyncExternalStore(
        (callback) => {
            if (!shouldObserve || !isHTMLElement(containerNode)) {
                return () => {};
            }
            const observer = new MutationObserver(callback);
            observer.observe(containerNode, {attributes: true, attributeFilter: ['role', 'aria-modal']});
            return () => observer.disconnect();
        },
        () => {
            if (!shouldObserve || !isHTMLElement(containerNode)) {
                return false;
            }
            return containerNode.getAttribute('role') === 'dialog' || containerNode.getAttribute('aria-modal') === 'true';
        },
        () => false,
    );

export default useHasDialogSemantics;
