type GoogleSignInProps = {
    /** Whether the button is rendered for the desktop flow. Web only. */
    isDesktopFlow?: boolean;

    /** Called when the button is pressed. iOS and Android only: on web, Google's script renders the button and handles the press. */
    onPress?: () => void;

    /** Called when the pointer goes down on the button. Web only. */
    onPointerDown?: () => void;
};

type GoogleError = Error & {
    code?: string;
};

export type {GoogleError, GoogleSignInProps};
