/** This provider tells the screens of a bottom tab whether the tab is the selected one. It is rendered in the tab's screen layout, where the navigation state is the bottom tab navigator's. */
import useKeyboardState from '@hooks/useKeyboardState';

import type {ReactNode} from 'react';

import {useNavigationState} from '@react-navigation/native';
import React, {useState} from 'react';

import SelectedTabContext from './SelectedTabContext';

type SelectedTabProviderProps = {
    /** Key of the tab's own route in the bottom tab navigator */
    tabRouteKey: string;

    children: ReactNode;
};

function SelectedTabProvider({tabRouteKey, children}: SelectedTabProviderProps) {
    const isSelected = useNavigationState((state) => state.routes.at(state.index)?.key === tabRouteKey);
    const {isKeyboardActive, keyboardHeight} = useKeyboardState();
    const isKeyboardClosed = !isKeyboardActive && keyboardHeight === 0;

    // A tab left while the keyboard is open or moving still counts as selected until the keyboard has closed, so its screens follow the keyboard down to no padding.
    // Otherwise they would keep the padding they had when the tab was left and show it for a frame when the tab is selected again.
    const [isLeftWithKeyboardOpen, setIsLeftWithKeyboardOpen] = useState(false);
    const [prevIsSelected, setPrevIsSelected] = useState(isSelected);
    if (isSelected !== prevIsSelected) {
        setPrevIsSelected(isSelected);
        setIsLeftWithKeyboardOpen(!isSelected && !isKeyboardClosed);
    } else if (isLeftWithKeyboardOpen && isKeyboardClosed) {
        setIsLeftWithKeyboardOpen(false);
    }

    return <SelectedTabContext.Provider value={isSelected || isLeftWithKeyboardOpen}>{children}</SelectedTabContext.Provider>;
}

export default SelectedTabProvider;
