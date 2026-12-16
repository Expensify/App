/**
 * Decides from the window's layout whether a bottom docked modal shows as a card instead of a sheet. It is a plain function
 * so the modal styles in ModalStyleUtils and useShouldShowBottomDockedModalAsCard share it.
 */
import variables from '@styles/variables';

type WindowLayout = {
    windowWidth: number;
    windowHeight: number;

    /** Whether the layout is the small screen width one, from useResponsiveLayout. It always is on native. */
    isSmallScreenWidth: boolean;

    /** Whether a phone is held sideways, from useResponsiveLayout */
    isInLandscapeMode: boolean;
};

/**
 * Whether a bottom docked modal is shown as a card in the middle of the window instead of a sheet across it.
 *
 * A tablet or an unfolded foldable phone is the only small screen width device whose window is wider than the mobile
 * breakpoint outside landscape mode. Held sideways, a sheet across its whole window would be too wide to read, so it
 * becomes a card in the middle of the window that still rises from the bottom edge, as iOS shows sheets on an iPad.
 * Held upright, the window is narrow enough for the sheet to span it, as it does on a phone.
 */
function shouldShowBottomDockedModalAsCard({windowWidth, windowHeight, isSmallScreenWidth, isInLandscapeMode}: WindowLayout): boolean {
    return isSmallScreenWidth && !isInLandscapeMode && windowWidth > variables.mobileResponsiveWidthBreakpoint && windowWidth > windowHeight;
}

export default shouldShowBottomDockedModalAsCard;
