import {getDomainBrickRoadIndicator, hasDomainAdminsErrors, hasDomainGroupsErrors, hasDomainMembersErrors} from '@libs/DomainUtils';

import type DOMAIN_TO_RHP from '@navigation/linkingConfig/RELATIONS/DOMAIN_TO_RHP';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Domain} from '@src/types/onyx';
import type DomainErrors from '@src/types/onyx/DomainErrors';
import type IconAsset from '@src/types/utils/IconAsset';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {OnyxEntry} from 'react-native-onyx';
import type {TupleToUnion, ValueOf} from 'type-fest';

const DOMAIN_MENU_ICON_NAMES = ['UserLock', 'UserShield', 'User', 'Users'] as const;

type DomainTopLevelScreens = keyof typeof DOMAIN_TO_RHP;

type DomainMenuItem = {
    /** Translation key used as the menu item label. */
    translationKey: TranslationPaths;

    /** Icon displayed next to the menu item label. */
    icon: IconAsset;

    /** Sentry label for the menu item */
    sentryLabel: SentryLabel;

    /** Route opened when the menu item is selected. */
    route: Route;

    /** Section indicator; errors take precedence over pending requests for the corresponding Domain section. */
    brickRoadIndicator?: ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS>;

    /** Screen used to determine whether the menu item is focused. */
    screenName: DomainTopLevelScreens;
};

type DomainMenuIconMap = Record<TupleToUnion<typeof DOMAIN_MENU_ICON_NAMES>, IconAsset>;

type GetDomainMenuItemsParams = {
    /** Account ID of the Domain whose routes are being built. */
    domainAccountID: number;

    /** Errors used to show indicators on the affected Domain sections. */
    domainErrors?: DomainErrors;

    /** Whether the domain has pending adminship requests awaiting review. */
    hasPendingAdminRequests?: boolean;

    /** Whether the domain has reviewable account merge requests awaiting approval, excluding ones with an in-flight denial. */
    hasPendingMergeRequests?: boolean;

    /** The domain itself, used to tell which adminship request errors still have a row to be dismissed from. */
    domain?: OnyxEntry<Domain>;

    /** IDs of this domain's still-reviewable merge requests, so a retryable denial failure marks the Members section */
    reviewableMergeRequestIDs?: string[];

    icons: DomainMenuIconMap;
};

/**
 * Menu order is significant because it controls the on-screen layout. Callers attach navigation actions so those actions can retain page-specific lifecycle handling.
 */
function getDomainMenuItems({
    domainAccountID,
    domainErrors,
    hasPendingAdminRequests,
    hasPendingMergeRequests,
    domain,
    reviewableMergeRequestIDs,
    icons,
}: GetDomainMenuItemsParams): DomainMenuItem[] {
    return [
        {
            translationKey: 'domain.domainMembers',
            sentryLabel: CONST.SENTRY_LABEL.DOMAIN.INITIAL.MEMBERS,
            icon: icons.User,
            route: ROUTES.DOMAIN_MEMBERS.getRoute(domainAccountID),
            screenName: SCREENS.DOMAIN.MEMBERS,
            brickRoadIndicator: getDomainBrickRoadIndicator(hasDomainMembersErrors(domainErrors, reviewableMergeRequestIDs), hasPendingMergeRequests),
        },
        {
            translationKey: 'domain.domainAdmins',
            sentryLabel: CONST.SENTRY_LABEL.DOMAIN.INITIAL.ADMINS,
            icon: icons.UserShield,
            route: ROUTES.DOMAIN_ADMINS.getRoute(domainAccountID),
            screenName: SCREENS.DOMAIN.ADMINS,
            brickRoadIndicator: getDomainBrickRoadIndicator(hasDomainAdminsErrors(domainErrors, domain), hasPendingAdminRequests),
        },
        {
            translationKey: 'domain.groups.title',
            sentryLabel: CONST.SENTRY_LABEL.DOMAIN.INITIAL.GROUPS,
            icon: icons.Users,
            route: ROUTES.DOMAIN_GROUPS.getRoute(domainAccountID),
            screenName: SCREENS.DOMAIN.GROUPS,
            brickRoadIndicator: hasDomainGroupsErrors(domainErrors) ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
        },
        {
            translationKey: 'domain.saml',
            sentryLabel: CONST.SENTRY_LABEL.DOMAIN.INITIAL.SAML,
            icon: icons.UserLock,
            route: ROUTES.DOMAIN_SAML.getRoute(domainAccountID),
            screenName: SCREENS.DOMAIN.SAML,
        },
    ];
}

export default getDomainMenuItems;
export {DOMAIN_MENU_ICON_NAMES};
export type {DomainMenuIconMap};
