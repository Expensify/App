import AmountForm from '@components/AmountForm';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScreenWrapper from '@components/ScreenWrapper';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useConfirmModal from '@hooks/useConfirmModal';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateDraftMerchantRule} from '@libs/actions/User';
import {convertToBackendAmount, convertToFrontendAmountAsString} from '@libs/CurrencyUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import MERCHANT_RULE_INPUT_IDS from '@src/types/form/MerchantRuleForm';

import React from 'react';
import {View} from 'react-native';

import useMerchantRuleRoute from './useMerchantRuleRoute';

type AddAmountPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.RULES_MERCHANT_AMOUNT | typeof SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_AMOUNT>;

function AddAmountPage({route}: AddAmountPageProps) {
    const {policyID, ruleID} = route.params;
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const {showConfirmModal} = useConfirmModal();
    const policy = usePolicy(policyID);
    const {backToRoute} = useMerchantRuleRoute(DYNAMIC_ROUTES.RULES_MERCHANT_AMOUNT_FROM_EXPENSE.path, policyID, ruleID);

    const [form] = useOnyx(ONYXKEYS.FORMS.MERCHANT_RULE_FORM);
    const currency = policy?.outputCurrency ?? CONST.CURRENCY.USD;
    // The rule stores whole cents and the input works in whole currency, so the two are converted at this boundary.
    const defaultValue = form?.amount ? convertToFrontendAmountAsString(Number(form.amount), getCurrencyDecimals(currency)) : '';

    const goBack = () => Navigation.goBack(backToRoute);

    const onSubmit = ({amount}: FormOnyxValues<typeof ONYXKEYS.FORMS.MERCHANT_RULE_FORM>) => {
        // An empty input clears the default, which is not the same as a default of zero.
        const save = (shouldClearCards: boolean) => {
            updateDraftMerchantRule({amount: amount ? String(convertToBackendAmount(Number(amount))) : '', ...(shouldClearCards && {cardsToMatch: []})});
            goBack();
        };

        // A card expense takes its amount from the card, so the two cannot both be set and the admin says which to keep.
        if (!amount || !form?.cardsToMatch?.length) {
            save(false);
            return;
        }

        // The press handler stays synchronous, because the Save button spins for as long as it is given a promise.
        showConfirmModal({
            title: translate('workspace.rules.merchantRules.amountClearsCardTitle'),
            prompt: translate('workspace.rules.merchantRules.amountClearsCardPrompt'),
            confirmText: translate('workspace.rules.merchantRules.removeCard'),
            cancelText: translate('common.cancel'),
        }).then((result) => {
            if (result.action !== ModalActions.CONFIRM) {
                return;
            }
            save(true);
        });
    };

    return (
        <ScreenWrapper
            testID="AddAmountPage"
            offlineIndicatorStyle={styles.mtAuto}
            includeSafeAreaPaddingBottom
            shouldEnableMaxHeight
        >
            <HeaderWithBackButtonAndTitle
                title={translate('iou.amount')}
                onBackButtonPress={goBack}
            />
            <FormProvider
                style={[styles.flex1, styles.ph5]}
                formID={ONYXKEYS.FORMS.MERCHANT_RULE_FORM}
                onSubmit={onSubmit}
                submitButtonText={translate('common.save')}
                enabledWhenOffline
            >
                <View style={styles.mb5}>
                    <InputWrapper
                        InputComponent={AmountForm}
                        inputID={MERCHANT_RULE_INPUT_IDS.AMOUNT}
                        label={translate('iou.amount')}
                        currency={currency}
                        defaultValue={defaultValue}
                        isCurrencyPressable={false}
                        ref={inputCallbackRef}
                        displayAsTextInput
                    />
                </View>
            </FormProvider>
        </ScreenWrapper>
    );
}

export default AddAmountPage;
