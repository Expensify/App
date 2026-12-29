import AmountFormInline from '@components/AmountFormAdapters/AmountFormInline';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import usePolicy from '@hooks/usePolicy';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';

import {convertToFrontendAmountAsString} from '@libs/CurrencyUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import {setPolicyMaxExpenseAmount} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/RulesMaxExpenseAmountForm';

import React from 'react';
import {View} from 'react-native';

type RulesMaxExpenseAmountPageProps = PlatformStackScreenProps<
    SettingsNavigatorParamList,
    typeof SCREENS.WORKSPACE.RULES_MAX_EXPENSE_AMOUNT | typeof SCREENS.WORKSPACE.DYNAMIC_INSIGHTS_RULES_MAX_EXPENSE_AMOUNT
>;

function RulesMaxExpenseAmountPage({
    route: {
        params: {policyID},
    },
}: RulesMaxExpenseAmountPageProps) {
    const policy = usePolicy(policyID);

    const {inputCallbackRef} = useAutoFocusInput();
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();
    const {getCurrencyDecimals} = useCurrencyListActions();

    const defaultValue =
        policy?.maxExpenseAmount === CONST.DISABLED_MAX_EXPENSE_VALUE || typeof policy?.maxExpenseAmount !== 'number'
            ? ''
            : convertToFrontendAmountAsString(policy.maxExpenseAmount, getCurrencyDecimals(policy?.outputCurrency));

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
                testID="RulesMaxExpenseAmountPage"
            >
                <HeaderWithBackButtonAndTitle title={translate('workspace.rules.generalTab.expensesAboveAmount')} />
                <FormProvider
                    style={[styles.flexGrow1, styles.ph5]}
                    formID={ONYXKEYS.FORMS.RULES_MAX_EXPENSE_AMOUNT_FORM}
                    onSubmit={({maxExpenseAmount}) => {
                        if (maxExpenseAmount !== defaultValue) {
                            setPolicyMaxExpenseAmount(policyID, maxExpenseAmount, policy?.maxExpenseAmount, getReviewWorkspaceSettingsTaskCompletion());
                        }
                        Navigation.setNavigationActionToMicrotaskQueue(Navigation.goBack);
                    }}
                    submitButtonText={translate('workspace.editor.save')}
                    enabledWhenOffline
                    shouldHideFixErrorsAlert
                    addBottomSafeAreaPadding
                >
                    <View style={styles.mb4}>
                        <InputWrapper
                            label={translate('iou.amount')}
                            InputComponent={AmountFormInline}
                            inputID={INPUT_IDS.MAX_EXPENSE_AMOUNT}
                            currency={policy?.outputCurrency ?? CONST.CURRENCY.USD}
                            defaultValue={defaultValue}
                            shouldFollowStoredValue
                            ref={inputCallbackRef}
                        />
                        <Text style={[styles.mutedTextLabel, styles.mt2]}>{translate('workspace.rules.individualExpenseRules.maxExpenseAmountDescription')}</Text>
                    </View>
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default RulesMaxExpenseAmountPage;
