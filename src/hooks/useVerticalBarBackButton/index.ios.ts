/**
 * Moves the back button of a header into the vertical bar of a foldable iPhone, where UIKit keeps the back button of a
 * navigation bar: at the top, under the status items.
 */
import ModalContext from '@components/Modal/ModalContext';
import ModalVerticalBarContext from '@components/Modal/ModalVerticalBar/ModalVerticalBarContext';

import useHasVerticalBar from '@hooks/useHasVerticalBar';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useVerticalBarBackButtonAppearance from '@hooks/useVerticalBarBackButtonAppearance';

import {addVerticalBarBackButton} from '@libs/Navigation/verticalBarHost';

import {NavigationContext} from '@react-navigation/native';
import {useContext, useEffect, useEffectEvent, useId} from 'react';

import type UseVerticalBarBackButton from './types';

const useVerticalBarBackButton: UseVerticalBarBackButton = (goBack, shouldShowBackButton = true) => {
    // useNavigation() throws outside a navigator, and headers are rendered there too, so read the context, which is then empty.
    const screenNavigation = useContext(NavigationContext);
    const hasVerticalBar = useHasVerticalBar();
    const {accessibilityLabel, arrowImageName, tintColor} = useVerticalBarBackButtonAppearance();
    // A modal covers the screen and its bars, so a header in a modal puts its button in the modal's own bar. So does a
    // header in a modal screen with such a bar, like onboarding: a change to that screen's own bar would remount it.
    const modalVerticalBar = useContext(ModalVerticalBarContext);
    const isInModal = !useContext(ModalContext).default || !!modalVerticalBar;
    // The side panel is not a screen with a bar of its own, so a header in it keeps its button.
    const isInSidePanel = useIsInSidePanel();
    const hasBar = isInModal ? !!modalVerticalBar?.addBackButton : !!screenNavigation;
    const isInVerticalBar = shouldShowBackButton && hasVerticalBar && !isInSidePanel && hasBar;
    // The handler gets a new identity on most renders. Read through an effect event, a press runs the latest one
    // without the button being handed over again each time.
    const pressBackButton = useEffectEvent(goBack);
    // Keeps this header's place in a modal across re-adds.
    const headerID = useId();

    // Not useLayoutEffect: a covered screen is frozen and loses its layout effects, so the button would blink on return.
    useEffect(() => {
        if (!isInVerticalBar) {
            return;
        }
        if (isInModal) {
            return modalVerticalBar?.addBackButton?.(headerID, () => pressBackButton());
        }
        if (!screenNavigation) {
            return;
        }
        return addVerticalBarBackButton(screenNavigation, () => pressBackButton(), {accessibilityLabel, arrowImageName, tintColor});
    }, [isInVerticalBar, isInModal, modalVerticalBar, screenNavigation, headerID, accessibilityLabel, arrowImageName, tintColor]);

    return isInVerticalBar;
};

export default useVerticalBarBackButton;
