import {getSpan, startSpan} from '@libs/telemetry/activeSpans';

import CONST from '@src/CONST';

import type {AppStart} from './types';

const isSentryAppStartEnabled: AppStart['isSentryAppStartEnabled'] = false;

const startAppStart: AppStart['startAppStart'] = ({startTime, addStages}) => {
    const span = startSpan(CONST.TELEMETRY.SPAN_APP_STARTUP, {
        name: CONST.TELEMETRY.SPAN_APP_STARTUP,
        op: CONST.TELEMETRY.SPAN_APP_STARTUP,
        startTime,
    });
    if (span) {
        addStages(span);
    }
};

const extendAppStart: AppStart['extendAppStart'] = () => {};

const getAppStartSpan: AppStart['getAppStartSpan'] = () => getSpan(CONST.TELEMETRY.SPAN_APP_STARTUP);

const finishAppStart: AppStart['finishAppStart'] = () => {};

export {isSentryAppStartEnabled, startAppStart, extendAppStart, getAppStartSpan, finishAppStart};
