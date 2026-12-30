/** Accounts for the screen area below an inset modal window, which the keyboard height already includes. */
type ModalBottomInsetParams = {
    /** Height of the safe-area frame (useWindowDimensions) */
    frameHeight: number;

    /** Height of the window the modal is laid out in (Dimensions.get('window')) */
    windowHeight: number;

    safeAreaPaddingTop: number;
    safeAreaPaddingBottom: number;
};

function getModalBottomInset({frameHeight, windowHeight, safeAreaPaddingTop, safeAreaPaddingBottom}: ModalBottomInsetParams): number {
    'worklet';

    return Math.min(Math.max(frameHeight - windowHeight - safeAreaPaddingTop, 0), safeAreaPaddingBottom);
}

export default getModalBottomInset;
export type {ModalBottomInsetParams};
