import AmountFormInline from '@components/AmountFormAdapters/AmountFormInline';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import usePolicy from '@hooks/usePolicy';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';

import {convertToBackendAmount, convertToFrontendAmountAsString} from '@libs/CurrencyUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {isMaxExpenseAmountSet} from '@libs/PolicyUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import {setPolicyMaxExpenseAmountNoItemizedReceipt} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/RulesRequiredItemizedReceiptAmountForm';

import React from 'react';
import {View} from 'react-native';

type RulesItemizedReceiptRequiredAmountPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.RULES_ITEMIZED_RECEIPT_REQUIRED_AMOUNT>;

function RulesItemizedReceiptRequiredAmountPage({
    route: {
        params: {policyID},
    },
}: RulesItemizedReceiptRequiredAmountPageProps) {
    const policy = usePolicy(policyID);

    const {inputCallbackRef} = useAutoFocusInput();
    const {translate} = useLocalize();
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();
    const styles = useThemeStyles();
    const {getCurrencyDecimals, convertToDisplayString} = useCurrencyListActions();

    const defaultValue = isMaxExpenseAmountSet(policy?.maxExpenseAmountNoItemizedReceipt)
        ? convertToFrontendAmountAsString(policy?.maxExpenseAmountNoItemizedReceipt, getCurrencyDecimals(policy?.outputCurrency))
        : '';

    const validate = (
        values: FormOnyxValues<typeof ONYXKEYS.FORMS.RULES_REQUIRED_ITEMIZED_RECEIPT_AMOUNT_FORM>,
    ): FormInputErrors<typeof ONYXKEYS.FORMS.RULES_REQUIRED_ITEMIZED_RECEIPT_AMOUNT_FORM> => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.RULES_REQUIRED_ITEMIZED_RECEIPT_AMOUNT_FORM> = {};
        const maxExpenseAmountNoItemizedReceipt = values.maxExpenseAmountNoItemizedReceipt;

        if (maxExpenseAmountNoItemizedReceipt) {
            const maxExpenseAmountNoItemizedReceiptInCents = convertToBackendAmount(parseFloat(maxExpenseAmountNoItemizedReceipt));
            const maxExpenseAmountNoReceipt = policy?.maxExpenseAmountNoReceipt;

            // Check if itemized receipt amount is lower than regular receipt amount
            if (isMaxExpenseAmountSet(maxExpenseAmountNoReceipt) && maxExpenseAmountNoItemizedReceiptInCents < maxExpenseAmountNoReceipt) {
                errors.maxExpenseAmountNoItemizedReceipt = translate('workspace.rules.individualExpenseRules.itemizedReceiptRequiredAmountError', {
                    amount: convertToDisplayString(maxExpenseAmountNoReceipt, policy?.outputCurrency),
                });
            }
        }

        return errors;
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
                testID={RulesItemizedReceiptRequiredAmountPage.displayName}
            >
                <HeaderWithBackButtonAndTitle title={translate('workspace.rules.individualExpenseRules.itemizedReceiptRequiredAmount')} />
                <FormProvider
                    style={[styles.flexGrow1, styles.ph5]}
                    formID={ONYXKEYS.FORMS.RULES_REQUIRED_ITEMIZED_RECEIPT_AMOUNT_FORM}
                    onSubmit={({maxExpenseAmountNoItemizedReceipt}) => {
                        if (maxExpenseAmountNoItemizedReceipt !== defaultValue) {
                            setPolicyMaxExpenseAmountNoItemizedReceipt(
                                policyID,
                                maxExpenseAmountNoItemizedReceipt,
                                policy?.maxExpenseAmountNoItemizedReceipt,
                                getReviewWorkspaceSettingsTaskCompletion(),
                            );
                        }
                        Navigation.setNavigationActionToMicrotaskQueue(Navigation.goBack);
                    }}
                    validate={validate}
                    submitButtonText={translate('workspace.editor.save')}
                    enabledWhenOffline
                    shouldHideFixErrorsAlert
                    addBottomSafeAreaPadding
                >
                    <View style={styles.mb4}>
                        <InputWrapper
                            label={translate('iou.amount')}
                            InputComponent={AmountFormInline}
                            inputID={INPUT_IDS.MAX_EXPENSE_AMOUNT_NO_ITEMIZED_RECEIPT}
                            currency={policy?.outputCurrency ?? CONST.CURRENCY.USD}
                            defaultValue={defaultValue}
                            shouldFollowStoredValue
                            ref={inputCallbackRef}
                        />
                        <Text style={[styles.mutedTextLabel, styles.mt2]}>{translate('workspace.rules.individualExpenseRules.itemizedReceiptRequiredAmountDescription')}</Text>
                    </View>
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

RulesItemizedReceiptRequiredAmountPage.displayName = 'RulesItemizedReceiptRequiredAmountPage';

export default RulesItemizedReceiptRequiredAmountPage;
