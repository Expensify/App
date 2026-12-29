import type {PermissionStatus} from 'react-native-permissions';

import {RESULTS} from 'react-native-permissions';

// A failed permission query is not a grant. Let the browser enforce consent when the user submits instead.
function shouldReadLocationDirectly(status: PermissionStatus): boolean {
    return status === RESULTS.UNAVAILABLE && typeof navigator !== 'undefined' && typeof navigator.geolocation?.getCurrentPosition === 'function';
}

export default shouldReadLocationDirectly;
