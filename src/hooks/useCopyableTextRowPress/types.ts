type MarkCopyableTextMouseDownOptions = {
    shouldSuppressNextPress?: boolean;
};

type HandleCopyableTextRowPressOptions = {
    shouldCheck?: boolean;
};

type HandleCopyableTextRowPressInOptions = {
    shouldEnableTextSelection?: boolean;
    shouldBlockSelection?: boolean;
};

type UseCopyableTextRowPressOptions = {
    shouldTrackTouchStart?: boolean;
};

type IsPressStartOnCopyableText = (event: unknown) => boolean;

type CopyableTextRowPress = {
    didTouchStartOnCopyableText: boolean;
    handleCopyableTextRowPress: (onPress: () => void, options?: HandleCopyableTextRowPressOptions) => void;
    handleCopyableTextRowPressIn: (options?: HandleCopyableTextRowPressInOptions) => void;
    isPressStartOnCopyableText: (event: unknown, shouldCheck?: boolean) => boolean;
    markMouseDownOnCopyableText: (target: EventTarget | null | undefined, shouldCheck?: boolean, options?: MarkCopyableTextMouseDownOptions) => boolean;
    markTouchStartOnCopyableText: (event: unknown, shouldCheck?: boolean) => boolean;
    shouldSuppressCopyableTextRowFocus: () => boolean;
    shouldSuppressCopyableTextRowLongPress: (shouldCheck?: boolean) => boolean;
    shouldSuppressCopyableTextRowPress: (shouldCheck?: boolean) => boolean;
};

type UseCopyableTextRowPress = (options?: UseCopyableTextRowPressOptions) => CopyableTextRowPress;

export type {
    CopyableTextRowPress,
    HandleCopyableTextRowPressInOptions,
    HandleCopyableTextRowPressOptions,
    IsPressStartOnCopyableText,
    MarkCopyableTextMouseDownOptions,
    UseCopyableTextRowPress,
};
