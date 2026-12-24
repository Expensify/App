type CardAuthenticationViewProps = {
    /** Called when the iframe reports the 3DS challenge finished, regardless of outcome: the message carries no success/failure flag. */
    onAuthenticationComplete: () => void;

    /** Called after onAuthenticationComplete to close the surface owning this view. */
    onClose: () => void;
};

export default CardAuthenticationViewProps;
