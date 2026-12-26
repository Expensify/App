import type {Account} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

const isActingAsDelegateSelector = (account: OnyxEntry<Account>) => !!account?.delegatedAccess?.delegate;

const delegateEmailSelector = (account: OnyxEntry<Account>) => account?.delegatedAccess?.delegate ?? '';

const isUserValidatedSelector = (account: OnyxEntry<Account>) => account?.validated;

const primaryLoginSelector = (account: OnyxEntry<Account>) => account?.primaryLogin;

const delegatesSelector = (account: OnyxEntry<Account>) => account?.delegatedAccess;

const canSwitchAccountsSelector = (account: OnyxEntry<Account>) => (account?.delegatedAccess?.delegators?.length ?? 0) > 0 || !!account?.delegatedAccess?.delegate;

const requiresTwoFactorAuthSelector = (data: OnyxEntry<Account>) => data?.requiresTwoFactorAuth;

const accountGuideDetailsSelector = (account: OnyxEntry<Account>) => account?.guideDetails;

const mfaCredentialIDsSelector = (data: OnyxEntry<Account>) => data?.multifactorAuthenticationPublicKeyIDs;

const isFromInternalDomainSelector = (account: OnyxEntry<Account>) => account?.isFromInternalDomain;

const isFromPublicDomainSelector = (account: OnyxEntry<Account>) => account?.isFromPublicDomain;

const canSupportLoginSelector = (account: OnyxEntry<Account>) => !!account?.canSupportLogin;

const isTravelOptedOutSelector = (account: OnyxEntry<Account>) => !!account?.isTravelOptedOut;

const canDowngradeSelector = (account: OnyxEntry<Account>) => !!account?.canDowngrade;

const codesAreCopiedSelector = (account: OnyxEntry<Account>) => !!account?.codesAreCopied;

export {
    isActingAsDelegateSelector,
    canSwitchAccountsSelector,
    delegateEmailSelector,
    isUserValidatedSelector,
    primaryLoginSelector,
    delegatesSelector,
    requiresTwoFactorAuthSelector,
    accountGuideDetailsSelector,
    mfaCredentialIDsSelector,
    isFromInternalDomainSelector,
    isFromPublicDomainSelector,
    canDowngradeSelector,
    canSupportLoginSelector,
    isTravelOptedOutSelector,
    codesAreCopiedSelector,
};
