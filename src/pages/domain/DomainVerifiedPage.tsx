import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';

import BaseDomainVerifiedPage from './BaseDomainVerifiedPage';

type DomainVerifiedScreen = typeof SCREENS.DOMAIN.SAML_VERIFIED | typeof SCREENS.DOMAIN.MEMBERS_VERIFIED | typeof SCREENS.DOMAIN.GROUPS_VERIFIED;

type DomainVerifiedPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, DomainVerifiedScreen>;

const REDIRECT_ROUTES: Record<DomainVerifiedScreen, (domainAccountID: number) => Route> = {
    [SCREENS.DOMAIN.SAML_VERIFIED]: ROUTES.DOMAIN_SAML_VERIFY.getRoute,
    [SCREENS.DOMAIN.MEMBERS_VERIFIED]: ROUTES.DOMAIN_MEMBERS_VERIFY.getRoute,
    [SCREENS.DOMAIN.GROUPS_VERIFIED]: ROUTES.DOMAIN_GROUPS_VERIFY.getRoute,
};

const CONFIRM_ROUTES: Record<DomainVerifiedScreen, (domainAccountID: number) => Route> = {
    [SCREENS.DOMAIN.SAML_VERIFIED]: ROUTES.DOMAIN_SAML.getRoute,
    [SCREENS.DOMAIN.MEMBERS_VERIFIED]: ROUTES.DOMAIN_MEMBERS.getRoute,
    [SCREENS.DOMAIN.GROUPS_VERIFIED]: ROUTES.DOMAIN_GROUPS.getRoute,
};

const CONFIRM_SENTRY_LABELS: Record<DomainVerifiedScreen, SentryLabel> = {
    [SCREENS.DOMAIN.SAML_VERIFIED]: CONST.SENTRY_LABEL.DOMAIN.VERIFIED_CONFIRM.SAML,
    [SCREENS.DOMAIN.MEMBERS_VERIFIED]: CONST.SENTRY_LABEL.DOMAIN.VERIFIED_CONFIRM.MEMBERS,
    [SCREENS.DOMAIN.GROUPS_VERIFIED]: CONST.SENTRY_LABEL.DOMAIN.VERIFIED_CONFIRM.GROUPS,
};

function DomainVerifiedPage({route}: DomainVerifiedPageProps) {
    const {domainAccountID} = route.params;

    return (
        <BaseDomainVerifiedPage
            domainAccountID={domainAccountID}
            redirectTo={REDIRECT_ROUTES[route.name](domainAccountID)}
            confirmDestination={CONFIRM_ROUTES[route.name](domainAccountID)}
            confirmSentryLabel={CONFIRM_SENTRY_LABELS[route.name]}
        />
    );
}

export default DomainVerifiedPage;
