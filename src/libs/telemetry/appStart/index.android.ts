import CONST from '@src/CONST';

/**
 * On Android the React host is preheated before NewDot is on screen, so AppState still reports "background" while telemetry
 * is set up and startSpan would skip ManualAppStartup. Sentry's native SDK already records when the app started and whether
 * the user launched it, so we extend its app start until the splash screen hides. The addManualAppStartupSpan middleware
 * then adds ManualAppStartup with the same times.
 */
import * as Sentry from '@sentry/react-native';

import type {AppStart, StartAppStartParams} from './types';

let addPendingStages: StartAppStartParams['addStages'] | undefined;

const isSentryAppStartEnabled: AppStart['isSentryAppStartEnabled'] = true;

const startAppStart: AppStart['startAppStart'] = ({addStages}) => {
    addPendingStages = addStages;
};

const getAppStartSpan: AppStart['getAppStartSpan'] = () => {
    const span = Sentry.getExtendedAppStartSpan();
    // Without an extension Sentry returns a span that records nothing, and its children would be lost too.
    return span.isRecording() ? span : undefined;
};

// Sentry's docs call this right after init, but the SDK resets the extension when AppRegistry.runApplication runs.
// A layout effect of the root component runs after that and before Sentry sends the app start.
const extendAppStart: AppStart['extendAppStart'] = () => {
    Sentry.extendAppStart();
    const span = getAppStartSpan();
    if (span) {
        addPendingStages?.(span);
    }
    addPendingStages = undefined;
};

const markAppStartAsClassicTransition: AppStart['markAppStartAsClassicTransition'] = () => {
    getAppStartSpan()?.setAttribute(CONST.TELEMETRY.ATTRIBUTE_IS_CLASSIC_TRANSITION, true);
};

const finishAppStart: AppStart['finishAppStart'] = () => {
    Sentry.finishExtendedAppStart();
};

export {isSentryAppStartEnabled, startAppStart, extendAppStart, markAppStartAsClassicTransition, getAppStartSpan, finishAppStart};
