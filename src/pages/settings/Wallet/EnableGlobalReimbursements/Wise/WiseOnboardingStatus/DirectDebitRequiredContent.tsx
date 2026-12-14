/**
 * The status page content while Wise waits for the admin to authorize it, on its own hosted page, to debit the bank account.
 */
import ConfirmationPage from '@components/ConfirmationPage';
import FixedFooter from '@components/FixedFooter';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';
import useWiseEmbeddedFlow from '@hooks/useWiseEmbeddedFlow';

import {clearWisePaymentInstrumentError, getWisePaymentInstrumentEmbeddedLink, setWisePaymentInstrument} from '@userActions/Wise';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import React from 'react';

type DirectDebitRequiredContentProps = {
    bankAccountID: number;

    /** The status page's own path, where Wise sends the user when its page ends and which the page's mobile screen opens over */
    statusPath: string;
};

function DirectDebitRequiredContent({bankAccountID, statusPath}: DirectDebitRequiredContentProps) {
    const {embeddedLink, isOffline, openEmbeddedFlow} = useWiseEmbeddedFlow(ONYXKEYS.RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, statusPath, (redirectURL) =>
        getWisePaymentInstrumentEmbeddedLink(bankAccountID, redirectURL),
    );
    const [unsavedPaymentInstrument] = useOnyx(ONYXKEYS.WISE_UNSAVED_PAYMENT_INSTRUMENTS, {selector: (unsavedPaymentInstruments) => unsavedPaymentInstruments?.[bankAccountID]});
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['BankCheck']);

    const unsavedPaymentInstrumentID = unsavedPaymentInstrument?.paymentInstrumentID;
    const errors = isEmptyObject(unsavedPaymentInstrument?.errors) ? embeddedLink?.errors : unsavedPaymentInstrument?.errors;

    return (
        <ConfirmationPage>
            <ConfirmationPage.Content requestErrors={errors}>
                <ConfirmationPage.Illustration illustration={illustrations.BankCheck} />
                <ConfirmationPage.Heading>{translate('walletPage.wiseOnboarding.directDebitRequired.title')}</ConfirmationPage.Heading>
                <ConfirmationPage.Description style={styles.textSupporting}>{translate('walletPage.wiseOnboarding.directDebitRequired.subtitle')}</ConfirmationPage.Description>
            </ConfirmationPage.Content>
            <FixedFooter>
                {/* A read is not queued offline, so the link can only be fetched online, while a save waits in the queue */}
                <ConfirmationPage.PrimaryButton
                    text={translate('common.continue')}
                    isDisabled={isOffline && !unsavedPaymentInstrumentID}
                    isLoading={!!embeddedLink?.isLoading}
                    sentryLabel={CONST.SENTRY_LABEL.WISE_DIRECT_DEBIT_REQUIRED.CONTINUE}
                    onPress={() => {
                        // Wise refuses to authorize the bank account again, so an authorization the server could not record is sent again instead of reopening Wise's page
                        if (unsavedPaymentInstrumentID) {
                            setWisePaymentInstrument(bankAccountID, unsavedPaymentInstrumentID, CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED);
                            return;
                        }
                        clearWisePaymentInstrumentError(bankAccountID);
                        openEmbeddedFlow();
                    }}
                />
            </FixedFooter>
        </ConfirmationPage>
    );
}

export default DirectDebitRequiredContent;
