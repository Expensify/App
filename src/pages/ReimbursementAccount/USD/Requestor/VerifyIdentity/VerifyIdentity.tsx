import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import InteractiveStepWrapper from '@components/InteractiveStepWrapper';
import Onfido from '@components/Onfido';
import type {OnfidoData} from '@components/Onfido/types';
import ScrollView from '@components/ScrollView';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import Growl from '@libs/Growl';

import {clearOnfidoToken, updateReimbursementAccountDraft, verifyIdentityForBankAccount} from '@userActions/BankAccounts';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {isOnfidoSetupCompleteSelector} from '@selectors/ReimbursementAccount';
import React, {useEffect, useRef, useState} from 'react';
import Onyx from 'react-native-onyx';

type VerifyIdentityProps = {
    /** Goes to the previous step */
    onBackButtonPress: () => void;

    /** Navigates to the next step */
    onSubmit?: () => void;
};

const ONFIDO_ERROR_DISPLAY_DURATION = 10000;

function VerifyIdentity({onBackButtonPress, onSubmit}: VerifyIdentityProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const [isOnfidoSetupComplete] = useOnyx(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {selector: isOnfidoSetupCompleteSelector});
    const [onfidoToken] = useOnyx(ONYXKEYS.ONFIDO_TOKEN);
    const [onfidoKey, setOnfidoKey] = useState(() => Math.floor(Math.random() * 1000000));

    const isOnfidoAlreadyComplete = useRef(isOnfidoSetupComplete);
    const onSubmitRef = useRef(onSubmit);

    // If Onfido is already complete (e.g. direct URL navigation), skip to next step
    useEffect(() => {
        if (!isOnfidoAlreadyComplete.current) {
            return;
        }
        onSubmitRef.current?.();
    }, []);

    const completeOnfidoVerification = async (onfidoData: OnfidoData) => {
        const [reimbursementAccount, onfidoApplicantID] = await Onyx.multiGet([ONYXKEYS.REIMBURSEMENT_ACCOUNT, ONYXKEYS.ONFIDO_APPLICANT_ID]);
        const policyID = reimbursementAccount?.achData?.policyID;
        const bankAccountID = reimbursementAccount?.achData?.bankAccountID;
        verifyIdentityForBankAccount(Number(bankAccountID), {...onfidoData, applicantID: onfidoApplicantID}, policyID);
        updateReimbursementAccountDraft({isOnfidoSetupComplete: true});
        onSubmit?.();
    };

    const handleOnfidoError = () => {
        // In case of any unexpected error we log it to the server, show a growl, and return the user back to the requestor step so they can try again.
        Growl.error({bodyText: translate('onfidoStep.genericError'), duration: ONFIDO_ERROR_DISPLAY_DURATION});
        clearOnfidoToken();
        onBackButtonPress();
    };

    const handleOnfidoUserExit = (isUserInitiated?: boolean) => {
        if (isUserInitiated) {
            clearOnfidoToken();
            onBackButtonPress();
        } else {
            setOnfidoKey(Math.floor(Math.random() * 1000000));
        }
    };

    return (
        <InteractiveStepWrapper
            wrapperID="VerifyIdentity"
            headerTitle={translate('onfidoStep.verifyIdentity')}
            handleBackButtonPress={onBackButtonPress}
            startStepIndex={3}
            stepNames={CONST.BANK_ACCOUNT.STEP_NAMES}
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <FullPageOfflineBlockingView addBottomSafeAreaPadding>
                <ScrollView contentContainerStyle={styles.flex1}>
                    <Onfido
                        key={onfidoKey}
                        sdkToken={onfidoToken ?? ''}
                        onUserExit={handleOnfidoUserExit}
                        onError={handleOnfidoError}
                        onSuccess={completeOnfidoVerification}
                    />
                </ScrollView>
            </FullPageOfflineBlockingView>
        </InteractiveStepWrapper>
    );
}

export default VerifyIdentity;
