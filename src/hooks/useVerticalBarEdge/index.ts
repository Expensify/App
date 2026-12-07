import type {VerticalBarEdge} from '@expensify/nitro-utils';

/** Only a foldable iPhone has a vertical bar, so elsewhere it has no edge. */
function useVerticalBarEdge(): VerticalBarEdge {
    return 'unspecified';
}

export default useVerticalBarEdge;
