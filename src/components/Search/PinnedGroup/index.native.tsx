import type PinnedGroupProps from './types';

/** Native doesn't pin, so children stay plain row cells. */
function PinnedGroup({children}: PinnedGroupProps) {
    return children;
}

export default PinnedGroup;
