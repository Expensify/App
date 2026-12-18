import React from 'react';

import type ViolationFixProps from './types';

import useViolationMessages from './useViolationMessages';
import ViolationMessageList from './ViolationMessageList';

/** A violation the card can't fix in place: one only an admin can resolve, or one the user fixes from the expense itself. */
function MessageFix({fix, data}: ViolationFixProps) {
    const messages = useViolationMessages(fix.violations, data);
    return <ViolationMessageList messages={messages} />;
}

export default MessageFix;
