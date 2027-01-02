import type WindowDimensions from '@hooks/useWindowDimensions/types';

import type {RefObject} from 'react';

/** Width-based breakpoints saved with the lock, used to detect a rotation while in fullscreen. */
type LockedResponsiveLayoutResults = {
    isSmallScreenWidth: boolean;
    isExtraSmallScreenHeight: boolean;
    isExtraSmallScreenWidth: boolean;
    isMediumScreenWidth: boolean;
    isLargeScreenWidth: boolean;
    isSmallScreen: boolean;
};

type ResponsiveLayoutProperties = WindowDimensions & {
    responsiveLayoutResults: LockedResponsiveLayoutResults;
};

type FullScreenStateContextType = {
    /** Whether the application is currently in fullscreen mode. */
    isFullScreen: boolean;

    /** Ref that always reflects the current fullscreen state without triggering re-renders. */
    isFullScreenRef: RefObject<boolean>;

    /** Window dimensions saved before entering fullscreen mode. */
    lockedWindowDimensionsRef: RefObject<ResponsiveLayoutProperties | null>;
};

type FullScreenActionsContextType = {
    /** Sets the locked window dimensions. */
    lockWindowDimensions: (newResponsiveLayoutResult: ResponsiveLayoutProperties) => void;

    /** Clears the locked window dimensions. */
    unlockWindowDimensions: () => void;

    /** Updates fullscreen state. */
    setIsFullScreen: (next: boolean) => void;
};

export type {LockedResponsiveLayoutResults, ResponsiveLayoutProperties, FullScreenStateContextType, FullScreenActionsContextType};
