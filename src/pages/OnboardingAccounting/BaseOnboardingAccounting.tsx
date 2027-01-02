import Button from '@components/Button';
import ButtonDisabledWhenOffline from '@components/Button/composed/ButtonDisabledWhenOffline';
import FixedFooter from '@components/FixedFooter';
import FormHelpMessage from '@components/FormHelpMessage';
import Icon from '@components/Icon';
import OnboardingHeader from '@components/OnboardingHeader';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import CompactSearchBar from '@components/SearchBar/CompactSearchBar';
import Text from '@components/Text';

import useCompleteOnboarding from '@hooks/useCompleteOnboarding';
import useDebouncedAccessibilityAnnouncement from '@hooks/useDebouncedAccessibilityAnnouncement';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import type {StartWithLoading} from '@hooks/usePressLoading';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useShouldFooterBeInsideList from '@hooks/useShouldFooterBeInsideList';
import useThemeStyles from '@hooks/useThemeStyles';

import {isAccountingConnectionAvailable, isOnboardingAccountingConnector} from '@libs/AccountingUtils';
import {
    setOnboardingAccountingDraft,
    setOnboardingAccountingEnabled,
    setOnboardingAdminsChatReportID,
    setOnboardingPolicyID,
    setOnboardingUserReportedIntegration,
} from '@libs/actions/Welcome';
import {getDefaultOnboardingFeaturesMap} from '@libs/actions/Welcome/OnboardingFeatures';
import {isMobileSafari} from '@libs/Browser';
import {isOnboardingAccountingWaitlist} from '@libs/IntegrationWaitlistUtils';
import Navigation from '@libs/Navigation/Navigation';
import {isGroupPolicy, isPolicyAdmin} from '@libs/PolicyUtils';

import variables from '@styles/variables';

import type {OnboardingAccounting} from '@src/CONST';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

import type {AccountingOption} from './accountingOptions';
import type {BaseOnboardingAccountingProps} from './types';

import AccountingOptionRow from './AccountingOptionRow';
import accountingOptions, {isOnboardingAccountingOption} from './accountingOptions';

