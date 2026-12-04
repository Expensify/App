/**
 * Helpers for detecting whether a path targets the join-workspace Concierge task onboarding screens.
 */
import {getSearchParamFromPath} from '@libs/Url';

import ROUTES from '@src/ROUTES';

const JOIN_WORKSPACE_TASK_PATHS = new Set<string>([
    ROUTES.ONBOARDING_WORK_EMAIL.route,
    ROUTES.ONBOARDING_WORK_EMAIL_VALIDATION.route,
    ROUTES.ONBOARDING_PRIVATE_DOMAIN.route,
    ROUTES.ONBOARDING_WORKSPACES.route,
]);

function getPathname(path: string) {
    return path.replace(/^\//, '').split(/[?#]/, 1).at(0) ?? '';
}

function hasJoinWorkspaceTaskParam(path: string) {
    return getSearchParamFromPath(path, 'isJoinWorkspaceTask') === 'true';
}

function isJoinWorkspaceTaskPath(path: string) {
    return JOIN_WORKSPACE_TASK_PATHS.has(getPathname(path)) && hasJoinWorkspaceTaskParam(path);
}

function isOnboardingPath(path: string) {
    const pathname = getPathname(path);
    return pathname === ROUTES.ONBOARDING_ROOT.route || pathname.startsWith(`${ROUTES.ONBOARDING_ROOT.route}/`);
}

/**
 * Guided onboarding pages are the ones useOnboardingFlowRouter can resume. The Test Drive demo and the join-workspace task
 * also live under onboarding/, but users reach them outside of guided onboarding.
 */
function isGuidedOnboardingPath(path: string) {
    return isOnboardingPath(path) && !hasJoinWorkspaceTaskParam(path) && getPathname(path) !== ROUTES.TEST_DRIVE_DEMO_ROOT;
}

export {hasJoinWorkspaceTaskParam, isGuidedOnboardingPath, isOnboardingPath};
export default isJoinWorkspaceTaskPath;
