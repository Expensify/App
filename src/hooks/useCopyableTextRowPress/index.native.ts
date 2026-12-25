import type {CopyableTextRowPress, IsPressStartOnCopyableText, UseCopyableTextRowPress} from './types';

const isPressStartOnCopyableText: IsPressStartOnCopyableText = () => false;

const useCopyableTextRowPress: UseCopyableTextRowPress = () => {
    // Native does not expose browser selection APIs, so copyable text never suppresses row interactions here.
    const markMouseDownOnCopyableText: CopyableTextRowPress['markMouseDownOnCopyableText'] = () => false;
    const markTouchStartOnCopyableText: CopyableTextRowPress['markTouchStartOnCopyableText'] = () => false;
    const shouldSuppressCopyableTextRowPress: CopyableTextRowPress['shouldSuppressCopyableTextRowPress'] = () => false;
    const shouldSuppressCopyableTextRowLongPress: CopyableTextRowPress['shouldSuppressCopyableTextRowLongPress'] = () => false;
    const shouldSuppressCopyableTextRowFocus = () => false;
    const handleCopyableTextRowPress: CopyableTextRowPress['handleCopyableTextRowPress'] = (onPress) => onPress();
    const handleCopyableTextRowPressIn: CopyableTextRowPress['handleCopyableTextRowPressIn'] = () => {};

    return {
        didTouchStartOnCopyableText: false,
        handleCopyableTextRowPress,
        handleCopyableTextRowPressIn,
        isPressStartOnCopyableText,
        markMouseDownOnCopyableText,
        markTouchStartOnCopyableText,
        shouldSuppressCopyableTextRowFocus,
        shouldSuppressCopyableTextRowLongPress,
        shouldSuppressCopyableTextRowPress,
    };
};

export {isPressStartOnCopyableText};
export default useCopyableTextRowPress;
