import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import RenderHTML from '@components/RenderHTML';

import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useRunWithPaymentCard from '@hooks/useRunWithPaymentCard';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLatestError} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';

import type {SettingsNavigatorParamList} from '@navigation/types';

import BaseDomainSettingsPage from '@pages/domain/BaseDomainSettingsPage';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {clearSetPrimaryContactError, clearToggleConsolidatedDomainBillingErrors, toggleConsolidatedDomainBilling} from '@userActions/Domain';
import {callIfAuthenticated, getLinkRouteIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {domainNameSelector, technicalContactSettingsSelector} from '@selectors/Domain';
import {authTokenTypeSelector} from '@selectors/Session';
import {Str} from 'expensify-common';
import React from 'react';
import {View} from 'react-native';

type DomainAdminsSettingsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.DOMAIN.ADMINS_SETTINGS>;

function DomainAdminsSettingsPage({route}: DomainAdminsSettingsPageProps) {
    const {domainAccountID} = route.params;

    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const {login: currentUserLogin} = useCurrentUserPersonalDetails();
    const {hasPaymentCard, canAddPaymentCard, runWithPaymentCard, showNoPaymentCardModal} = useRunWithPaymentCard();

    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const [domainPendingActions] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`);
    const [domainErrors] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`);
    const [technicalContactSettings] = useOnyx(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`, {
        selector: technicalContactSettingsSelector,
    });
    const [domainName] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {selector: domainNameSelector});

    const technicalContactEmail = technicalContactSettings?.technicalContactEmail;
    const isConsolidatedBillingOn = !!technicalContactSettings?.useTechnicalContactBillingCard;
    const isCurrentUserPrimaryContact = !!technicalContactEmail && Str.caseInsensitiveEquals(technicalContactEmail, currentUserLogin ?? '');
    const isPaymentCardUnavailable = !hasPaymentCard && !canAddPaymentCard;
    const billPayAddress = domainName ? `${domainName}${CONST.EMAIL.EXPENSIFY_CASH_EMAIL_DOMAIN}` : undefined;
    const primaryContactLabel = translate('domain.admins.primaryContact');
    const primaryContactDescription =
        !!domainName && !!billPayAddress
            ? translate('domain.admins.primaryContactDescription', {
                  domainName,
                  billPayAddress,
              })
            : undefined;
    const primaryContactRoute = ROUTES.DOMAIN_ADD_PRIMARY_CONTACT.getRoute(domainAccountID);

    // Consolidated billing charges the primary contact's card, so only they can turn it on.
    const isLocked = !!technicalContactEmail && !isConsolidatedBillingOn && !isCurrentUserPrimaryContact;
    const isLockedWithoutPaymentCard = isCurrentUserPrimaryContact && !isConsolidatedBillingOn && isPaymentCardUnavailable;

    const openPrimaryContactPage = () => {
        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }
        // While consolidated billing is on, taking over as primary contact charges the new contact's card.
        if (isConsolidatedBillingOn && !isCurrentUserPrimaryContact && isPaymentCardUnavailable) {
            showNoPaymentCardModal(CONST.DOMAIN.PAYMENT_CARD_FLOW.PRIMARY_CONTACT);
            return;
        }
        Navigation.navigate(primaryContactRoute);
    };

    return (
        <BaseDomainSettingsPage domainAccountID={domainAccountID}>
            <OfflineWithFeedback
                errorRowStyles={[styles.ph5]}
                pendingAction={domainPendingActions?.technicalContactEmail}
                errors={getLatestError(domainErrors?.technicalContactEmailErrors)}
                onClose={() => clearSetPrimaryContactError(domainAccountID)}
            >
                <MenuItem.Root
                    sentryLabel={CONST.SENTRY_LABEL.DOMAIN.ADMINS.PRIMARY_CONTACT}
                    accessibilityLabel={[primaryContactLabel, technicalContactEmail, primaryContactDescription].filter(Boolean).join(', ')}
                    onPress={callIfAuthenticated(openPrimaryContactPage, session)}
                    linkRoute={getLinkRouteIfAuthenticated(primaryContactRoute, session)}
                >
                    <MenuItemField.Row
                        name={primaryContactLabel}
                        value={technicalContactEmail}
                    >
                        <MenuItem.Chevron />
                    </MenuItemField.Row>
                    {!!primaryContactDescription && <MenuItem.HelpText message={primaryContactDescription} />}
                </MenuItem.Root>
            </OfflineWithFeedback>
            <ToggleSettingOptionRow
                wrapperStyle={[styles.mv3, styles.ph5]}
                switchAccessibilityLabel={translate('domain.admins.consolidatedDomainBilling')}
                switchSentryLabel={CONST.SENTRY_LABEL.DOMAIN.ADMINS.CONSOLIDATED_DOMAIN_BILLING_SWITCH}
                isActive={!!technicalContactSettings?.technicalContactEmail && !!technicalContactSettings?.useTechnicalContactBillingCard}
                disabled={!technicalContactEmail || isLocked || isLockedWithoutPaymentCard}
                disabledAction={
                    isLocked || isLockedWithoutPaymentCard
                        ? () => {
                              if (isLockedWithoutPaymentCard) {
                                  showNoPaymentCardModal(CONST.DOMAIN.PAYMENT_CARD_FLOW.CONSOLIDATED_BILLING);
                                  return;
                              }
                              showConfirmModal({
                                  title: translate('workspace.distanceRates.oopsNotSoFast'),
                                  prompt: translate('domain.admins.consolidatedDomainBillingLockedMessage'),
                                  confirmText: translate('common.buttonConfirm'),
                                  shouldShowCancelButton: false,
                              });
                          }
                        : undefined
                }
                onToggle={(value) => {
                    if (isAccountLocked) {
                        showLockedAccountModal();
                        return;
                    }
                    if (!domainName) {
                        return;
                    }
                    if (!value) {
                        toggleConsolidatedDomainBilling(domainAccountID, domainName, false);
                        return;
                    }
                    runWithPaymentCard(CONST.DOMAIN.PAYMENT_CARD_FLOW.CONSOLIDATED_BILLING, () => toggleConsolidatedDomainBilling(domainAccountID, domainName, true));
                }}
                title={translate('domain.admins.consolidatedDomainBilling')}
                subtitle={
                    <View style={[styles.flexRow, styles.renderHTML, styles.mt1]}>
                        <RenderHTML html={translate('domain.admins.consolidatedDomainBillingDescription', domainName ?? '')} />
                    </View>
                }
                shouldPlaceSubtitleBelowSwitch
                pendingAction={domainPendingActions?.useTechnicalContactBillingCard}
                errors={getLatestError(domainErrors?.useTechnicalContactBillingCardErrors)}
                onCloseError={() => clearToggleConsolidatedDomainBillingErrors(domainAccountID)}
            />
        </BaseDomainSettingsPage>
    );
}

DomainAdminsSettingsPage.displayName = 'DomainAdminsSettingsPage';

export default DomainAdminsSettingsPage;
