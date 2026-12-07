import CONST from '@src/CONST';

import type {TransactionEvent} from '@sentry/core';

import type {TelemetryBeforeSend} from './index';

function isQAEmail(email: unknown): boolean {
    const lowerEmail = typeof email === 'string' ? email.toLowerCase() : '';
    return lowerEmail !== 'applausetester@applause.expensifail.com' && (lowerEmail.endsWith(CONST.EMAIL.QA_DOMAIN) || lowerEmail.endsWith('applauseauto.com'));
}

const emailDomainFilter: TelemetryBeforeSend = (event: TransactionEvent): TransactionEvent | null => {
    if (isQAEmail(event.user?.email)) {
        return null;
    }

    return event;
};

export {isQAEmail};
export default emailDomainFilter;
