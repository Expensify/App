type FeatureTrainingStateValue = {
    /** Whether the "don't show me this again" option is currently unchecked (i.e. modal will show again) */
    willShowAgain: boolean;
};

type FeatureTrainingActionsValue = {
    /** Toggles the "don't show again" state */
    toggleWillShowAgain: () => void;

    /** Fires the consumer's onConfirm callback with the current willShowAgain value */
    handleConfirm: () => void;
};

export type {FeatureTrainingStateValue, FeatureTrainingActionsValue};
