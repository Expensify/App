import type {VerticalBarEdge} from '@expensify/nitro-utils';

/**
 * Only a foldable iPhone has a vertical bar, so elsewhere it never has an edge. The value is written out because importing
 * VERTICAL_BAR_EDGE would load the native modules of the package, which this platform doesn't have.
 */
function useVerticalBarEdge(): VerticalBarEdge {
    return 'unspecified';
}

export default useVerticalBarEdge;
