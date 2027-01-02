import type {StartWithLoading} from '@hooks/usePressLoading';

/** Runs the work behind the button's spinner, or right away when the caller has no spinner to show. */
function runWithLoading(work: () => void | Promise<void>, startWithLoading?: StartWithLoading) {
    if (!startWithLoading) {
        work();
        return;
    }
    startWithLoading(work);
}

export default runWithLoading;
