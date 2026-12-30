import type {ReactNode} from 'react';

type FeatureTrainingProps = {
    /** Called when the user confirms the tutorial. `willShowAgain` reflects the DismissOption checkbox (true by default). */
    onConfirm?: (willShowAgain: boolean) => void;

    /** Called when the DismissOption checkbox is toggled */
    onWillShowAgainChange?: (willShowAgain: boolean) => void;

    /** Whether the content should render inside a ScrollView (auto-enabled in landscape) */
    shouldUseScrollView?: boolean;

    /** Modal content width on medium-or-larger screens */
    width?: number;

    /** Composed content — Illustration, Body, DismissOption, HelpButton, ConfirmButton, etc. */
    children?: ReactNode;
};

export default FeatureTrainingProps;
