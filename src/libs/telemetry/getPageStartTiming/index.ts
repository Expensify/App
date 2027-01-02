/** Only browsers have a page start. Native startup is measured from process start instead. */
import type {PageStartTiming} from './types';

function getPageStartTiming(): PageStartTiming | undefined {
    return undefined;
}

export default getPageStartTiming;
