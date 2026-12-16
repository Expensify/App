/* eslint-disable @typescript-eslint/consistent-type-definitions */
declare module 'react-native' {
    interface PressableStateCallbackType {
        readonly isScreenReaderActive: boolean;
        readonly isDisabled: boolean;
    }

    namespace Animated {
        interface AnimatedInterpolation<OutputT extends number | string> extends AnimatedWithChildren {
            interpolate<T extends number | string = OutputT>(config: Omit<InterpolationConfigType, 'outputRange'> & {outputRange: T[]}): AnimatedInterpolation<T>;
            // eslint-disable-next-line @typescript-eslint/naming-convention
            __getValue: () => OutputT;
        }
    }

    interface TextInputProps {
        /** Converts pasted HTML before the native input commits it. Absent means the platform paste stays unchanged. */
        transformPastedHTML?: (html: string, plainText: string) => string | Promise<string>;
    }
}

export {};
