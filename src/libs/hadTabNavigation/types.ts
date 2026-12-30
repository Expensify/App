/** True when the user is keyboard-navigating; false when typing or using a mouse. Always false on native. */
type GetHadTabNavigation = () => boolean;

type MarkHadTabNavigation = () => void;

type SetupHadTabNavigation = () => void;

type TeardownHadTabNavigation = () => void;

type ResetForTests = () => void;

export type {GetHadTabNavigation, MarkHadTabNavigation, ResetForTests, SetupHadTabNavigation, TeardownHadTabNavigation};
