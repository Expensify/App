import * as ExpensifyIconsChunk from '@components/Icon/chunks/expensify-icons.chunk';
import * as IllustrationsChunk from '@components/Icon/chunks/illustrations.chunk';

import type {GetBundledExpensifyIconsChunk, GetBundledIllustrationsChunk} from './types';

// Native ships everything in one bundle, so the icons can be read during the first render. Loading them through a promise
// would mount the first screen without icons and add them in a second render.
const getBundledExpensifyIconsChunk: GetBundledExpensifyIconsChunk = () => ExpensifyIconsChunk;

const getBundledIllustrationsChunk: GetBundledIllustrationsChunk = () => IllustrationsChunk;

export {getBundledExpensifyIconsChunk, getBundledIllustrationsChunk};
