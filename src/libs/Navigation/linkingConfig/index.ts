import {hasAuthToken} from '@libs/CurrentUserStore';
import getAdaptedStateFromPath from '@libs/Navigation/helpers/getAdaptedStateFromPath';
import getPathFromState from '@libs/Navigation/helpers/getPathFromState';
import isNativeShareLink from '@libs/Navigation/helpers/isNativeShareLink';
import {shouldParkNativeShare} from '@libs/Navigation/helpers/pendingNativeShare';
import type {RootNavigatorParamList} from '@libs/Navigation/types';

import type {LinkingOptions} from '@react-navigation/native';

import {config} from './config';
import isNativeAuthCallbackURL from './isNativeAuthCallbackURL';
import prefixes from './prefixes';
import subscribe from './subscribe';

const linkingConfig: LinkingOptions<RootNavigatorParamList> = {
    // Resolve the parser when called: circular navigation imports can leave it uninitialized while this config is created.
    getStateFromPath: (path, options) => getAdaptedStateFromPath(path, options),
    getPathFromState,
    prefixes,
    config,
    subscribe,
    // Native only: react-navigation reads `filter` in useLinking.native, not on web. There it covers both the
    // initial URL and later `url` events. Native auth callbacks belong to the sessions that opened them.
    // Routing them would land on NotFound and tear down the returning screen. The signed-out path goes
    // through openReportFromDeepLink instead, which has its own guard.
    // A native share that has to wait for onboarding is parked by openReportFromDeepLink, so it is not routed here (#101425).
    filter: (url) => !isNativeAuthCallbackURL(url) && !(isNativeShareLink(url) && shouldParkNativeShare(hasAuthToken())),
};

// eslint-disable-next-line import/prefer-default-export
export {linkingConfig};
