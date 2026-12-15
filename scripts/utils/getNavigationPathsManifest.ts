import {APP_ONLY_NAVIGATION_PATHS} from '@libs/NavigationPaths';

/** Builds the content of `src/libs/navigationPaths.manifest.json`: the source and flags of every app-only pattern, which is all the experience router reads. */
function getNavigationPathsManifest() {
    return {
        appOnly: APP_ONLY_NAVIGATION_PATHS.map(({source, flags}) => ({source, flags})),
    };
}

export default getNavigationPathsManifest;
