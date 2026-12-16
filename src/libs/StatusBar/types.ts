// eslint-disable-next-line no-restricted-imports
import {StatusBar as StatusBarRN} from 'react-native';

// StatusBar has no `setBackgroundColor`, so it is part of this wrapper's API and every platform file
// provides its own implementation.
type StatusBarExtended = typeof StatusBarRN & {
    getBackgroundColor(): string | null;
    setBackgroundColor(color: string, animated?: boolean): void;
};

const StatusBar: StatusBarExtended = Object.assign(StatusBarRN, {
    getBackgroundColor: (): string | null => null,
    setBackgroundColor: () => {},
});

export default StatusBar;
