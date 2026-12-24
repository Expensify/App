import {ThemeStylesActionsContext, ThemeStylesStateContext, useThemeStylesActions, useThemeStylesState} from '@components/ThemeStylesContextProvider';

import useOnyx from '@hooks/useOnyx';
import useTheme from '@hooks/useTheme';
import useThemeIllustrations from '@hooks/useThemeIllustrations';

import ThemeContext from '@styles/theme/context/ThemeContext';
import ThemeIllustrationsContext from '@styles/theme/context/ThemeIllustrationsContext';

import ONYXKEYS from '@src/ONYXKEYS';

import {useNavigation, useRoute} from '@react-navigation/native';
import React, {useEffect, useLayoutEffect, useState} from 'react';
import {Freeze} from 'react-freeze';

import type FreezeWrapperProps from './types';

import getIsScreenBlurred from './getIsScreenBlurred';

function FreezeWrapper({children, freezeWhenInTabBackground = true, shouldStayUnfrozen = false}: FreezeWrapperProps) {
    const navigation = useNavigation();
    const currentRoute = useRoute();
    const [isAnyModalOpen] = useOnyx(ONYXKEYS.MODAL, {
        // A focused RHP screen is a visible modal too, but it is a route that closes on its own, so only modal components
        // hold back freezing. Otherwise a tab that mounts under an open RHP keeps rendering until the RHP closes.
        selector: (modal) => !!modal?.isModalComponentVisible || !!modal?.willAlertModalBecomeVisible,
    });

    const theme = useTheme();
    const themeStylesState = useThemeStylesState();
    const themeStylesActions = useThemeStylesActions();
    const themeIllustrations = useThemeIllustrations();

    const [isScreenBlurred, setIsScreenBlurred] = useState(false);
    const [freezed, setFreezed] = useState(false);

    useEffect(() => {
        const unsubscribe = navigation.addListener('state', (e) =>
            setIsScreenBlurred(
                getIsScreenBlurred(e.data.state, currentRoute.key, {
                    freezeWhenInTabBackground,
                }),
            ),
        );
        return () => unsubscribe();
    }, [currentRoute.key, freezeWhenInTabBackground, navigation]);

    // No navigation event has to follow the moment a screen stops staying unfrozen, e.g. a preloaded tab that finished
    // building while the user stays put, so re-read whether it is in the background right then.
    const [prevShouldStayUnfrozen, setPrevShouldStayUnfrozen] = useState(shouldStayUnfrozen);
    if (prevShouldStayUnfrozen !== shouldStayUnfrozen) {
        setPrevShouldStayUnfrozen(shouldStayUnfrozen);
        const state = navigation.getState();
        if (!shouldStayUnfrozen && state) {
            setIsScreenBlurred(
                getIsScreenBlurred(state, currentRoute.key, {
                    freezeWhenInTabBackground,
                }),
            );
        }
    }

    // Decouple the Suspense render task so it won't be interrupted by React's concurrent mode
    // and stuck in an infinite loop
    useLayoutEffect(() => {
        if (isScreenBlurred && isAnyModalOpen) {
            return;
        }
        setFreezed(isScreenBlurred && !shouldStayUnfrozen);
    }, [isAnyModalOpen, isScreenBlurred, shouldStayUnfrozen]);

    // A theme change made while the screen is frozen can fail to reach deep theme consumers, which keep stale colors after unfreezing.
    // Providing the theme again inside Freeze makes React propagate the new value to every consumer below once the tree unfreezes.
    return (
        <Freeze freeze={freezed}>
            <ThemeContext.Provider value={theme}>
                <ThemeStylesStateContext.Provider value={themeStylesState}>
                    <ThemeStylesActionsContext.Provider value={themeStylesActions}>
                        <ThemeIllustrationsContext.Provider value={themeIllustrations}>{children}</ThemeIllustrationsContext.Provider>
                    </ThemeStylesActionsContext.Provider>
                </ThemeStylesStateContext.Provider>
            </ThemeContext.Provider>
        </Freeze>
    );
}

export default FreezeWrapper;
