/**
 * A wrapper View component allowing us to register a container element for a FocusTrap
 */
import isHTMLElement from '@libs/isHTMLElement';

import React from 'react';
import {View} from 'react-native';

import type FocusTrapContainerElementProps from './FocusTrapContainerElementProps';

function FocusTrapContainerElement({onContainerElementChanged, ref, ...props}: FocusTrapContainerElementProps) {
    return (
        <View
            ref={(node) => {
                const r = ref;
                if (typeof r === 'function') {
                    r(node);
                } else if (r) {
                    r.current = node;
                }
                onContainerElementChanged?.(isHTMLElement(node) ? node : null);
            }}
            {...props}
        />
    );
}

export default FocusTrapContainerElement;
