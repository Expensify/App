import {getContactMethod} from '@libs/UserUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import useOnyxState from './useOnyxState';

function usePrimaryContactMethod(): string {
    return useOnyxState((state) => getContactMethod(state[ONYXKEYS.ACCOUNT]?.primaryLogin, state[ONYXKEYS.SESSION]?.email), {shouldUseLiveData: true});
}

export default usePrimaryContactMethod;
