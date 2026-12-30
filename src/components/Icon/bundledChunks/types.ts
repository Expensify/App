import type {ExpensifyIconsChunk} from '@components/Icon/ExpensifyIconLoader';
import type {IllustrationsChunk} from '@components/Icon/IllustrationLoader';

type GetBundledExpensifyIconsChunk = () => ExpensifyIconsChunk | null;

type GetBundledIllustrationsChunk = () => IllustrationsChunk | null;

export type {GetBundledExpensifyIconsChunk, GetBundledIllustrationsChunk};
