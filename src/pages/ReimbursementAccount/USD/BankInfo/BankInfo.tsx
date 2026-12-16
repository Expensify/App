import ActivityIndicator from '@components/ActivityIndicator';
import InteractiveStepWrapper from '@components/InteractiveStepWrapper';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReimbursementAccountSubmitCallback from '@hooks/useReimbursementAccountSubmitCallback';
import useThemeStyles from '@hooks/useThemeStyles';

import getPlaidOAuthReceivedRedirectURI from '@libs/getPlaidOAuthReceivedRedirectURI';
import {isRecord} from '@libs/ObjectUtils';
import {getBankAccountIDAsNumber} from '@libs/ReimbursementAccountUtils';

import getSubStepValues from '@pages/ReimbursementAccount/utils/getSubStepValues';

import {connectBankAccountManually, connectBankAccountWithPlaid, deletePaymentBankAccount} from '@userActions/BankAccounts';
import {hideBankAccountErrors} from '@userActions/ReimbursementAccount';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';

import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';

import Manual from './subSteps/Manual';
import Plaid from './subSteps/Plaid';

type BankInfoProps = {
    /** Goes to the previous step */
    onBackButtonPress: () => void;

    /** Handles submit button press (URL-based navigation) */
    onSubmit?: () => void;

    policyID?: string;
};

const BANK_INFO_STEP_KEYS = INPUT_IDS.BANK_INFO_STEP;
const receivedRedirectURI = getPlaidOAuthReceivedRedirectURI();

function getStringField(data: Record<string, unknown>, key: string): string | undefined {
    const value = data[key];
    return typeof value === 'string' ? value : undefined;
}

