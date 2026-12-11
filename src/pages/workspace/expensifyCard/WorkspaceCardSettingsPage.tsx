import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import TextLink from '@components/TextLink';

import useDefaultFundID from '@hooks/useDefaultFundID';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePrivateSubscription from '@hooks/usePrivateSubscription';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearCashbackToBillError, clearSettlementAccountError, toggleCashbackToBill} from '@libs/actions/Card';
import {getLastFourDigits} from '@libs/BankAccountUtils';
import {getCardProgramKey, getCardSettings, getSettlementAccountErrors, toMonthlySettlementDate} from '@libs/CardUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {isSubscriptionTypeOfInvoicing} from '@libs/SubscriptionUtils';

import Navigation from '@navigation/Navigation';
import type {SettingsNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {callIfAuthenticated, getLinkRouteIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {authTokenTypeSelector} from '@selectors/Session';
import {format} from 'date-fns';
import React from 'react';
import {View} from 'react-native';

type WorkspaceCardSettingsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.EXPENSIFY_CARD_SETTINGS>;

function WorkspaceCardSettingsPage({route}: WorkspaceCardSettingsPageProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const styles = useThemeStyles();
    const buildDynamicRoute = useScreenBoundDynamicRoute();
    const {translate, dateFnsLocale} = useLocalize();
    const policyID = route.params?.policyID;
    const defaultFundID = useDefaultFundID(policyID);

    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [cardSettings] = useOnyx(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${defaultFundID}`);
    const settings = getCardSettings(cardSettings);
    const programKey = getCardProgramKey(cardSettings);
    const privateSubscription = usePrivateSubscription();
    const isUSProgram = programKey === CONST.COUNTRY.US || programKey === CONST.EXPENSIFY_CARD.CARD_PROGRAM.CURRENT;
    const shouldShowCashbackToggle = isUSProgram && !isSubscriptionTypeOfInvoicing(privateSubscription?.type);
    const shouldApplyCashbackToBill = settings?.shouldApplyCashbackToBill ?? true;

    const paymentBankAccountID = settings?.paymentBankAccountID;
    const paymentBankAccountNumber = settings?.paymentBankAccountNumber;
    const isMonthlySettlementAllowed = settings?.isMonthlySettlementAllowed ?? false;
    const settlementFrequency = settings?.monthlySettlementDate ? CONST.EXPENSIFY_CARD.FREQUENCY_SETTING.MONTHLY : CONST.EXPENSIFY_CARD.FREQUENCY_SETTING.DAILY;
    const isSettlementFrequencyBlocked = !isMonthlySettlementAllowed && settlementFrequency === CONST.EXPENSIFY_CARD.FREQUENCY_SETTING.DAILY;
    const bankAccountNumber = bankAccountList?.[paymentBankAccountID?.toString() ?? '']?.accountData?.accountNumber ?? paymentBankAccountNumber ?? '';
    const settlementAccountErrors = getSettlementAccountErrors(cardSettings, programKey);
    const settlementDate = toMonthlySettlementDate(settings?.monthlySettlementDate);
    // Nothing is shown when the settlement date can't be resolved to a real day — an empty hint beats a wrong settlement date.
    const monthlySettlementDateText =
        settlementFrequency === CONST.EXPENSIFY_CARD.FREQUENCY_SETTING.MONTHLY && settlementDate
            ? translate('workspace.expensifyCard.monthlySettlementDate', format(settlementDate, CONST.DATE.ORDINAL_DAY_OF_MONTH, {locale: dateFnsLocale}))
            : undefined;

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_EXPENSIFY_CARDS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.EXPENSIFY_CARD}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                testID="WorkspaceCardSettingsPage"
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
            >
                <HeaderWithBackButtonAndTitle title={translate('workspace.common.settings')} />
                <ScrollView
                    contentContainerStyle={styles.flexGrow1}
                    addBottomSafeAreaPadding
                >
                    <View>
                        <OfflineWithFeedback
                            errors={settlementAccountErrors}
                            onClose={() => {
                                if (!programKey) {
                                    return;
                                }
                                clearSettlementAccountError(defaultFundID, programKey);
                            }}
                            errorRowStyles={styles.mh5}
                        >
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.SETTINGS_SETTLEMENT_ACCOUNT}
                                name={translate('workspace.expensifyCard.settlementAccount')}
                                onPress={() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_SETTINGS_ACCOUNT.path))}
                                linkRoute={buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_SETTINGS_ACCOUNT.path)}
                                value={bankAccountNumber ? `${CONST.MASKED_PAN_PREFIX}${getLastFourDigits(bankAccountNumber)}` : undefined}
                            />
                        </OfflineWithFeedback>
                        <OfflineWithFeedback errorRowStyles={styles.mh5}>
                            <MenuItem.Root
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.SETTINGS_SETTLEMENT_FREQUENCY}
                                onPress={
                                    isSettlementFrequencyBlocked
                                        ? undefined
                                        : callIfAuthenticated(() => Navigation.navigate(ROUTES.WORKSPACE_EXPENSIFY_CARD_SETTINGS_FREQUENCY.getRoute(policyID)), session)
                                }
                                linkRoute={getLinkRouteIfAuthenticated(ROUTES.WORKSPACE_EXPENSIFY_CARD_SETTINGS_FREQUENCY.getRoute(policyID), session)}
                            >
                                <MenuItemField.Row
                                    name={translate('workspace.expensifyCard.settlementFrequency')}
                                    value={translate(`workspace.expensifyCard.frequency.${settlementFrequency}`)}
                                >
                                    {settlementFrequency !== CONST.EXPENSIFY_CARD.FREQUENCY_SETTING.DAILY && <MenuItem.Chevron />}
                                </MenuItemField.Row>
                                <MenuItem.HelpText
                                    message={
                                        isSettlementFrequencyBlocked ? (
                                            <>
                                                {translate('workspace.expensifyCard.settlementFrequencyInfo')}{' '}
                                                <TextLink
                                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.SETTINGS_SETTLEMENT_FREQUENCY_LEARN_MORE_LINK}
                                                    href={CONST.EXPENSIFY_CARD.MANAGE_EXPENSIFY_CARDS_ARTICLE_LINK}
                                                    style={styles.label}
                                                >
                                                    {translate('common.learnMore')}
                                                </TextLink>
                                                .
                                            </>
                                        ) : (
                                            monthlySettlementDateText
                                        )
                                    }
                                />
                            </MenuItem.Root>
                        </OfflineWithFeedback>
                        {shouldShowCashbackToggle && (
                            <ToggleSettingOptionRow
                                title={translate('workspace.expensifyCard.applyCashbackToBill')}
                                subtitle={translate('workspace.expensifyCard.applyCashbackToBillDescription')}
                                switchAccessibilityLabel={translate('workspace.expensifyCard.applyCashbackToBill')}
                                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.APPLY_CASHBACK_TO_BILL_SWITCH}
                                isActive={shouldApplyCashbackToBill}
                                shouldPlaceSubtitleBelowSwitch
                                wrapperStyle={[styles.mv3, styles.mh5]}
                                pendingAction={settings?.pendingFields?.shouldApplyCashbackToBill}
                                errors={settings?.errors}
                                onCloseError={() => clearCashbackToBillError(defaultFundID)}
                                onToggle={(isEnabled: boolean) => {
                                    if (!programKey) {
                                        return;
                                    }
                                    toggleCashbackToBill(defaultFundID, programKey, isEnabled, settings?.shouldApplyCashbackToBill);
                                }}
                            />
                        )}
                    </View>
                </ScrollView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceCardSettingsPage;
