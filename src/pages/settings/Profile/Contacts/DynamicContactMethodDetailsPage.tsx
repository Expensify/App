import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import ErrorMessageRow from '@components/ErrorMessageRow';
import FullscreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import Header from '@components/Header';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';
import ValidateCodeActionForm from '@components/ValidateCodeActionForm';
import type {ValidateCodeFormHandle} from '@components/ValidateCodeActionModal/ValidateCodeForm/BaseValidateCodeForm';

import useConfirmRemoveContactMethod from '@hooks/useConfirmRemoveContactMethod';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePrevious from '@hooks/usePrevious';
import useThemeStyles from '@hooks/useThemeStyles';
import useUserSecurityGroup from '@hooks/useUserSecurityGroup';

import blurActiveElement from '@libs/Accessibility/blurActiveElement';
import {
    clearContactMethod,
    clearContactMethodErrors,
    clearUnvalidatedNewContactMethodAction,
    deleteContactMethod,
    requestContactMethodValidateCode,
    resetContactMethodValidateCodeSentState,
    validateSecondaryLogin,
} from '@libs/actions/User';
import {isMobileSafari} from '@libs/Browser';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import {getEarliestErrorField, getLatestErrorField} from '@libs/ErrorUtils';
import getPathWithoutDynamicSuffix from '@libs/Navigation/helpers/dynamicRoutesUtils/getPathWithoutDynamicSuffix';
import stripDynamicRouteSuffixFromPath from '@libs/Navigation/helpers/dynamicRoutesUtils/stripDynamicRouteSuffixFromPath';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {addSMSDomainIfPhoneNumber, isSMSSupportedPhoneNumber} from '@libs/PhoneNumber';
import {expensifyLoginsSelector, integrationServerLoginSelector} from '@libs/UserUtils';

import {close} from '@userActions/Modal';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Login} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import KeyboardUtils from '@src/utils/keyboard';

import type {OnyxEntry} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/native';
import {Str} from 'expensify-common';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import IntegrationServerLoginDetails from './IntegrationServerLoginDetails';

type DynamicContactMethodDetailsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.PROFILE.DYNAMIC_CONTACT_METHOD_DETAILS>;

