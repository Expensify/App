import isHTMLElement from '@libs/isHTMLElement';

import type {IsCurrentTargetInsideContainerType} from './types';

const isCurrentTargetInsideContainer: IsCurrentTargetInsideContainerType = (event, containerRef) => {
    // The related target check is required here
    // because without it when we select an option, the onBlur will still trigger setting displayListViewBorder to false
    // it will make the auto complete component re-render before onPress is called making selecting an option not working.
    // Check `'target' in event` because the native type-checking project uses a FocusEvent declaration without `target`.
    if (!('target' in event) || !event.target || !('relatedTarget' in event) || !isHTMLElement(containerRef.current) || !isHTMLElement(event.relatedTarget)) {
        return false;
    }

    return containerRef.current.contains(event.relatedTarget);
};

export default isCurrentTargetInsideContainer;
