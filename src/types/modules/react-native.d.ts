/* eslint-disable @typescript-eslint/consistent-type-definitions */
declare module 'react-native' {
    interface PressableStateCallbackType {
        readonly isScreenReaderActive: boolean;
        readonly isDisabled: boolean;
    }

    interface TextInputProps {
        /** Converts pasted HTML before the native input commits it. Absent means the platform paste stays unchanged. */
        transformPastedHTML?: (html: string, plainText: string) => string | Promise<string>;
    }
}

export {};