function BankInfo({onBackButtonPress, onSubmit, policyID}: BankInfoProps) {
    const styles = useThemeStyles();
    const [reimbursementAccount] = useOnyx(ONYXKEYS.REIMBURSEMENT_ACCOUNT);
    const [reimbursementAccountDraft] = useOnyx(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT);
    const [plaidLinkToken] = useOnyx(ONYXKEYS.RAM_ONLY_PLAID_LINK_TOKEN);
    const {translate} = useLocalize();
    const markSubmitting = useReimbursementAccountSubmitCallback(onSubmit);

    const redirectedFromPlaidToManualRef = useRef(false);
    const values = getSubStepValues(BANK_INFO_STEP_KEYS, reimbursementAccountDraft, reimbursementAccount ?? {});

    let setupType = reimbursementAccount?.achData?.subStep ?? '';

    const shouldReinitializePlaidLink = plaidLinkToken && receivedRedirectURI && setupType !== CONST.BANK_ACCOUNT.SETUP_TYPE.MANUAL;
    if (shouldReinitializePlaidLink) {
        setupType = CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID;
    }

    const bankAccountID = getBankAccountIDAsNumber(reimbursementAccount?.achData);
    const submit = (submitData: unknown) => {
        if (!isRecord(submitData)) {
            return;
        }
        const routingNumber = getStringField(submitData, BANK_INFO_STEP_KEYS.ROUTING_NUMBER);
        const accountNumber = getStringField(submitData, BANK_INFO_STEP_KEYS.ACCOUNT_NUMBER);
        const bankName = getStringField(submitData, BANK_INFO_STEP_KEYS.BANK_NAME);
        const plaidAccessToken = getStringField(submitData, BANK_INFO_STEP_KEYS.PLAID_ACCESS_TOKEN);
        const plaidMask = getStringField(submitData, BANK_INFO_STEP_KEYS.PLAID_MASK);
        const isSavingsValue = submitData[BANK_INFO_STEP_KEYS.IS_SAVINGS];
        const isSavings = typeof isSavingsValue === 'boolean' ? isSavingsValue : false;

        // Deferred navigation must only be armed when a bank account request was actually sent. The new Chase
        // Plaid flow sends nothing and switches to manual entry instead, so advancing there would move the user
        // to the next step with no bank account created.
        let didStartRequest = false;
        if (setupType === CONST.BANK_ACCOUNT.SETUP_TYPE.MANUAL) {
            connectBankAccountManually(
                bankAccountID,
                {
                    [BANK_INFO_STEP_KEYS.ROUTING_NUMBER]: routingNumber ?? '',
                    [BANK_INFO_STEP_KEYS.ACCOUNT_NUMBER]: accountNumber ?? '',
                    [BANK_INFO_STEP_KEYS.BANK_NAME]: bankName ?? values?.bankName ?? '',
                    [BANK_INFO_STEP_KEYS.PLAID_ACCOUNT_ID]: getStringField(submitData, BANK_INFO_STEP_KEYS.PLAID_ACCOUNT_ID) ?? values?.plaidAccountID,
                    [BANK_INFO_STEP_KEYS.PLAID_ACCESS_TOKEN]: plaidAccessToken ?? values?.plaidAccessToken ?? '',
                    [BANK_INFO_STEP_KEYS.PLAID_MASK]: plaidMask ?? values?.mask ?? '',
                    [BANK_INFO_STEP_KEYS.IS_SAVINGS]: isSavings,
                },
                policyID,
            );
            didStartRequest = true;
        } else if (setupType === CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID) {
            const previousPlaidAccountID = reimbursementAccount?.achData?.plaidAccountID;
            const newPlaidAccountID = getStringField(submitData, BANK_INFO_STEP_KEYS.PLAID_ACCOUNT_ID);
            const plaidAccountIDChanged = !!bankAccountID && !!previousPlaidAccountID && previousPlaidAccountID !== newPlaidAccountID;
            if (plaidAccountIDChanged) {
                deletePaymentBankAccount(bankAccountID, undefined);
            }
            didStartRequest = connectBankAccountWithPlaid(
                plaidAccountIDChanged ? CONST.DEFAULT_NUMBER_ID : bankAccountID,
                {
                    [BANK_INFO_STEP_KEYS.ROUTING_NUMBER]: routingNumber ?? '',
                    [BANK_INFO_STEP_KEYS.ACCOUNT_NUMBER]: accountNumber ?? '',
                    [BANK_INFO_STEP_KEYS.BANK_NAME]: bankName ?? '',
                    [BANK_INFO_STEP_KEYS.PLAID_ACCOUNT_ID]: getStringField(submitData, BANK_INFO_STEP_KEYS.PLAID_ACCOUNT_ID) ?? '',
                    [BANK_INFO_STEP_KEYS.PLAID_ACCESS_TOKEN]: plaidAccessToken ?? '',
                    [BANK_INFO_STEP_KEYS.PLAID_MASK]: plaidMask ?? '',
                    [BANK_INFO_STEP_KEYS.IS_SAVINGS]: isSavings,
                },
                policyID,
            );
        }

        if (!didStartRequest) {
            return;
        }

        markSubmitting();
    };

    const renderBankInfo = () => {
        switch (setupType) {
            case CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID:
                return <Plaid onNext={submit} />;
            case CONST.BANK_ACCOUNT.SETUP_TYPE.MANUAL:
                return <Manual onNext={submit} />;
            default:
                return (
                    <View style={[styles.flex1, styles.alignItemsCenter, styles.justifyContentCenter]}>
                        <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                    </View>
                );
        }
    };

    // Some services user connects to via Plaid return dummy account numbers and routing numbers e.g. Chase
    // In this case we need to redirect user to manual flow to enter real account number and routing number
    // and we need to do it only once so redirectedFromPlaidToManual flag is used
    useEffect(() => {
        if (redirectedFromPlaidToManualRef.current) {
            return;
        }
        if (setupType === CONST.BANK_ACCOUNT.SETUP_TYPE.MANUAL && values.bankName !== '') {
            redirectedFromPlaidToManualRef.current = true;
        }
    }, [setupType, values.bankName]);

    const handleBackButtonPress = () => {
        onBackButtonPress();
        hideBankAccountErrors();
    };

    return (
        <InteractiveStepWrapper
            wrapperID="BankInfo"
            shouldEnablePickerAvoiding={false}
            handleBackButtonPress={handleBackButtonPress}
            headerTitle={translate('bankAccount.bankInfo')}
            startStepIndex={1}
            stepNames={CONST.BANK_ACCOUNT.STEP_NAMES}
        >
            {renderBankInfo()}
        </InteractiveStepWrapper>
    );
}

export default BankInfo;
