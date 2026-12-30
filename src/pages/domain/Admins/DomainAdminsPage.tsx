import Button from '@components/Button';
import HeaderCentralPane from '@components/Header/composed/HeaderCentralPane';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import type {DomainAdminRequestRowData, DomainAdminRowData} from '@components/Tables/DomainAdminsTable';
import DomainAdminsTable from '@components/Tables/DomainAdminsTable';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDomainDocumentTitle from '@hooks/useDomainDocumentTitle';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {hasDomainAdminsSettingsErrors} from '@libs/DomainUtils';
import {getLatestError} from '@libs/ErrorUtils';
import {temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';

import Navigation from '@navigation/Navigation';
import type {PlatformStackScreenProps} from '@navigation/PlatformStackNavigation/types';
import type {DomainSplitNavigatorParamList} from '@navigation/types';

import DomainNotFoundPageWrapper from '@pages/domain/DomainNotFoundPageWrapper';

import {approveDomainAdminshipRequest, clearAdminError, clearAdminshipRequesterError, declineDomainAdminshipRequest} from '@userActions/Domain';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {PersonalDetails} from '@src/types/onyx';
import type * as OnyxCommon from '@src/types/onyx/OnyxCommon';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {
    adminAccountIDsSelector,
    adminPendingActionSelector,
    adminshipRequesterPendingActionSelector,
    domainNameSelector,
    pendingAdminRequesterAccountIDsSelector,
    technicalContactSettingsSelector,
} from '@selectors/Domain';
import React from 'react';
import {View} from 'react-native';

type DomainAdminsPageProps = PlatformStackScreenProps<DomainSplitNavigatorParamList, typeof SCREENS.DOMAIN.ADMINS>;

/** Whether a pending admin/requester row should still be shown, given its personal details, pending action, and errors. */
function shouldShowPendingRow(
    details: PersonalDetails | null | undefined,
    pendingAction: OnyxCommon.PendingAction | undefined,
    errors: OnyxCommon.Errors | undefined,
    isOffline: boolean,
): boolean {
    if (!details?.login && !details?.displayName) {
        return false;
    }

    const isPendingDelete = pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
    return isOffline || !isPendingDelete || !isEmptyObject(errors);
}

function DomainAdminsPage({route}: DomainAdminsPageProps) {
    const {domainAccountID} = route.params;
    const [domainName] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {selector: domainNameSelector});
    useDomainDocumentTitle(domainName, 'domain.domainAdmins');
    const {translate, formatPhoneNumber} = useLocalize();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const styles = useThemeStyles();
    const {pageGutter} = useLayoutSpacing();
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['Gear', 'Plus', 'DotIndicator']);

    const [adminAccountIDs] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {
        selector: adminAccountIDsSelector,
    });

    const [domainErrors] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`);

    const [domainPendingAction] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {
        selector: adminPendingActionSelector,
    });

    const [requesterAccountIDs] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {
        selector: pendingAdminRequesterAccountIDsSelector,
    });

    const [adminshipRequesterPendingAction] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {
        selector: adminshipRequesterPendingActionSelector,
    });

    const [personalDetails] = useAllPersonalDetails();
    const [technicalContactSettings] = useOnyx(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`, {
        selector: technicalContactSettingsSelector,
    });

    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const {isOffline} = useNetwork();
    const isAdmin = adminAccountIDs?.includes(currentUserAccountID);

    const technicalContactEmail = technicalContactSettings?.technicalContactEmail;

    const admins: DomainAdminRowData[] = (adminAccountIDs ?? [])
        .filter((accountID) => {
            const details = personalDetails?.[accountID];
            const pendingAction = domainPendingAction?.[accountID]?.pendingAction;
            const errors = domainErrors?.adminErrors?.[accountID]?.errors;

            return shouldShowPendingRow(details, pendingAction, errors, isOffline);
        })
        .map((accountID) => {
            const details = personalDetails?.[accountID];
            const login = details?.login ?? '';
            const errors = domainErrors?.adminErrors?.[accountID]?.errors;
            const pendingAction = domainPendingAction?.[accountID]?.pendingAction;
            const isPendingActionDelete = pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;

            return {
                keyForList: String(accountID),
                rowType: CONST.DOMAIN.ADMINS.ROW_TYPE.ADMIN,
                groupOrder: CONST.DOMAIN.ADMINS.GROUP_ORDER.ADMINS,
                accountID,
                name: temporaryGetDisplayNameOrDefault({passedPersonalDetails: details, translate, formatPhoneNumber}),
                email: formatPhoneNumber(login),
                isPrimaryContact: !!technicalContactEmail && !!login && technicalContactEmail === login,
                errors: getLatestError(errors),
                pendingAction,
                disabled: isPendingActionDelete || !!details?.isOptimisticPersonalDetail,
                action: () => Navigation.navigate(ROUTES.DOMAIN_ADMIN_DETAILS.getRoute(domainAccountID, accountID)),
                dismissError: () => clearAdminError(domainAccountID, accountID, !!details?.isOptimisticPersonalDetail),
            };
        });

    const requests: DomainAdminRequestRowData[] = isAdmin
        ? (requesterAccountIDs ?? []).reduce<DomainAdminRequestRowData[]>((acc, accountID) => {
              const details = personalDetails?.[accountID];
              const pendingAction = adminshipRequesterPendingAction?.[accountID]?.pendingAction;
              const errors = domainErrors?.adminshipRequesterErrors?.[accountID]?.errors;

              if (!shouldShowPendingRow(details, pendingAction, errors, isOffline)) {
                  return acc;
              }

              const login = details?.login ?? '';

              acc.push({
                  keyForList: `request-${accountID}`,
                  rowType: CONST.DOMAIN.ADMINS.ROW_TYPE.REQUEST,
                  groupOrder: CONST.DOMAIN.ADMINS.GROUP_ORDER.REQUESTS,
                  accountID,
                  name: temporaryGetDisplayNameOrDefault({passedPersonalDetails: details, translate, formatPhoneNumber}),
                  email: formatPhoneNumber(login),
                  canApprove: !!login,
                  // Only its buttons do something, not the row.
                  disabled: true,
                  errors: getLatestError(errors),
                  pendingAction,
                  approve: () => {
                      if (isAccountLocked) {
                          showLockedAccountModal();
                          return;
                      }
                      approveDomainAdminshipRequest(domainAccountID, accountID, login, domainName ?? '');
                  },
                  deny: () => {
                      if (isAccountLocked) {
                          showLockedAccountModal();
                          return;
                      }
                      declineDomainAdminshipRequest(domainAccountID, accountID);
                  },
                  dismissError: () => clearAdminshipRequesterError(domainAccountID, accountID),
              });

              return acc;
          }, [])
        : [];

    const hasSettingsErrors = hasDomainAdminsSettingsErrors(domainErrors);
    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine();

    const headerContent = isAdmin ? (
        <View style={[styles.flexRow, styles.gap2]}>
            <Button
                sentryLabel={CONST.SENTRY_LABEL.DOMAIN.ADMINS.ADD_ADMIN}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                onPress={() => {
                    if (isAccountLocked) {
                        showLockedAccountModal();
                        return;
                    }
                    Navigation.navigate(ROUTES.DOMAIN_ADD_ADMIN.getRoute(domainAccountID));
                }}
                innerStyles={[shouldDisplayButtonsInSeparateLine && styles.alignItemsCenter]}
                style={shouldDisplayButtonsInSeparateLine && [styles.flexGrow1, styles.mb3]}
            >
                <Button.Icon src={icons.Plus} />
                <Button.Text>{translate('domain.admins.addAdmin')}</Button.Text>
            </Button>
            <Button
                sentryLabel={CONST.SENTRY_LABEL.DOMAIN.ADMINS.SETTINGS}
                onPress={() => Navigation.navigate(ROUTES.DOMAIN_ADMINS_SETTINGS.getRoute(domainAccountID))}
                innerStyles={[shouldDisplayButtonsInSeparateLine && styles.alignItemsCenter]}
                style={shouldDisplayButtonsInSeparateLine && [styles.flexGrow0, styles.mb3]}
            >
                <Button.Icon
                    src={hasSettingsErrors ? icons.DotIndicator : icons.Gear}
                    fill={hasSettingsErrors ? theme.danger : undefined}
                    hoverFill={hasSettingsErrors ? theme.dangerHover : undefined}
                />
                <Button.Text>{translate('domain.common.settings')}</Button.Text>
            </Button>
        </View>
    ) : null;

    return (
        <DomainNotFoundPageWrapper domainAccountID={domainAccountID}>
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
                shouldShowOfflineIndicatorInWideScreen
                testID="DomainAdminsPage"
            >
                <HeaderCentralPane title={translate('domain.admins.title')}>{!shouldDisplayButtonsInSeparateLine && headerContent}</HeaderCentralPane>
                {shouldDisplayButtonsInSeparateLine && !!headerContent && <View style={pageGutter}>{headerContent}</View>}
                <DomainAdminsTable
                    domainAccountID={domainAccountID}
                    admins={admins}
                    requests={requests}
                />
            </ScreenWrapper>
        </DomainNotFoundPageWrapper>
    );
}

DomainAdminsPage.displayName = 'DomainAdminsPage';

export default DomainAdminsPage;