function DynamicContactMethodDetailsPage({route}: DynamicContactMethodDetailsPageProps) {
    const contactMethod = useMemo(() => addSMSDomainIfPhoneNumber(route.params.contactMethod), [route.params.contactMethod]);
    const integrationServerLoginByContactMethodSelector = useMemo(() => integrationServerLoginSelector(contactMethod), [contactMethod]);
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {selector: expensifyLoginsSelector});
    const [integrationServerLogin] = useOnyx(ONYXKEYS.LOGINS, {selector: integrationServerLoginByContactMethodSelector});
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const {securityGroup} = useUserSecurityGroup();
    const [isLoadingReportData = true] = useOnyx(ONYXKEYS.IS_LOADING_REPORT_DATA);
    const [isValidateCodeFormVisible, setIsValidateCodeFormVisible] = useState(true);
    const {isActingAsDelegate} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();

    const {formatPhoneNumber, translate} = useLocalize();
    const isPhone = Str.isSMSLogin(contactMethod);
    const e164Phone = isPhone ? Str.removeSMSDomain(contactMethod) : '';
    const isWhatsAppSelector = useCallback((whatsAppPhones: OnyxEntry<Record<string, boolean>>) => (isPhone ? !!whatsAppPhones?.[e164Phone] : false), [isPhone, e164Phone]);
    const [isWhatsApp = false] = useOnyx(ONYXKEYS.NVP_WHATSAPP_PHONES, {selector: isWhatsAppSelector});
    const {isBetaEnabled} = usePermissions();
    // A phone added before the user joined the beta isn't connected yet, but still needs WhatsApp where SMS isn't supported
    const isWhatsAppRequired = isBetaEnabled(CONST.BETAS.SMS_CARD_ALERTS) && isPhone && !isSMSSupportedPhoneNumber(contactMethod);
    const themeStyles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['Star', 'Trashcan']);

    const validateCodeFormRef = useRef<ValidateCodeFormHandle>(null);
    // The contact methods list URL - i.e. the current URL with our own suffix stripped off.
    const listPath = useDynamicBackPath(DYNAMIC_ROUTES.CONTACT_METHOD_DETAILS.path);
    // The URL of the screen the contact methods list itself goes back to (e.g. settings/profile).
    // Threaded through to SETTINGS_CONTACT_METHOD_SET_DEFAULT_CONFIRM, which
    // still uses it to rebuild the contact methods list URL via DYNAMIC_ROUTES.CONTACT_METHODS.
    const backTo = getPathWithoutDynamicSuffix(listPath, DYNAMIC_ROUTES.CONTACT_METHODS.path) || ROUTES.SETTINGS_PROFILE.route;

    const loginDataRef = useRef<Login | undefined>(undefined);
    const loginData = useMemo(() => {
        loginDataRef.current = loginList?.[contactMethod];
        return loginList?.[contactMethod];
    }, [loginList, contactMethod]);

    const isDefaultContactMethod = useMemo(() => session?.email === loginData?.partnerUserID, [session?.email, loginData?.partnerUserID]);
    const validateLoginError = getEarliestErrorField(loginData, 'validateLogin');
    const prevPendingDeletedLogin = usePrevious(loginData?.pendingFields?.deletedLogin);

    /**
     * Navigate to the validateCode verification page before setting contact method as default
     */
    const navigateToSetDefaultConfirm = useCallback(() => {
        Navigation.navigate(ROUTES.SETTINGS_CONTACT_METHOD_SET_DEFAULT_CONFIRM.getRoute(contactMethod, backTo));
    }, [contactMethod, backTo]);

    // Restrict switching the default contact method if the user's domain security group restricts primary login switching.
    const isRestrictedDefaultContactMethodSwitch = !!securityGroup?.enableRestrictedPrimaryLogin;

    /**
     * Checks if the user is allowed to change their default contact method.
     *
     * This is allowed only if:
     * 1. The viewed contact method is NOT already their default contact method.
     * 2. The viewed contact method is validated.
     * 3. The user's domain security group does NOT restrict primary login switching.
     */
    const canChangeDefaultContactMethod = useMemo(() => {
        // Cannot set this contact method as default if:
        // 1. This contact method is already their default
        // 2. This contact method is not validated
        if (isDefaultContactMethod || !loginData?.validatedDate) {
            return false;
        }

        // If the domain restricts primary login switching,
        // the user is not allowed to change their default contact method.
        return !isRestrictedDefaultContactMethodSwitch;
    }, [isDefaultContactMethod, loginData?.validatedDate, isRestrictedDefaultContactMethodSwitch]);

    const prevValidatedDate = usePrevious(loginData?.validatedDate);
    const isFocused = useIsFocused();
    const [shouldNavigateOnFocus, setShouldNavigateOnFocus] = useState(false);

    // Read the path when navigating, the rendered listPath can still be the route of a screen just closed over this one
    const goBackToContactMethods = () => {
        Navigation.goBack(stripDynamicRouteSuffixFromPath(Navigation.getActiveRoute(), DYNAMIC_ROUTES.CONTACT_METHOD_DETAILS.path));
    };

    useEffect(() => {
        if (prevValidatedDate || !loginData?.validatedDate) {
            return;
        }

        if (isFocused) {
            // Navigate to methods page on successful validateCode verification.
            // The validatedDate property indicates successful validateCode verification.
            goBackToContactMethods();
        } else {
            // Set flag to navigate when screen regains focus
            setShouldNavigateOnFocus(true);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- Omitting `isFocused` since we don't want this effect to on focus transitions
    }, [prevValidatedDate, loginData?.validatedDate, isDefaultContactMethod]);

    // Handle navigation when screen regains focus and flag is set
    useEffect(() => {
        if (!isFocused || !shouldNavigateOnFocus) {
            return;
        }
        setShouldNavigateOnFocus(false);
        goBackToContactMethods();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- Only fire on focus transitions
    }, [isFocused]);

    useEffect(() => {
        setIsValidateCodeFormVisible(!loginData?.validatedDate);
    }, [loginData?.validatedDate, loginData?.errorFields?.addedLogin]);

    useEffect(() => {
        if (!loginData?.partnerUserID || loginData?.validatedDate || loginData?.pendingFields?.deletedLogin || prevPendingDeletedLogin) {
            return;
        }
        resetContactMethodValidateCodeSentState(contactMethod);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- The prevPendingDeletedLogin is a ref, so no need to add it to dependencies.
    }, [contactMethod, loginData?.partnerUserID, loginData?.validatedDate]);

    const confirmRemoveContactMethod = useConfirmRemoveContactMethod();

    /**
     * Toggle delete confirm modal visibility
     */
    const turnOnDeleteModal = useCallback(() => {
        const openDeleteModal = async () => {
            const isConfirmed = await confirmRemoveContactMethod();
            validateCodeFormRef.current?.focusLastSelected?.();
            if (!isConfirmed) {
                return;
            }

            deleteContactMethod(contactMethod, loginList ?? {});
            Navigation.goBack(listPath);
        };

        if (canUseTouchScreen()) {
            KeyboardUtils.dismiss({
                afterTransition: () => {
                    openDeleteModal();
                },
            });
            return;
        }

        openDeleteModal();
    }, [contactMethod, loginList, listPath, confirmRemoveContactMethod]);

    if (isLoadingReportData && isEmptyObject(loginList)) {
        return <FullscreenLoadingIndicator onGoBack={() => Navigation.goBack(listPath)} />;
    }

    if (!loginData && integrationServerLogin) {
        return (
            <IntegrationServerLoginDetails
                login={integrationServerLogin}
                navigateBack={() => Navigation.goBack(listPath)}
            />
        );
    }

    if (!contactMethod || !loginData) {
        return (
            <ScreenWrapper testID="DynamicContactMethodDetailsPage">
                <FullPageNotFoundView
                    shouldShow
                    linkTranslationKey="contacts.goBackContactMethods"
                    onBackButtonPress={() => Navigation.goBack(listPath)}
                    onLinkPress={() => Navigation.goBack(listPath)}
                />
            </ScreenWrapper>
        );
    }

    // Replacing spaces with "hard spaces" to prevent breaking the number
    const formattedContactMethod = Str.isSMSLogin(contactMethod) ? formatPhoneNumber(contactMethod) : contactMethod;
    const hasValidateCodeBeenSent = !!loginData.validateCodeSent;
    const isFailedAddContactMethod = !!loginData.errorFields?.addedLogin;
    const isFailedRemovedContactMethod = !!loginData.errorFields?.deletedLogin;
    const shouldSkipInitialValidation = route.params?.shouldSkipInitialValidation === 'true';

    const getMenuItems = () => (
        <>
            {canChangeDefaultContactMethod ? (
                <OfflineWithFeedback
                    errors={getLatestErrorField(loginData, 'defaultLogin')}
                    errorRowStyles={[themeStyles.ml8, themeStyles.mr5]}
                    onClose={() => clearContactMethodErrors(contactMethod, 'defaultLogin')}
                >
                    <MenuItemAction
                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.CONTACT_METHOD_SET_AS_DEFAULT}
                        title={translate('contacts.setAsDefault')}
                        icon={icons.Star}
                        onPress={isAccountLocked ? showLockedAccountModal : navigateToSetDefaultConfirm}
                        linkRoute={isAccountLocked ? undefined : ROUTES.SETTINGS_CONTACT_METHOD_SET_DEFAULT_CONFIRM.getRoute(contactMethod, backTo)}
                    />
                </OfflineWithFeedback>
            ) : null}
            {isDefaultContactMethod ? (
                <OfflineWithFeedback
                    pendingAction={loginData.pendingFields?.defaultLogin}
                    errors={getLatestErrorField(loginData, isFailedRemovedContactMethod ? 'deletedLogin' : 'defaultLogin')}
                    errorRowStyles={[themeStyles.ml8, themeStyles.mr5]}
                    onClose={() => clearContactMethodErrors(contactMethod, isFailedRemovedContactMethod ? 'deletedLogin' : 'defaultLogin')}
                >
                    <Text style={[themeStyles.ph5, themeStyles.mv3]}>
                        {translate(isRestrictedDefaultContactMethodSwitch ? 'contacts.yourDefaultContactMethodRestrictedSwitch' : 'contacts.yourDefaultContactMethod')}
                    </Text>
                </OfflineWithFeedback>
            ) : (
                <OfflineWithFeedback
                    pendingAction={loginData.pendingFields?.deletedLogin}
                    errors={getLatestErrorField(loginData, 'deletedLogin')}
                    errorRowStyles={[themeStyles.mt6, themeStyles.ph5]}
                    onClose={() => clearContactMethodErrors(contactMethod, 'deletedLogin')}
                >
                    <MenuItemAction
                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.CONTACT_METHOD_REMOVE}
                        title={translate('common.remove')}
                        icon={icons.Trashcan}
                        onPress={() => {
                            if (isActingAsDelegate) {
                                showDelegateNoAccessModal();
                                return;
                            }
                            turnOnDeleteModal();
                        }}
                    />
                </OfflineWithFeedback>
            )}
        </>
    );

    return (
        <ScreenWrapper
            shouldEnableMaxHeight
            onEntryTransitionEnd={() => {
                TransitionTracker.runAfterTransitions({
                    callback: () => {
                        validateCodeFormRef.current?.focus?.();
                    },
                });
            }}
            testID="DynamicContactMethodDetailsPage"
            focusTrapSettings={{
                focusTrapOptions: isMobileSafari()
                    ? undefined
                    : {
                          // We need to check this because focusing the input form interferes with the transition animation:
                          // https://github.com/Expensify/App/issues/53884#issuecomment-2594568960
                          checkCanFocusTrap: (trapContainers: Array<HTMLElement | SVGElement>) => {
                              return new Promise((resolve) => {
                                  const interval = setInterval(() => {
                                      const trapContainer = trapContainers.at(0);
                                      if (!trapContainer || getComputedStyle(trapContainer).visibility !== 'hidden') {
                                          resolve();
                                          clearInterval(interval);
                                      }
                                  }, 5);
                              });
                          },
                      },
            }}
        >
            <Header>
                <Header.BackButton onPress={() => Navigation.goBack(listPath)} />
                <Header.Title title={formattedContactMethod} />
                {isValidateCodeFormVisible && !isDefaultContactMethod && (
                    <Header.ThreeDotsMenu
                        items={[
                            {
                                icon: icons.Trashcan,
                                text: translate('common.remove'),
                                onSelected: () => close(turnOnDeleteModal),
                                sentryLabel: CONST.SENTRY_LABEL.SETTINGS_PROFILE.CONTACT_METHOD_THREE_DOTS_REMOVE,
                            },
                        ]}
                        shouldOverlay
                        onIconPress={() => {
                            // Hide the keyboard when the user clicks the three-dot menu.
                            // Use blurActiveElement() for mWeb and KeyboardUtils.dismiss() for native apps.
                            blurActiveElement();
                            KeyboardUtils.dismiss();
                        }}
                    />
                )}
            </Header>
            <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={themeStyles.flexGrow1}
                style={[themeStyles.w100, themeStyles.h100, themeStyles.flex1]}
            >
                {isFailedAddContactMethod && (
                    <ErrorMessageRow
                        errors={getLatestErrorField(loginData, 'addedLogin')}
                        errorRowStyles={[themeStyles.mh5, themeStyles.mv3]}
                        onDismiss={() => {
                            clearContactMethod([contactMethod]);
                            clearUnvalidatedNewContactMethodAction();
                            Navigation.goBack(listPath);
                        }}
                    />
                )}
                {isValidateCodeFormVisible && !!loginData && !loginData.validatedDate && (
                    <ValidateCodeActionForm
                        hasValidateCodeBeenSent={hasValidateCodeBeenSent}
                        handleSubmitForm={(validateCode) => validateSecondaryLogin(contactMethod, validateCode)}
                        validateError={validateLoginError}
                        resendError={getLatestErrorField(loginData, 'validateCodeSent')}
                        resendAvailableAt={loginData.validateCodeRetryAt}
                        clearError={() => {
                            // When removing unverified contact methods, the ValidateCodeActionForm unmounts and triggers clearError.
                            // This causes loginData to become an object, which makes sendValidateCode trigger, so we add this check to prevent clearing the error.
                            if (!loginDataRef.current?.partnerUserID || loginDataRef.current?.pendingFields?.deletedLogin) {
                                return;
                            }
                            clearContactMethodErrors(contactMethod, 'validateLogin');
                            clearContactMethodErrors(contactMethod, 'validateCodeSent');
                        }}
                        sendValidateCode={() => {
                            if (!loginData.partnerUserID || loginData.pendingFields?.deletedLogin) {
                                return;
                            }
                            requestContactMethodValidateCode(contactMethod, isWhatsApp || isWhatsAppRequired);
                        }}
                        descriptionPrimary={translate('contacts.enterSecurityCode', formattedContactMethod)}
                        ref={validateCodeFormRef}
                        shouldSkipInitialValidation={shouldSkipInitialValidation}
                    />
                )}

                {!isValidateCodeFormVisible && !!loginData.validatedDate && getMenuItems()}
            </ScrollView>
        </ScreenWrapper>
    );
}

export default DynamicContactMethodDetailsPage;
