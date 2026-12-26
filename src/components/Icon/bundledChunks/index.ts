import type {GetBundledExpensifyIconsChunk, GetBundledIllustrationsChunk} from './types';

// On web the icons and illustrations are separate files that have to be downloaded first.
const getBundledExpensifyIconsChunk: GetBundledExpensifyIconsChunk = () => null;

const getBundledIllustrationsChunk: GetBundledIllustrationsChunk = () => null;

export {getBundledExpensifyIconsChunk, getBundledIllustrationsChunk};