function BaseOnboardingAccounting({shouldUseNativeStyles}: BaseOnboardingAccountingProps) {
    const styles = useThemeStyles();
    const {cardPaddingHorizontal} = useLayoutSpacing();
    const {translate} = useLocalize();
    const illustrations = useMemoizedLazyIllustrations(['Computer']);
    const {onboardingIsMediumOrLargerScreenWidth} = useResponsiveLayout();
    const shouldFooterBeInsideScrollView = useShouldFooterBeInsideList();
    const [onboardingPolicyID] = useOnyx(ONYXKEYS.ONBOARDING_POLICY_ID);
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [onboardingUserReportedIntegration] = useOnyx(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION);
    const [draft] = useOnyx(ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT);
    const [onboardingFeaturesMap] = useOnyx(ONYXKEYS.ONBOARDING_INTERESTED_FEATURES_MAP);
    const [searchQuery, setSearchQuery] = useState('');
    const [error, setError] = useState('');
    const {isBetaEnabled} = usePermissions();
    const groupPolicy = Object.values(allPolicies ?? {}).find((policy) => isGroupPolicy(policy) && isPolicyAdmin(policy, session?.email));
    const {completeOnboardingFlow, isLoading: isCompletingOnboarding} = useCompleteOnboarding();

    // Set onboardingPolicyID and onboardingAdminsChatReportID if a workspace is created by the backend for OD signup.
    useEffect(() => {
        if (!groupPolicy || onboardingPolicyID) {
            return;
        }
        setOnboardingAdminsChatReportID(groupPolicy.chatReportIDAdmins?.toString());
        setOnboardingPolicyID(groupPolicy.id);
    }, [groupPolicy, onboardingPolicyID]);

    const onboardingPolicy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${onboardingPolicyID}`];
    const availableOptions = accountingOptions.flatMap((option): AccountingOption[] => {
        if (!option.connectionName) {
            return [option];
        }
        const isAvailable = isAccountingConnectionAvailable(option.connectionName, onboardingPolicy, isBetaEnabled);
        const isReleasedConnector = CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES.some((name) => name === option.connectionName);
        // A connector outside its beta stays listed as Soon, so picking it only records interest. Once available, it replaces its waitlist choice.
        return [{...option, isComingSoon: !isAvailable || (!!option.isComingSoon && !isReleasedConnector)}];
    });

    // Drafts hold canonical API answers; the submitted client-side selection can instead hold a connector ID.
    const restoredOption =
        !draft && onboardingUserReportedIntegration
            ? accountingOptions.find(
                  (option) => option.connectionName === onboardingUserReportedIntegration || (option.integration !== 'other' && option.integration === onboardingUserReportedIntegration),
              )
            : undefined;
    const savedIntegration = draft ? draft.integration : (restoredOption?.integration ?? onboardingUserReportedIntegration);
    const selectedAnswerIntegration = savedIntegration && (isOnboardingAccountingOption(savedIntegration) ? savedIntegration : 'other');
    const restoredName = restoredOption?.integration === 'other' ? restoredOption.name : undefined;
    const selectedAnswerName = draft ? draft.name : restoredName;
    const selectedOption = availableOptions.find((option) => {
        if (!draft && onboardingUserReportedIntegration && option.connectionName === onboardingUserReportedIntegration) {
            return true;
        }
        if (option.integration === 'other') {
            return selectedAnswerIntegration === 'other' && selectedAnswerName === option.name;
        }
        return selectedAnswerIntegration === option.integration;
    });
    const selectedWaitlistConnectionName = selectedOption?.isComingSoon ? draft?.waitlistConnectionName : undefined;
    const savedWaitlistConnectionName = draft?.waitlistConnectionName;
    // A waitlist choice saved before its connector became available keeps that explicit identity, never one inferred from a software name.
    const promotedWaitlistConnector =
        savedWaitlistConnectionName && selectedOption?.connectionName === savedWaitlistConnectionName && isOnboardingAccountingConnector(savedWaitlistConnectionName)
            ? savedWaitlistConnectionName
            : undefined;
    const savedConnector = draft ? (draft.connectionName ?? promotedWaitlistConnector) : restoredOption?.connectionName;
    const selectedConnector = selectedOption && !selectedOption.isComingSoon ? savedConnector : undefined;
    // Saved answers may refer to a legacy product or a connection whose beta is no longer enabled.
    const customOption: AccountingOption | undefined =
        selectedAnswerIntegration && !selectedOption && (selectedAnswerIntegration !== 'other' || selectedAnswerName)
            ? {
                  name: selectedAnswerName ?? CONST.ONBOARDING_ACCOUNTING_MAPPING[selectedAnswerIntegration],
                  integration: selectedAnswerIntegration,
                  iconName: 'Building',
              }
            : undefined;
    // A saved custom answer leads the list, so returning users see their choice without scrolling past every product.
    const options = customOption ? [customOption, ...availableOptions] : availableOptions;
    const trimmedQuery = searchQuery.trim();
    const normalizedQuery = trimmedQuery.toLocaleLowerCase();
    const filteredOptions = options.filter((option) => `${option.name} ${option.aliases ?? ''}`.toLocaleLowerCase().includes(normalizedQuery));
    const selectedRow = selectedOption ?? customOption;
    // Keep the saved choice visible so searching never silently prevents continuing with it.
    const visibleOptions = selectedRow && !filteredOptions.includes(selectedRow) ? [selectedRow, ...filteredOptions] : filteredOptions;
    const hasSelectedOption = !!selectedRow;

    const unsupportedTitle = translate('onboarding.accounting.unsupportedTitle', trimmedQuery);
    const unsupportedSubtitle = translate('onboarding.accounting.unsupportedSubtitle');
    const confirmSoftwareLabel = translate('onboarding.accounting.confirmSoftware', trimmedQuery);
    useDebouncedAccessibilityAnnouncement(unsupportedTitle, filteredOptions.length === 0 && !!trimmedQuery, trimmedQuery);

    const submitAccounting = async (event?: PressEvent, startWithLoading?: StartWithLoading) => {
        if (!selectedAnswerIntegration || !hasSelectedOption) {
            setError(translate('onboarding.errorSelection'));
            return;
        }

        const integrationValue: OnboardingAccounting = selectedAnswerIntegration;
        const integrationName = integrationValue === 'other' ? selectedAnswerName?.trim() || undefined : undefined;
        const finishOnboarding = async () => {
            setOnboardingAccountingEnabled(true);
            setOnboardingUserReportedIntegration(selectedConnector ?? integrationValue);
            await completeOnboardingFlow({
                featuresMap: onboardingFeaturesMap ?? getDefaultOnboardingFeaturesMap(),
                userReportedIntegration: integrationValue,
                userReportedIntegrationName: integrationName,
                waitlistConnectionName: selectedWaitlistConnectionName,
            });
        };
        await (startWithLoading ? startWithLoading(finishOnboarding) : finishOnboarding());
    };

    const selectIntegration = (option: AccountingOption) => {
        const connectionName = option.connectionName ?? (option.integration === 'intuitEnterpriseSuite' ? option.integration : undefined);
        setOnboardingAccountingDraft({
            integration: option.integration,
            name: option.integration === 'other' ? option.name : undefined,
            ...(option.isComingSoon && option.connectionName && isOnboardingAccountingWaitlist(option.connectionName) ? {waitlistConnectionName: option.connectionName} : {}),
            // Kept for Soon picks too, so a connector whose beta is enabled later still gets its Connect step; availability gates its use on submit.
            ...(connectionName && isOnboardingAccountingConnector(connectionName) ? {connectionName} : {}),
        });
        setError('');
    };

    const continueButton = (
        <>
            {!!error && (
                <FormHelpMessage
                    style={[styles.ph1, styles.mb2]}
                    isError
                    message={error}
                />
            )}
            <ButtonDisabledWhenOffline
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                size={CONST.BUTTON_SIZE.LARGE}
                onPress={submitAccounting}
                isLoading={isCompletingOnboarding}
                sentryLabel={CONST.SENTRY_LABEL.ONBOARDING.CONTINUE}
            >
                <Button.KeyboardShortcut />
                <Button.Text>{translate('common.continue')}</Button.Text>
            </ButtonDisabledWhenOffline>
        </>
    );

    return (
        <ScreenWrapper
            testID="BaseOnboardingAccounting"
            style={[styles.defaultModalContainer, shouldUseNativeStyles && styles.pt8]}
            shouldEnableMaxHeight={!isMobileSafari()}
            shouldAvoidScrollOnVirtualViewport={!isMobileSafari()}
        >
            <OnboardingHeader onBackButtonPress={() => Navigation.goBack(ROUTES.ONBOARDING_INTERESTED_FEATURES.getRoute())} />
            <ScrollView
                style={styles.flex1}
                contentContainerStyle={[cardPaddingHorizontal, styles.flexGrow1, styles.pb5]}
                keyboardShouldPersistTaps="handled"
            >
                <View style={filteredOptions.length === 0 ? styles.flexGrow1 : undefined}>
                    <View style={onboardingIsMediumOrLargerScreenWidth && styles.mt5}>
                        <Text
                            style={[styles.textHeadlineH1, styles.mb6]}
                            accessibilityRole={CONST.ROLE.HEADER}
                        >
                            {translate('onboarding.accounting.title')}
                        </Text>
                    </View>
                    <View style={styles.mb3}>
                        <CompactSearchBar
                            label={translate('common.search')}
                            inputValue={searchQuery}
                            onChangeText={setSearchQuery}
                            style={[styles.mh0, styles.mb0, styles.w100, styles.mw100]}
                        />
                    </View>
                    {visibleOptions.length > 0 && (
                        <View style={[styles.flexRow, styles.flexWrap, styles.gap2]}>
                            {visibleOptions.map((option) => (
                                <AccountingOptionRow
                                    key={option.connectionName ?? `${option.integration}-${option.name}`}
                                    option={option}
                                    isSelected={option === selectedOption || option === customOption}
                                    onSelect={selectIntegration}
                                />
                            ))}
                        </View>
                    )}
                    {filteredOptions.length === 0 && (
                        <View style={[styles.flexGrow1, styles.alignItemsCenter, styles.justifyContentCenter, styles.pv8]}>
                            <Icon
                                src={illustrations.Computer}
                                width={variables.onboardingAccountingIllustrationWidth}
                                height={variables.onboardingAccountingIllustrationHeight}
                            />
                            <Text style={[styles.textHeadlineH2, styles.textAlignCenter, styles.mt5, styles.breakWord]}>{unsupportedTitle}</Text>
                            <Text style={[styles.textSupporting, styles.textAlignCenter, styles.mt2, styles.mb5]}>{unsupportedSubtitle}</Text>
                            <Button
                                onPress={() => selectIntegration({name: trimmedQuery, integration: 'other', iconName: 'Building'})}
                                sentryLabel={CONST.SENTRY_LABEL.ONBOARDING.ACCOUNTING_CONFIRM_SOFTWARE}
                                style={styles.mw100}
                                innerStyles={styles.pv2}
                            >
                                {/* Custom names can be long, so wrap them at word boundaries instead of truncating to one line. */}
                                <Button.Text
                                    numberOfLines={0}
                                    style={styles.breakWord}
                                >
                                    {confirmSoftwareLabel}
                                </Button.Text>
                            </Button>
                        </View>
                    )}
                    {!!selectedWaitlistConnectionName && <Text style={[styles.textSupporting, styles.mt4]}>{translate('onboarding.accounting.waitlistNotice')}</Text>}
                </View>
                {shouldFooterBeInsideScrollView && <View style={styles.pt8}>{continueButton}</View>}
            </ScrollView>
            {!shouldFooterBeInsideScrollView && <FixedFooter style={[styles.pt3, cardPaddingHorizontal]}>{continueButton}</FixedFooter>}
        </ScreenWrapper>
    );
}

export default BaseOnboardingAccounting;
