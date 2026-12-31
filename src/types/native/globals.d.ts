/**
 * Runtime globals that React Native provides on iOS and Android but doesn't type, so the native program can use them
 * without the DOM lib. Only a small part of each API is declared, so anything else from the web versions of these APIs
 * stays a native type error on purpose.
 */

// These classes only declare the shape of runtime globals; there is no implementation to split into files.
/* eslint-disable max-classes-per-file */
import type {Pusher as MobilePusher} from '@pusher/pusher-websocket-react-native';

declare global {
    // React Native types `requestIdleCallback` and `cancelIdleCallback` with inline types; these names are what src/polyfills/requestIdleCallback uses.
    type IdleDeadline = {
        readonly didTimeout: boolean;
        timeRemaining: () => number;
    };

    type IdleRequestCallback = (deadline: IdleDeadline) => void;

    type IdleRequestOptions = {
        timeout?: number;
    };

    // Hermes also has `mark` and `measure`, but the App only reads the clock.
    // Declared with `var` so it's also a property of `globalThis`, which is what types `window.performance`.
    var performance: {
        now: () => number;
    };

    // The App only observes long tasks.
    class PerformanceObserver {
        static readonly supportedEntryTypes: readonly string[];

        constructor(callback: (list: {getEntries: () => Array<{readonly startTime: number; readonly duration: number}>}) => void);

        observe(options: {type: string}): void;

        disconnect(): void;
    }

    function queueMicrotask(callback: () => void): void;

    function atob(data: string): string;
    function btoa(data: string): string;

    class TextEncoder {
        readonly encoding: string;

        encode(input?: string): Uint8Array;
    }

    class TextDecoder {
        constructor(label?: string, options?: {fatal?: boolean; ignoreBOM?: boolean});

        readonly encoding: string;

        decode(input?: ArrayBuffer | ArrayBufferView, options?: {stream?: boolean}): string;
    }

    // On native, `window` is the global object itself and has no `document`, so only the debug fields the App sets are added.
    // Declared with `var` so it's also a property of `globalThis`, as it is at runtime.
    var window: typeof globalThis & {
        getPusherInstance?: () => MobilePusher | null;
    };

    // React Native sets `navigator` to `{product: 'ReactNative'}` and nothing else.
    // Declared with `var` so it's also a property of `globalThis`, which is what types `window.navigator`.
    var navigator: {
        readonly product: 'ReactNative';
    };
}

export {};
