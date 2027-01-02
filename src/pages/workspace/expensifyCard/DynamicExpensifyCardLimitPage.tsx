import AmountFormKeypad from '@components/AmountFormAdapters/AmountFormKeypad';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScreenWrapper from '@components/ScreenWrapper';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useConfirmModal from '@hooks/useConfirmModal';
import useCurrencyForExpensifyCard from '@hooks/useCurrencyForExpensifyCard';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDefaultFundID from '@hooks/useDefaultFundID';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateExpensifyCardLimit} from '@libs/actions/Card';
import {
    filterInactiveCardsForWorkspace,
    getExpensifyCardLimitChangeWarningKey,
    getExpensifyCardLimitError,
    getExpensifyCardLimitErrorMessage,
    getExpensifyCardNewAvailableSpend,
} from '@libs/CardUtils';
import {convertToFrontendAmountAsString} from '@libs/CurrencyUtils';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {getFieldRequiredErrors} from '@libs/ValidationUtils';

import Navigation from '@navigation/Navigation';
import type {SettingsNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/EditExpensifyCardLimitForm';

import React, {useEffect, useRef} from 'react';

type DynamicExpensifyCardLimitPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.EXPENSIFY_CARD.DYNAMIC_EXPENSIFY_CARD_LIMIT>;

function DynamicExpensifyCardLimitPage({route}: DynamicExpensifyCardLimitPageProps) {
    const {policyID, cardID} = route.params;
    const {convertToDisplayString} = useCurrencyListActions();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput();
    const styles = useThemeStyles();
    const {showConfirmModal} = useConfirmModal();
    const defaultFundID = useDefaultFundID(policyID);
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.EXPENSIFY_CARD_LIMIT.path);

    const currency = useCurrencyForExpensifyCard({policyID, fundID: defaultFundID});

    const [cardsList] = useOnyx(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${defaultFundID}_${CONST.EXPENSIFY_CARD.BANK}`, {selector: filterInactiveCardsForWorkspace});
    const card = cardsList?.[cardID];

    // Keep a ref to the latest card so the confirmation callback recomputes spend from current data,
    // not the stale card captured when the form was submitted (the card can refresh while the modal is open).
    const cardRef = useRef(card);
    useEffect(() => {
        cardRef.current = card;
    }, [card]);

    const getPromptTextKey = () => getExpensifyCardLimitChangeWarningKey(cardRef.current?.nameValuePairs?.limitType);

    const getNewAvailableSpend = (newLimit: number) => getExpensifyCardNewAvailableSpend(cardRef.current, newLimit);

    const goBack = () => {
        Navigation.goBack(backPath, {compareParams: false});
    };

    const updateCardLimit = (newLimit: number) => {
        const latestCard = cardRef.current;
        const newAvailableSpend = getNewAvailableSpend(newLimit);

        updateExpensifyCardLimit(
            defaultFundID,
            Number(cardID),
            newLimit,
            newAvailableSpend,
            latestCard?.nameValuePairs?.unapprovedExpenseLimit,
            latestCard?.availableSpend,
            latestCard?.nameValuePairs?.isVirtual,
        );

        goBack();
    };

    const submit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.EDIT_EXPENSIFY_CARD_LIMIT_FORM>) => {
        const newLimit = Number(values[INPUT_IDS.LIMIT]) * 100;
        if (newLimit === card?.nameValuePairs?.unapprovedExpenseLimit) {
            goBack();
            return;
        }
        const newAvailableSpend = getNewAvailableSpend(newLimit);

        if (newAvailableSpend <= 0) {
            showConfirmModal({
                title: translate('workspace.expensifyCard.changeCardLimit'),
                prompt: translate(getPromptTextKey(), convertToDisplayString(newLimit, currency)),
                confirmText: translate('workspace.expensifyCard.changeLimit'),
                cancelText: translate('common.cancel'),
                buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                shouldEnableNewFocusManagement: true,
            }).then(({action}) => {
                if (action !== ModalActions.CONFIRM) {
                    return;
                }
                updateCardLimit(newLimit);
            });
            return;
        }

        updateCardLimit(newLimit);
    };

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.EDIT_EXPENSIFY_CARD_LIMIT_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.EDIT_EXPENSIFY_CARD_LIMIT_FORM> => {
        const errors = getFieldRequiredErrors(values, [INPUT_IDS.LIMIT], translate);
        if (errors.limit) {
            return errors;
        }

        const limitError = getExpensifyCardLimitError(values.limit);
        if (limitError) {
            errors.limit = getExpensifyCardLimitErrorMessage(translate, limitError);
        }
        return errors;
    };

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_EXPENSIFY_CARDS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.EXPENSIFY_CARD}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                testID="DynamicExpensifyCardLimitPage"
                shouldEnablePickerAvoiding={false}
                shouldEnableMaxHeight
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.expensifyCard.cardLimit')}
                    onBackButtonPress={goBack}
                />
                <FormProvider
                    formID={ONYXKEYS.FORMS.EDIT_EXPENSIFY_CARD_LIMIT_FORM}
                    submitButtonText={translate('common.save')}
                    shouldHideFixErrorsAlert
                    onSubmit={submit}
                    style={styles.flex1}
                    submitButtonStyles={[styles.mh5, styles.mt0]}
                    submitFlexEnabled={false}
                    enabledWhenOffline
                    validate={validate}
                    // The submit handler can early-return into a cancelable confirmation modal without setting any
                    // loading state or navigating away, so an immediate press spinner would never reset
                    shouldShowLoadingImmediatelyOnPress={false}
                >
                    <InputWrapper
                        InputComponent={AmountFormKeypad}
                        defaultValue={convertToFrontendAmountAsString(card?.nameValuePairs?.unapprovedExpenseLimit, 0)}
                        shouldFollowStoredValue
                        currency={currency}
                        inputID={INPUT_IDS.LIMIT}
                        ref={inputCallbackRef}
                    />
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default DynamicExpensifyCardLimitPage;
