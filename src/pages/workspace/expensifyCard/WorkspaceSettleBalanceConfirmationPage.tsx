/** Second page of the Expensify Card Settle balance flow, which confirms what the first page previewed. */
import FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useCurrencyForExpensifyCard from '@hooks/useCurrencyForExpensifyCard';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDefaultFundID from '@hooks/useDefaultFundID';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearExpensifyCardSettlementPreview, queueExpensifyCardForBilling, queueExpensifyCardPartialSettlement} from '@libs/actions/Card';
import {getCardProgramKey} from '@libs/CardUtils';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';

import Navigation from '@navigation/Navigation';
import type {SettingsNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {useIsFocused} from '@react-navigation/native';
import React, {useEffect} from 'react';
import {View} from 'react-native';

type WorkspaceSettleBalanceConfirmationPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.EXPENSIFY_CARD_SETTLE_BALANCE_CONFIRMATION>;

function WorkspaceSettleBalanceConfirmationPage({route}: WorkspaceSettleBalanceConfirmationPageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const isFocused = useIsFocused();
    const {convertToDisplayString} = useCurrencyListActions();
    const policyID = route.params.policyID;
    const defaultFundID = useDefaultFundID(policyID);
    const currency = useCurrencyForExpensifyCard({policyID, fundID: defaultFundID});

    const [programKey] = useOnyx(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${defaultFundID}`, {selector: getCardProgramKey});
    const [preview] = useOnyx(ONYXKEYS.RAM_ONLY_EXPENSIFY_CARD_SETTLEMENT_PREVIEW);

    const isPartial = preview?.settlementType === CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.PARTIAL;
    const roundedAmount = preview?.roundedAmount ?? 0;
    const requestedAmount = preview?.requestedAmount ?? 0;
    const isPreviewForThisFund = preview?.domainAccountID === defaultFundID && preview.feedCountry === programKey;
    const hasPreview = isPreviewForThisFund && !!preview?.settlementType && (!isPartial || roundedAmount > 0);

    // A reload or deep link has no preview for this fund, so it goes back to the first page
    const amountPageRoute = ROUTES.WORKSPACE_EXPENSIFY_CARD_SETTLE_BALANCE.getRoute(policyID);
    useEffect(() => {
        if (hasPreview || !isFocused) {
            return;
        }
        let ignore = false;
        Navigation.isNavigationReady().then(() => {
            if (ignore) {
                return;
            }
            Navigation.goBack(amountPageRoute);
        });
        return () => {
            ignore = true;
        };
    }, [hasPreview, isFocused, amountPageRoute]);

    const settleBalance = () => {
        if (isPartial) {
            queueExpensifyCardPartialSettlement(defaultFundID, programKey, {amount: requestedAmount, roundedAmount});
        } else {
            queueExpensifyCardForBilling(defaultFundID, programKey);
        }
        Navigation.dismissModal();
        clearExpensifyCardSettlementPreview();
    };

    let roundingMessage = '';
    if (isPartial && preview?.isEverythingEligible) {
        roundingMessage = translate('workspace.expensifyCard.settlePartialBalanceEverything');
    } else if (isPartial && roundedAmount !== requestedAmount) {
        roundingMessage = translate(
            'workspace.expensifyCard.settlePartialBalanceRounded',
            convertToDisplayString(requestedAmount, currency),
            convertToDisplayString(roundedAmount, currency),
        );
    } else if (isPartial) {
        roundingMessage = translate('workspace.expensifyCard.settlePartialBalanceExact');
    }

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_EXPENSIFY_CARDS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.EXPENSIFY_CARD}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                testID="WorkspaceSettleBalanceConfirmationPage"
                shouldEnableMaxHeight
                enableEdgeToEdgeBottomSafeAreaPadding
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.expensifyCard.settleBalance')}
                    onBackButtonPress={() => Navigation.goBack(amountPageRoute)}
                />
                <ScrollView
                    contentContainerStyle={styles.flexGrow1}
                    addBottomSafeAreaPadding
                >
                    {isPartial && <Text style={[styles.textHeadlineLineHeightXXL, styles.ph5, styles.mt3]}>{convertToDisplayString(roundedAmount, currency)}</Text>}
                    <Text style={[styles.textSupporting, styles.ph5, styles.mv3]}>
                        {isPartial
                            ? translate('workspace.expensifyCard.settlePartialBalanceConfirmation', convertToDisplayString(roundedAmount, currency))
                            : translate('workspace.expensifyCard.settleBalanceConfirmationPrompt')}
                    </Text>
                    {!!roundingMessage && <Text style={[styles.textSupporting, styles.ph5, styles.mb3]}>{roundingMessage}</Text>}
                    <View style={[styles.mh5, styles.pb5, styles.mt3, styles.flexGrow1, styles.justifyContentEnd]}>
                        <FormAlertWithSubmitButton
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.SETTLE_BALANCE_CONFIRM_SUBMIT}
                            // Confirming clears the preview while the pane is still closing, so a second press cannot queue it again as a full settlement
                            isDisabled={!hasPreview}
                            onSubmit={settleBalance}
                            buttonText={translate('workspace.expensifyCard.settleBalance')}
                            shouldShowLoadingImmediatelyOnPress={false}
                            enabledWhenOffline={!isPartial}
                        />
                    </View>
                </ScrollView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceSettleBalanceConfirmationPage;
