import type {UseTableScrollOffset} from './types';

/** Native tables keep their outer horizontal ScrollView, which restores its own offset. */
const useTableScrollOffset: UseTableScrollOffset = () => {};

export default useTableScrollOffset;
