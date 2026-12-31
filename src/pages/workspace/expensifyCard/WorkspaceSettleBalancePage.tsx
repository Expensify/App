/** Expensify Card Settle balance page. The current balance is queued right away, a partial amount once the admin confirms what the backend rounded it up to. */
import AmountFormInline from '@components/AmountFormAdapters/AmountFormInline';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import ValuePicker from '@components/ValuePicker';

import useConfirmModal from '@hooks/useConfirmModal';
import useCurrencyForExpensifyCard from '@hooks/useCurrencyForExpensifyCard';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDefaultFundID from '@hooks/useDefaultFundID';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {cancelExpensifyCardPartialSettlementPreview, previewExpensifyCardPartialSettlement, queueExpensifyCardForBilling, queueExpensifyCardPartialSettlement} from '@libs/actions/Card';
import {clearErrorFields, setErrorFields, setIsLoading} from '@libs/actions/FormActions';
import {canSettleExpensifyCardBalance, getCardProgramKey, getCardSettings} from '@libs/CardUtils';
import {convertToBackendAmount} from '@libs/CurrencyUtils';
import {getMicroSecondOnyxErrorWithMessage} from '@libs/ErrorUtils';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {getFieldRequiredErrors} from '@libs/ValidationUtils';

import Navigation from '@navigation/Navigation';
import type {SettingsNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/SettleExpensifyCardBalanceForm';

import type {ValueOf} from 'type-fest';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

type SettlementType = ValueOf<typeof CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE>;

type WorkspaceSettleBalancePageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.EXPENSIFY_CARD_SETTLE_BALANCE>;

function WorkspaceSettleBalancePage({route}: WorkspaceSettleBalancePageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const policyID = route.params.policyID;
    const defaultFundID = useDefaultFundID(policyID);
    const currency = useCurrencyForExpensifyCard({policyID, fundID: defaultFundID});
    const {showConfirmModal} = useConfirmModal();

    const [cardSettings] = useOnyx(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${defaultFundID}`);
    const [cardManualBilling] = useOnyx(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_MANUAL_BILLING}${defaultFundID}`);
    const programKey = getCardProgramKey(cardSettings);
    const settings = getCardSettings(cardSettings, programKey);
    const canSettleBalance = canSettleExpensifyCardBalance(settings, cardManualBilling);
    const currentBalance = settings?.currentBalance ?? 0;

    const [settlementType, setSettlementType] = useState<SettlementType>(CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.FULL);
    const isPartial = settlementType === CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.PARTIAL;

    // The form is saved to disk, so each visit starts clean
    useEffect(() => {
        clearErrorFields(ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM);
        setIsLoading(ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM, false);
        return () => cancelExpensifyCardPartialSettlementPreview();
    }, []);

    const settlementTypeItems = [
        {value: CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.FULL, label: translate('workspace.expensifyCard.settleCurrentBalance'), keyForList: CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.FULL},
        {value: CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.PARTIAL, label: translate('workspace.expensifyCard.settlePartialBalance'), keyForList: CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.PARTIAL},
    ];

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM> => {
        if (values[INPUT_IDS.SETTLEMENT_TYPE] !== CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.PARTIAL) {
            return {};
        }
        const errors = getFieldRequiredErrors(values, [INPUT_IDS.AMOUNT], translate);
        if (errors[INPUT_IDS.AMOUNT]) {
            return errors;
        }
        const amount = Number(values[INPUT_IDS.AMOUNT]);
        if (!(amount > 0)) {
            errors[INPUT_IDS.AMOUNT] = translate('workspace.expensifyCard.settlePartialBalanceAmountTooLow', convertToDisplayString(0, currency));
        } else if (convertToBackendAmount(amount) > currentBalance) {
            errors[INPUT_IDS.AMOUNT] = translate('workspace.expensifyCard.settlePartialBalanceAmountAboveBalance');
        }
        return errors;
    };

    const confirmPartialSettlement = async (amount: number, roundedAmount: number) => {
        const {action} = await showConfirmModal({
            title: translate('workspace.expensifyCard.settlePartialBalanceConfirmTitle'),
            prompt: (
                <View style={styles.gap3}>
                    {roundedAmount !== amount && <Text>{translate('workspace.expensifyCard.settlePartialBalanceRoundedUp', convertToDisplayString(amount, currency))}</Text>}
                    <View style={[styles.renderHTML, styles.flexRow]}>
                        <RenderHTML html={translate('workspace.expensifyCard.settlePartialBalanceConfirmAmount', convertToDisplayString(roundedAmount, currency))} />
                    </View>
                </View>
            ),
            confirmText: translate('common.confirm'),
            cancelText: translate('common.cancel'),
            shouldEnableNewFocusManagement: true,
        });
        if (action !== ModalActions.CONFIRM) {
            return;
        }
        Navigation.dismissModal({afterTransition: () => queueExpensifyCardPartialSettlement(defaultFundID, programKey, {amount, roundedAmount})});
    };

    const submit = async (values: FormOnyxValues<typeof ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM>) => {
        if (values[INPUT_IDS.SETTLEMENT_TYPE] !== CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.PARTIAL) {
            // Queued after the pane closes, since a queued settlement blocks this page
            Navigation.dismissModal({afterTransition: () => queueExpensifyCardForBilling(defaultFundID, programKey)});
            return;
        }

        const amount = convertToBackendAmount(Number(values[INPUT_IDS.AMOUNT]));
        const response = await previewExpensifyCardPartialSettlement(defaultFundID, programKey, amount);
        if (!response) {
            return;
        }
        if (response.jsonCode === CONST.JSON_CODE.SUCCESS && !response.isAboveMaximum && response.roundedAmount) {
            await confirmPartialSettlement(amount, response.roundedAmount);
            return;
        }
        let error = translate('common.genericErrorMessage');
        if (response.isAboveMaximum && (response.maximumAmount ?? 0) <= 0) {
            // The balance shown includes pending transactions and settlements in progress, so it can be positive with nothing left to settle
            error = translate('workspace.expensifyCard.settleBalanceNothingToSettle');
        } else if (response.isAboveMaximum) {
            error = translate('workspace.expensifyCard.settleBalanceAmountAboveMaximum', convertToDisplayString(response.maximumAmount, currency));
        } else if (response.jsonCode === CONST.JSON_CODE.PAYMENT_REQUIRED) {
            error = translate('workspace.expensifyCard.settleBalanceFailedSettlementError');
        } else if (response.jsonCode === CONST.JSON_CODE.CONFLICT) {
            error = translate('workspace.expensifyCard.settleBalanceAlreadyQueuedError');
        }

        // On the amount, since a form-level error would block the button until an input changes
        setErrorFields(ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM, {[INPUT_IDS.AMOUNT]: getMicroSecondOnyxErrorWithMessage(error)});
    };

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            shouldBeBlocked={!canSettleBalance}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_EXPENSIFY_CARDS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.EXPENSIFY_CARD}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                testID="WorkspaceSettleBalancePage"
                shouldEnablePickerAvoiding={false}
                shouldEnableMaxHeight
                enableEdgeToEdgeBottomSafeAreaPadding
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.expensifyCard.settleBalance')}
                    onBackButtonPress={() => Navigation.goBack(ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(policyID))}
                />
                <FormProvider
                    formID={ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM}
                    submitButtonText={translate('workspace.expensifyCard.settleBalance')}
                    onSubmit={submit}
                    validate={validate}
                    style={styles.flex1}
                    submitButtonStyles={[styles.mh5, styles.mt0]}
                    shouldHideFixErrorsAlert
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.SETTLE_BALANCE_SUBMIT}
                    enabledWhenOffline={!isPartial}
                    footerContent={
                        <Text style={[styles.mutedNormalTextLabel, styles.mb3]}>
                            {translate(isPartial ? 'workspace.expensifyCard.settlePartialBalanceExplanation' : 'workspace.expensifyCard.settleBalanceConfirmationPrompt')}
                        </Text>
                    }
                    shouldRenderFooterAboveAlert
                    addBottomSafeAreaPadding
                >
                    <Text style={[styles.textSupporting, styles.ph5, styles.mv3]}>{translate('workspace.expensifyCard.settleBalanceDescription')}</Text>
                    <InputWrapper
                        InputComponent={ValuePicker}
                        inputID={INPUT_IDS.SETTLEMENT_TYPE}
                        label={translate('workspace.expensifyCard.settleBalance')}
                        value={settlementType}
                        items={settlementTypeItems}
                        onValueChange={(value) => {
                            setSettlementType(
                                value === CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.PARTIAL ? CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.PARTIAL : CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.FULL,
                            );
                        }}
                        shouldShowModal={false}
                        addBottomSafeAreaPadding={false}
                        disableKeyboardShortcuts
                    />
                    {isPartial && (
                        <View style={[styles.mt3, styles.mh5]}>
                            <InputWrapper
                                InputComponent={AmountFormInline}
                                inputID={INPUT_IDS.AMOUNT}
                                label={translate('workspace.expensifyCard.settlePartialBalanceAmount')}
                                currency={currency}
                            />
                            <Text style={[styles.mutedNormalTextLabel, styles.mt2]}>{translate('workspace.expensifyCard.settlePartialBalanceAmountHint')}</Text>
                        </View>
                    )}
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceSettleBalancePage;
