import {useInitialURLState} from '@components/InitialURLContextProvider';

import getCurrentUrl from '@libs/Navigation/currentUrl';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';

import {useEffect, useRef} from 'react';
import {Platform} from 'react-native';

import {endSpan, startSpan} from './activeSpans';

export default function useAbsentPageSpan() {
    const {initialURL} = useInitialURLState();
    const hasCreatedSpan = useRef(false);

    useEffect(() => {
        if (hasCreatedSpan.current) {
            return;
        }

        let isDeeplink = false;
        let currentUrl = '';

        if (Platform.OS === 'web') {
            currentUrl = getCurrentUrl();
            isDeeplink = currentUrl === initialURL;
        } else {
            isDeeplink = !!initialURL;
            currentUrl = Navigation.getActiveRoute() || '';
        }

        const NAVIGATION_SOURCE = isDeeplink ? 'deeplink' : 'button';

        startSpan(CONST.TELEMETRY.SPAN_NOT_FOUND_PAGE, {
            name: CONST.TELEMETRY.SPAN_NOT_FOUND_PAGE,
            op: CONST.TELEMETRY.SPAN_NOT_FOUND_PAGE,
            attributes: {
                url: currentUrl,
                navigationSource: NAVIGATION_SOURCE,
            },
        });

        endSpan(CONST.TELEMETRY.SPAN_NOT_FOUND_PAGE);
        hasCreatedSpan.current = true;
    }, [initialURL]);
}
