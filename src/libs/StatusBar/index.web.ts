// eslint-disable-next-line no-restricted-imports
import {StatusBar as StatusBarRN} from 'react-native';

import type StatusBarExtended from './types';

const StatusBar: StatusBarExtended = Object.assign(StatusBarRN, {
    getBackgroundColor: (): string | null => {
        const element = document.querySelector<HTMLMetaElement>('meta[name=theme-color]');

        if (!element?.content) {
            return null;
        }

        return element.content;
    },

    setBackgroundColor: (backgroundColor: string): void => {
        const element = document.querySelector<HTMLMetaElement>('meta[name=theme-color]');

        if (!element) {
            return;
        }

        element.content = backgroundColor;
    },
});

export default StatusBar;
