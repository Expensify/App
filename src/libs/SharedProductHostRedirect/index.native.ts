/**
 * Native apps don't run on a web host, so there is nothing to move.
 */
import type {RedirectToSharedProductHost, ShouldRedirectToSharedProductHost} from './types';

const shouldRedirectToSharedProductHost: ShouldRedirectToSharedProductHost = () => false;

const redirectToSharedProductHost: RedirectToSharedProductHost = () => Promise.resolve(false);

export {shouldRedirectToSharedProductHost, redirectToSharedProductHost};
