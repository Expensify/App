import ONYXKEYS from '@src/ONYXKEYS';

import {emailSelector} from '@selectors/Session';

import useOnyx from './useOnyx';

function getPrimaryContactMethod(primaryLogin: string | undefined, sessionEmail: string | undefined): string {
    // primaryLogin is sometimes stored as an empty string rather than being absent, so treat it as missing and fall back to the session email.
    return primaryLogin || sessionEmail || '';
}

function usePrimaryContactMethod(): string {
    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const [sessionEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    return getPrimaryContactMethod(account?.primaryLogin, sessionEmail);
}

export {getPrimaryContactMethod};
export default usePrimaryContactMethod;
