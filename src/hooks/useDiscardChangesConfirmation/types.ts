import type {NavigationAction} from '@react-navigation/native';

type UseDiscardChangesConfirmationOptions = {
    /** Returns whether the screen has unsaved changes. The hook already gates on focus and an in-progress save, so this should report only real dirtiness. */
    getHasUnsavedChanges: () => boolean;
    onCancel?: () => void;
    onVisibilityChange?: (visible: boolean) => void;
    onConfirm?: () => void | Promise<void>;
    onTabSwitchDiscard?: () => void | Promise<void>;
    /**
     * When the user clicks outside the RHP and picks Discard, close the whole RHP instead of only the focused page.
     * Going back still closes only this page.
     */
    shouldCloseRHPOnDiscard?: boolean;

    /**
     * Use on the first screen of a multi-step flow. The screen keeps prompting while the flow's other steps are open on top of it,
     * so closing the RHP from any step asks first. Going back between steps never removes the first screen, so it doesn't prompt.
     * Call it from that screen itself, not from a screen nested in it such as a tab, since the checks use the stack the caller is in.
     * Code that closes the flow on purpose from a later step, such as a submit, must call `suppressFlowDiscardPrompt` first.
     * It also acts as `shouldCloseRHPOnDiscard`, so Discard after a click outside closes the whole flow.
     * By default it's built for expense flows: it tells a browser back or a replace that stays in the flow by the screen's `transactionID`.
     * Other flows pass `isNavigationInsideFlow`.
     */
    shouldPromptWhenUnfocused?: boolean;

    /** Tells whether a navigation keeps the user in the flow, for flows that aren't told apart by a `transactionID`. */
    isNavigationInsideFlow?: (action: NavigationAction) => boolean;
};

type DiscardChangesConfirmation = {
    /** Suppress the discard prompt during an intentional navigation (a save, or a redirect such as the billing restriction). Pass `false` to clear it if that navigation aborts without leaving. */
    suppressDiscardPrompt: (shouldSuppress?: boolean) => void;
};

export default UseDiscardChangesConfirmationOptions;
export type {DiscardChangesConfirmation};
