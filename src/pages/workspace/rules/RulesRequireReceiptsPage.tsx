import AmountFormInline from '@components/AmountFormAdapters/AmountFormInline';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues, FormRef} from '@components/Form/types';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';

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
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {clearPolicyErrorField, setPolicyMaxExpenseAmountNoItemizedReceipt, setPolicyMaxExpenseAmountNoReceipt} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/RulesRequireReceiptsForm';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

type RulesRequireReceiptsPageProps = PlatformStackScreenProps<
    SettingsNavigatorParamList,
    typeof SCREENS.WORKSPACE.RULES_REQUIRE_RECEIPTS | typeof SCREENS.WORKSPACE.DYNAMIC_INSIGHTS_RULES_REQUIRE_RECEIPTS
>;

function RulesRequireReceiptsPageContent({
    route: {
        params: {policyID},
    },
}: RulesRequireReceiptsPageProps) {
    const policy = usePolicy(policyID);
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const policyCurrency = policy?.outputCurrency ?? CONST.CURRENCY.USD;
    const decimals = getCurrencyDecimals(policyCurrency);
    const formRef = useRef<FormRef>(null);

    const initialReceiptEnabled = isMaxExpenseAmountSet(policy?.maxExpenseAmountNoReceipt);
    const initialItemizedEnabled = isMaxExpenseAmountSet(policy?.maxExpenseAmountNoItemizedReceipt);

    const initialReceiptAmount = initialReceiptEnabled ? convertToFrontendAmountAsString(policy?.maxExpenseAmountNoReceipt ?? 0, decimals) : '';
    const initialItemizedAmount = initialItemizedEnabled ? convertToFrontendAmountAsString(policy?.maxExpenseAmountNoItemizedReceipt ?? 0, decimals) : '';

    const [editedReceiptEnabled, setEditedReceiptEnabled] = useState<boolean>();
    const [editedItemizedEnabled, setEditedItemizedEnabled] = useState<boolean>();
    const receiptEnabled = editedReceiptEnabled ?? initialReceiptEnabled;
    const itemizedEnabled = editedItemizedEnabled ?? initialItemizedEnabled;

    // The two amounts share one constraint, so neither field is individually wrong when it breaks. Following the
    // two-fields-one-constraint pattern in IOURequestStepDistanceOdometer, the violation is shown as a single message
    // below the pair rather than as an error on either input, raised on a save attempt and cleared on the next edit
    // or when a stored amount that arrives resolves it.
    const [hasTriedToSaveConflict, setHasTriedToSaveConflict] = useState(false);
    const getHasAmountConflict = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.RULES_REQUIRE_RECEIPTS_FORM>) =>
        receiptEnabled &&
        itemizedEnabled &&
        convertToBackendAmount(Number(values.maxExpenseAmountNoReceipt) || 0) > convertToBackendAmount(Number(values.maxExpenseAmountNoItemizedReceipt) || 0);

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.RULES_REQUIRE_RECEIPTS_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.RULES_REQUIRE_RECEIPTS_FORM> => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.RULES_REQUIRE_RECEIPTS_FORM> = {};

        if (!receiptEnabled && !itemizedEnabled) {
            return errors;
        }

        const emptyAmountError = translate('workspace.rules.requireReceipts.emptyAmountError');

        if (receiptEnabled && !values.maxExpenseAmountNoReceipt?.trim()) {
            errors.maxExpenseAmountNoReceipt = emptyAmountError;
        }

        if (itemizedEnabled && !values.maxExpenseAmountNoItemizedReceipt?.trim()) {
            errors.maxExpenseAmountNoItemizedReceipt = emptyAmountError;
        }

        return errors;
    };

    const clearAmountConflictError = () => setHasTriedToSaveConflict(false);

    const handleSubmit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.RULES_REQUIRE_RECEIPTS_FORM>) => {
        // Checked here rather than in `validate` because this runs only on a real save. The message is shown once
        // below the pair instead of on either field, and the inputs clear it again on the next edit.
        if (getHasAmountConflict(values)) {
            setHasTriedToSaveConflict(true);
            return;
        }

        const receiptChanged = receiptEnabled !== initialReceiptEnabled || (receiptEnabled && values.maxExpenseAmountNoReceipt !== initialReceiptAmount);
        const itemizedChanged = itemizedEnabled !== initialItemizedEnabled || (itemizedEnabled && values.maxExpenseAmountNoItemizedReceipt !== initialItemizedAmount);

        if (!receiptChanged && !itemizedChanged) {
            Navigation.goBack();
            return;
        }

        const receiptValue = receiptEnabled ? values.maxExpenseAmountNoReceipt : '';
        const itemizedValue = itemizedEnabled ? values.maxExpenseAmountNoItemizedReceipt : '';

        // Only one of the two calls below should carry this, otherwise both requests would ask the backend to
        // complete the same onboarding task with a different reportActionID, creating a duplicate completion.
        let reviewWorkspaceSettingsTaskData = getReviewWorkspaceSettingsTaskCompletion();
        const updateReceipt = () => {
            setPolicyMaxExpenseAmountNoReceipt(policyID, receiptValue, policy?.maxExpenseAmountNoReceipt, reviewWorkspaceSettingsTaskData);
            reviewWorkspaceSettingsTaskData = {};
        };
        const updateItemized = () => {
            setPolicyMaxExpenseAmountNoItemizedReceipt(policyID, itemizedValue, policy?.maxExpenseAmountNoItemizedReceipt, reviewWorkspaceSettingsTaskData);
            reviewWorkspaceSettingsTaskData = {};
        };

        if (receiptChanged && itemizedChanged) {
            // The two amounts are saved as separate requests, and each is validated on the server against the OTHER
            // amount still stored there, under the invariant "require-receipt amount <= require-itemized-receipt amount".
            // Send the update that keeps that invariant true first, so no intermediate server state is ever rejected.
            const oldReceiptCents = policy?.maxExpenseAmountNoReceipt ?? 0;
            const newItemizedCents = itemizedValue === '' ? CONST.DISABLED_MAX_EXPENSE_VALUE : convertToBackendAmount(Number(itemizedValue));
            // Sending the itemized update first is safe unless it would lower the itemized amount below the receipt
            // amount still on the server; in that (lowering) case send the receipt update first instead.
            const itemizedFirstIsSafe = oldReceiptCents === CONST.DISABLED_MAX_EXPENSE_VALUE || newItemizedCents >= oldReceiptCents;
            if (itemizedFirstIsSafe) {
                updateItemized();
                updateReceipt();
            } else {
                updateReceipt();
                updateItemized();
            }
        } else if (receiptChanged) {
            updateReceipt();
        } else if (itemizedChanged) {
            updateItemized();
        }
        Navigation.setNavigationActionToMicrotaskQueue(Navigation.goBack);
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.RULES}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
                testID="RulesRequireReceiptsPage"
            >
                <HeaderWithBackButtonAndTitle title={translate('workspace.rules.requireReceipts.title')} />
                <FormProvider
                    ref={formRef}
                    style={[styles.flexGrow1, styles.ph5]}
                    formID={ONYXKEYS.FORMS.RULES_REQUIRE_RECEIPTS_FORM}
                    onSubmit={handleSubmit}
                    validate={validate}
                    submitButtonText={translate('workspace.rules.requireReceipts.saveRule')}
                    // onSubmit returns early when the two amounts conflict, and nothing external ever flips the loading
                    // flag back off on this screen, so the default press-loading spinner would stick and swallow every
                    // later press. Opt out so the button stays live after a blocked save (same reason as PIN.tsx).
                    shouldShowLoadingImmediatelyOnPress={false}
                    enabledWhenOffline
                    addBottomSafeAreaPadding
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.REQUIRE_RECEIPTS_SAVE}
                >
                    {({inputValues}) => (
                        <>
                            <Text style={[styles.textNormal, styles.textSupporting, styles.lh20, styles.pv2]}>{translate('workspace.rules.requireReceipts.description')}</Text>

                            <ToggleSettingOptionRow
                                title={translate('workspace.rules.requireReceipts.requireReceipt')}
                                switchAccessibilityLabel={translate('workspace.rules.requireReceipts.requireReceipt')}
                                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.REQUIRE_RECEIPT_SWITCH}
                                shouldPlaceSubtitleBelowSwitch
                                wrapperStyle={styles.pv3}
                                isActive={receiptEnabled}
                                pendingAction={policy?.pendingFields?.maxExpenseAmountNoReceipt}
                                errors={policy?.errorFields?.maxExpenseAmountNoReceipt ?? undefined}
                                onCloseError={() => clearPolicyErrorField(policyID, 'maxExpenseAmountNoReceipt')}
                                onToggle={(newValue) => {
                                    setEditedReceiptEnabled(newValue);
                                    clearAmountConflictError();
                                    if (!newValue) {
                                        formRef.current?.resetFormFieldError(INPUT_IDS.MAX_EXPENSE_AMOUNT_NO_RECEIPT);
                                    }
                                }}
                            />
                            {receiptEnabled && (
                                <View style={styles.pv2}>
                                    <InputWrapper
                                        InputComponent={AmountFormInline}
                                        inputID={INPUT_IDS.MAX_EXPENSE_AMOUNT_NO_RECEIPT}
                                        currency={policyCurrency}
                                        defaultValue={initialReceiptAmount}
                                        shouldFollowStoredValue
                                        label={translate('workspace.rules.requireReceipts.requireAboveAmount')}
                                        onValueChange={() => {
                                            // Otherwise a stored change that turns the switch off would discard the amount
                                            setEditedReceiptEnabled(true);
                                            clearAmountConflictError();
                                        }}
                                    />
                                </View>
                            )}

                            <View style={[styles.sectionDividerLine, styles.mv3]} />

                            <ToggleSettingOptionRow
                                title={translate('workspace.rules.requireReceipts.requireItemizedReceipt')}
                                switchAccessibilityLabel={translate('workspace.rules.requireReceipts.requireItemizedReceipt')}
                                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.REQUIRE_ITEMIZED_RECEIPT_SWITCH}
                                shouldPlaceSubtitleBelowSwitch
                                wrapperStyle={styles.pv3}
                                isActive={itemizedEnabled}
                                pendingAction={policy?.pendingFields?.maxExpenseAmountNoItemizedReceipt}
                                errors={policy?.errorFields?.maxExpenseAmountNoItemizedReceipt ?? undefined}
                                onCloseError={() => clearPolicyErrorField(policyID, 'maxExpenseAmountNoItemizedReceipt')}
                                onToggle={(newValue) => {
                                    setEditedItemizedEnabled(newValue);
                                    clearAmountConflictError();
                                    if (!newValue) {
                                        formRef.current?.resetFormFieldError(INPUT_IDS.MAX_EXPENSE_AMOUNT_NO_ITEMIZED_RECEIPT);
                                    }
                                }}
                            />
                            {itemizedEnabled && (
                                <View style={styles.pv2}>
                                    <InputWrapper
                                        InputComponent={AmountFormInline}
                                        inputID={INPUT_IDS.MAX_EXPENSE_AMOUNT_NO_ITEMIZED_RECEIPT}
                                        currency={policyCurrency}
                                        defaultValue={initialItemizedAmount}
                                        shouldFollowStoredValue
                                        label={translate('workspace.rules.requireReceipts.requireAboveAmount')}
                                        onValueChange={() => {
                                            setEditedItemizedEnabled(true);
                                            clearAmountConflictError();
                                        }}
                                    />
                                </View>
                            )}

                            {hasTriedToSaveConflict && getHasAmountConflict(inputValues) && (
                                <FormHelpMessage
                                    style={styles.mt2}
                                    message={translate('workspace.rules.requireReceipts.receiptAmountGreaterThanItemizedError')}
                                />
                            )}
                        </>
                    )}
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

function RulesRequireReceiptsPage(props: RulesRequireReceiptsPageProps) {
    // Unsaved edits belong to one workspace
    return (
        <RulesRequireReceiptsPageContent
            key={props.route.params.policyID}
            // eslint-disable-next-line react/jsx-props-no-spreading
            {...props}
        />
    );
}

export default RulesRequireReceiptsPage;
