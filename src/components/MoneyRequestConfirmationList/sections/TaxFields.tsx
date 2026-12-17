import type {AmountEditingRef} from '@components/AmountEditingController';
import AmountFormField from '@components/AmountFormField';
import DropdownField from '@components/DropdownField';
import DropdownFieldRow from '@components/DropdownFieldRow';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {useConfirmationFields} from '@components/MoneyRequestConfirmationFields/context';
import {SELECTION_LIST_POPOVER_HEADER_HEIGHT} from '@components/SelectionListPopoverHeader';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {setDraftHasUserEdits, setMoneyRequestTaxAmount} from '@libs/actions/IOU/MoneyRequest';
import {convertToBackendAmount, convertToFrontendAmountAsString, getLocalizedCurrencySymbol} from '@libs/CurrencyUtils';
import {isMovingTransactionFromTrackExpense} from '@libs/IOUUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getCalculatedTaxAmount, getEnabledTaxRateCount, getTaxAmount, getTaxRateTitle} from '@libs/TransactionUtils';

import {setDraftSplitTransaction} from '@userActions/IOU/Split';
import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import type {IOUAction, IOUType} from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import {authTokenTypeSelector} from '@selectors/Session';
import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import ExpenseFieldContainer from './ExpenseFieldContainer';
import {useExpenseFormLayout} from './ExpenseFormLayoutContext';
import {taxSliceSelector} from './selectors';
import TaxFieldDropdown from './TaxFieldDropdown';
import useTransactionSelector from './useTransactionSelector';

type TaxFieldsProps = {
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyForMovingExpenses: OnyxEntry<OnyxTypes.Policy>;
    iouCurrencyCode: string | undefined;
    canModifyTaxFields: boolean;
    didConfirm: boolean;
    transactionID: string | undefined;
    action: IOUAction;
    iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
    reportID: string;
    formError: string;

    /** The tax amount entry of the errors a blocked confirm revealed, from `getConfirmationFieldErrors` */
    taxAmountError: TranslationPaths | undefined;
};

