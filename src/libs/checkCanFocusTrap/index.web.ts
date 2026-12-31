import type CheckCanFocusTrap from './types';

const checkCanFocusTrap: CheckCanFocusTrap = (trapContainers) => {
    return new Promise((resolve) => {
        const interval = setInterval(() => {
            const trapContainer = trapContainers.at(0);
            if (!trapContainer || getComputedStyle(trapContainer).visibility !== 'hidden') {
                resolve();
                clearInterval(interval);
            }
        }, 5);
    });
};

export default checkCanFocusTrap;
