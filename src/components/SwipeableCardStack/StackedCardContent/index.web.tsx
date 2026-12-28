/**
 * The content of a stacked card. react-native-web ignores the accessibility props the card sets for native, so on web the
 * content of the card behind is made inert, which takes it out of the tab order and the screen reader.
 */
import AlwaysPaintedView from '@components/AlwaysPaintedView';

import React from 'react';

import type StackedCardContentProps from './types';

function StackedCardContent({inert, children}: StackedCardContentProps) {
    return <AlwaysPaintedView inert={inert}>{children}</AlwaysPaintedView>;
}

export default StackedCardContent;