function TaxFields({policy, policyForMovingExpenses, iouCurrencyCode, canModifyTaxFields, didConfirm, transactionID, action, iouType, reportID, formError, taxAmountError}: TaxFieldsProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {shouldUseDropdownRows} = useExpenseFormLayout();
    const styles = useThemeStyles();
    const {translate, preferredLocale} = useLocalize();
    const {convertToDisplayString, getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const {isEditingSplitBill, isDiscardModalVisible, setEmptyTaxAmountTransactionID, fieldViewRefs, onActiveFieldChange} = useConfirmationFields();
    const taxAmountFieldRef = useRef<AmountEditingRef>(null);
    const taxAmountInputRef = useRef<BaseTextInputRef | null>(null);

    const taxSlice = useTransactionSelector(transactionID, taxSliceSelector);

    const transactionForHelpers = taxSlice as OnyxEntry<OnyxTypes.Transaction>;

    const shouldDisplayTaxRateError = formError === 'violations.taxOutOfPolicy';
    const isMovingCurrentTransactionFromTrackExpense = isMovingTransactionFromTrackExpense(action);
    const taxRatesPolicy = !policy?.taxRates && isMovingCurrentTransactionFromTrackExpense ? policyForMovingExpenses : policy;
    const taxRates = taxRatesPolicy?.taxRates;
    const taxAmount = getTaxAmount(transactionForHelpers, false);
    const effectiveCurrency = iouCurrencyCode ?? CONST.CURRENCY.USD;
    const decimals = getCurrencyDecimals(effectiveCurrency);
    const formattedTaxAmount = convertToDisplayString(taxAmount, effectiveCurrency);
    const taxAmountInput = convertToFrontendAmountAsString(taxAmount, decimals);
    const taxRateTitle = getTaxRateTitle(translate, policy, transactionForHelpers, isMovingCurrentTransactionFromTrackExpense, policyForMovingExpenses);

    const taxAmountInputKey = `${taxSlice?.taxCode}-${taxSlice?.taxValue}-${taxSlice?.amount}-${effectiveCurrency}`;

    // The field errors carry only a translation key, so the limit the over-the-limit message names is formatted here.
    const maxTaxAmount = getCalculatedTaxAmount(policy, transactionForHelpers, effectiveCurrency, decimals);
    let taxAmountErrorText = '';
    if (taxAmountError === 'iou.error.invalidTaxAmount') {
        taxAmountErrorText = translate(taxAmountError, convertToDisplayString(maxTaxAmount, effectiveCurrency));
    } else if (taxAmountError) {
        taxAmountErrorText = translate(taxAmountError);
    }

    // Converts the raw text from the tax amount input into a backend (smallest-currency-unit) amount,
    // treating an empty field as 0. Kept in one place so the parsing rules can't drift between call sites.
    const toBackendTaxAmount = (input: string) => (input.trim() === '' ? 0 : convertToBackendAmount(Number.parseFloat(input)));

    const saveTaxAmount = async (newAmount: string) => {
        if (!transactionID) {
            return;
        }

        const taxAmountInSmallestCurrencyUnits = toBackendTaxAmount(newAmount);

        setEmptyTaxAmountTransactionID?.(newAmount.trim() === '' ? transactionID : undefined);

        // When editing a split expense, persist directly to the split draft so that
        // SplitBillDetailsPage and completeSplitBill read the latest value.
        if (isEditingSplitBill) {
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces a useOnyx read that never used the Search snapshot, since the confirmation fields mount outside SearchScopeProvider
            const [splitDraftTransaction, savedTransaction] = await Onyx.multiGet([
                `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`,
                `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            ]);
            const baseTransaction = !isEmptyObject(splitDraftTransaction) ? splitDraftTransaction : savedTransaction;
            setDraftSplitTransaction(translate, transactionID, baseTransaction, {taxAmount: taxAmountInSmallestCurrencyUnits}, getCurrencyDecimals, getCurrencySymbol);
            return;
        }

        setMoneyRequestTaxAmount(transactionID, taxAmountInSmallestCurrencyUnits);
        setDraftHasUserEdits(transactionID);
    };

    useEffect(() => {
        // Compare the numeric value rather than the formatted string. An in-progress edit such as "5.0" (or an
        // empty field) represents the same stored amount as the re-padded "5.00", so it must not be overwritten
        // while the user is typing. Only refresh the field when the stored tax amount genuinely differs (e.g. the
        // tax rate changed and the amount was recalculated externally).
        const currentInput = taxAmountFieldRef.current?.getNumber();
        if (currentInput !== undefined) {
            const currentBackendAmount = toBackendTaxAmount(currentInput);
            if (currentBackendAmount === taxAmount) {
                return;
            }
        }
        taxAmountFieldRef.current?.updateNumber(taxAmountInput);
        setEmptyTaxAmountTransactionID?.(undefined);
    }, [taxAmount, taxAmountInput, setEmptyTaxAmountTransactionID]);

    useEffect(() => {
        if (canModifyTaxFields) {
            return () => setEmptyTaxAmountTransactionID?.(undefined);
        }
        setEmptyTaxAmountTransactionID?.(undefined);
    }, [canModifyTaxFields, setEmptyTaxAmountTransactionID]);

    const canSaveFromThisForm = action !== CONST.IOU.ACTION.EDIT || isEditingSplitBill;
    const hasEnabledTaxRates = getEnabledTaxRateCount(taxRates?.taxes ?? {}) > 0;
    const shouldOpenInDropdown = !!transactionID && !!taxRatesPolicy && canSaveFromThisForm && hasEnabledTaxRates;

    const openTaxRatePage = () => {
        if (!transactionID) {
            return;
        }

        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_TAX_RATE.getRoute(action, iouType, transactionID, reportID)));
    };

    const openTaxAmountPage = () => {
        if (!transactionID) {
            return;
        }

        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_TAX_AMOUNT.getRoute(action, iouType, transactionID, reportID)));
    };

    // Only ever rendered in place of the editable amount field, so the row is never interactive and never opens
    // the tax-amount page: it reads the amount out for a user who cannot change it. Being non-interactive, the
    // dropdown-row form renders it as a disabled field rather than as one waiting to be filled in.
    const readOnlyTaxAmountRow = shouldUseDropdownRows ? (
        <ExpenseFieldContainer>
            <DropdownFieldRow
                name={translate('iou.taxAmount')}
                value={formattedTaxAmount}
                onPress={openTaxAmountPage}
                isDisabled={didConfirm}
                isInteractive={false}
                testID={`${taxRates?.name}_amount`}
                sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.TAX_AMOUNT_FIELD}
            />
        </ExpenseFieldContainer>
    ) : (
        <MenuItemField
            key={`${taxRates?.name}_amount`}
            testID={`${taxRates?.name}_amount`}
            value={formattedTaxAmount}
            name={translate('iou.taxAmount')}
            onPress={canModifyTaxFields ? openTaxAmountPage : undefined}
            isDisabled={didConfirm}
            sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.TAX_AMOUNT_FIELD}
        />
    );

    return (
        <>
            {shouldUseDropdownRows ? (
                <ExpenseFieldContainer>
                    <DropdownField
                        name={taxRates?.name ?? translate('iou.taxRate')}
                        value={taxRateTitle}
                        errorText={shouldDisplayTaxRateError ? translate(formError as TranslationPaths) : ''}
                        onPress={openTaxRatePage}
                        onOpen={onActiveFieldChange}
                        shouldOpenInDropdown={shouldOpenInDropdown && canModifyTaxFields && !didConfirm}
                        listHeaderHeight={SELECTION_LIST_POPOVER_HEADER_HEIGHT}
                        renderDropdown={(dropdownProps) =>
                            !!transactionID && (
                                <TaxFieldDropdown
                                    {...dropdownProps}
                                    transactionID={transactionID}
                                    policy={taxRatesPolicy}
                                    selectedTaxRate={taxRateTitle}
                                />
                            )
                        }
                        isDisabled={didConfirm}
                        isInteractive={canModifyTaxFields}
                        testID={`${taxRates?.name}_rate`}
                        sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.TAX_RATE_FIELD}
                    />
                </ExpenseFieldContainer>
            ) : (
                <MenuItem.Root
                    key={`${taxRates?.name}_rate`}
                    testID={`${taxRates?.name}_rate`}
                    onPress={canModifyTaxFields ? callIfAuthenticated(openTaxRatePage, session) : undefined}
                    isDisabled={didConfirm}
                    sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.TAX_RATE_FIELD}
                >
                    <MenuItemField.Row
                        name={taxRates?.name ?? ''}
                        value={taxRateTitle}
                    >
                        {shouldDisplayTaxRateError && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                        {canModifyTaxFields && <MenuItem.Chevron />}
                    </MenuItemField.Row>
                    {shouldDisplayTaxRateError && (
                        <MenuItem.HelpText
                            isError
                            message={translate(formError as TranslationPaths)}
                        />
                    )}
                </MenuItem.Root>
            )}
            {canModifyTaxFields ? (
                <View
                    ref={fieldViewRefs?.taxAmount}
                    style={[styles.mh4, styles.mv2]}
                >
                    <AmountFormField
                        ref={taxAmountFieldRef}
                        key={taxAmountInputKey}
                        value={taxAmountInput}
                        decimals={decimals}
                        errorText={taxAmountErrorText}
                        onInputChange={saveTaxAmount}
                    >
                        <AmountFormField.Input
                            ref={taxAmountInputRef}
                            label={translate('iou.taxAmount')}
                            accessibilityLabel={translate('iou.taxAmount')}
                            prefixCharacter={getLocalizedCurrencySymbol(preferredLocale, effectiveCurrency) ?? ''}
                            submitBehavior="blurAndSubmit"
                            disabled={didConfirm}
                            // The input reads `readOnly` over `disabled`, so the confirmed lock has to be repeated here.
                            readOnly={didConfirm || isDiscardModalVisible}
                            onFocus={() => onActiveFieldChange?.(taxAmountInputRef)}
                        />
                    </AmountFormField>
                </View>
            ) : (
                readOnlyTaxAmountRow
            )}
        </>
    );
}

export default TaxFields;
