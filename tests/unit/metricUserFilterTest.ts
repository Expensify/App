import {processBeforeSendMetric} from '@libs/telemetry/middlewares';

import type {Metric} from '@sentry/core';

function buildMetric(email: string): Metric {
    return {
        name: 'ui.frame_drops.frame_delay',
        value: 10,
        type: 'distribution',
        // eslint-disable-next-line @typescript-eslint/naming-convention -- Sentry attribute names
        attributes: {'user.id': '123', 'user.email': email, 'user.name': 'name', platform: 'ios'},
    };
}

describe('metricUserFilter', () => {
    it('removes the user attributes and keeps the others', () => {
        expect(processBeforeSendMetric(buildMetric('user@gmail.com'))?.attributes).toEqual({platform: 'ios'});
    });

    it('drops metrics from QA accounts', () => {
        expect(processBeforeSendMetric(buildMetric('tester@applauseauto.com'))).toBeNull();
    });

    it('keeps metrics from the applause tester account', () => {
        expect(processBeforeSendMetric(buildMetric('applausetester@applause.expensifail.com'))).not.toBeNull();
    });
});
