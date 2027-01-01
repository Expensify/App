// This wrapper augments React Native's StatusBar, so it must import the underlying component directly.
// eslint-disable-next-line no-restricted-imports
import {StatusBar as StatusBarRN} from 'react-native';

// StatusBar has no `setBackgroundColor`, so it is part of this wrapper's API and every platform file
// provides its own implementation.
type StatusBarExtended = typeof StatusBarRN & {
    getBackgroundColor(): string | null;
    setBackgroundColor(color: string, animated?: boolean): void;
};

export default StatusBarRN;
export type {StatusBarExtended};
