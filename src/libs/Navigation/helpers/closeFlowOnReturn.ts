/**
 * Closes a finished flow once the user comes back to it from a panel they opened over it. Closing it while it is covered would close
 * the panel on top instead, and left open the flow could save the same expense again.
 *
 * It closes the panel instead of going back to a path, because a path built while the flow is covered leads to the panel on top.
 */
import Navigation from '@libs/Navigation/Navigation';

import type {NavigationProp, ParamListBase} from '@react-navigation/native';

import {runWhileReplayingDiscardedNavigation} from './discardPromptState';

type FlowNavigation = Pick<NavigationProp<ParamListBase>, 'isFocused' | 'addListener'>;

function closeFlowOnReturn(flowNavigation: FlowNavigation | undefined, closeFlow: () => void = () => Navigation.closeRHPFlow()) {
    const unsubscribe = flowNavigation?.addListener('focus', () => {
        unsubscribe?.();
        // What the user typed is saved, so no page of the flow may ask about discarding it
        runWhileReplayingDiscardedNavigation(closeFlow);
    });
}

export default closeFlowOnReturn;
export type {FlowNavigation};
