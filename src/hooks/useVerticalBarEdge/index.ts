import type {VerticalBarEdge} from '@expensify/nitro-utils';

/** No vertical bar off iOS. Literal value: importing VERTICAL_BAR_EDGE would load native modules missing here. */
function useVerticalBarEdge(): VerticalBarEdge {
    return 'unspecified';
}

export default useVerticalBarEdge;
