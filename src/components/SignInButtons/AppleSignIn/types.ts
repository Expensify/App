type AppleSignInProps = {
    /** Whether the button is rendered for the desktop flow. Web only. */
    isDesktopFlow?: boolean;

    /** Called when the pointer goes down on the button. Web only. */
    onPointerDown?: () => void;

    /** Called when the button is pressed. iOS and Android only: on web, Apple's script renders the button and handles the press. */
    onPress?: () => void;
};

export default AppleSignInProps;
