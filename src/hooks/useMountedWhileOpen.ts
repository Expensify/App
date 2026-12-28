/**
 * Keeps the content of a container mounted only while the container is open or still closing. A dropdown field keeps its
 * container mounted once it has been opened, so content that subscribes to a lot of data, or holds picks that must not
 * outlive the container, is dropped while it is hidden and starts fresh the next time it opens.
 */
import {useState} from 'react';

type UseMountedWhileOpenResult = {
    /** Whether the content should render */
    isMounted: boolean;

    /** For the container's `onModalHide`: drops the content once the container has finished closing */
    unmountIfClosed: () => void;
};

function useMountedWhileOpen(isVisible: boolean): UseMountedWhileOpenResult {
    const [isMounted, setIsMounted] = useState(isVisible);
    if (isVisible && !isMounted) {
        setIsMounted(true);
    }

    const unmountIfClosed = () => {
        // The container may have been opened again before the previous close finished.
        if (isVisible) {
            return;
        }
        setIsMounted(false);
    };

    return {isMounted, unmountIfClosed};
}

export default useMountedWhileOpen;
