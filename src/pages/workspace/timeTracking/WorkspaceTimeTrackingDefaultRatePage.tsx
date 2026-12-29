import AmountFormInline from '@components/AmountFormAdapters/AmountFormInline';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {setPolicyTimeTrackingDefaultRate} from '@libs/actions/Policy/Policy';
import {convertToFrontendAmountAsString} from '@libs/CurrencyUtils';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {getDefaultTimeTrackingRate} from '@libs/PolicyUtils';
import {getFieldRequiredErrors} from '@libs/ValidationUtils';

import Navigation from '@navigation/Navigation';
import type {SettingsNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import {policyTimeTrackingSelector} from '@src/selectors/Policy';
import INPUT_IDS from '@src/types/form/WorkspaceTimeTrackingDefaultRateForm';

import React from 'react';

type WorkspaceTimeTrackingDefaultRatePageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.TIME_TRACKING_DEFAULT_RATE>;

function WorkspaceTimeTrackingDefaultRatePage({
    route: {
        params: {policyID},
    },
}: WorkspaceTimeTrackingDefaultRatePageProps) {
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput();
    const styles = useThemeStyles();
    const {getCurrencyDecimals} = useCurrencyListActions();

    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {selector: policyTimeTrackingSelector});
    const currency = policy?.outputCurrency ?? CONST.CURRENCY.USD;

    if (!policy) {
        return <FullScreenLoadingIndicator />;
    }

    const storedRate = convertToFrontendAmountAsString(getDefaultTimeTrackingRate(policy), getCurrencyDecimals(currency));

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.IS_TIME_TRACKING_ENABLED}
        >
            <ScreenWrapper testID="WorkspaceTimeTrackingDefaultRatePage">
                <HeaderWithBackButtonAndTitle title={translate('workspace.moreFeatures.timeTracking.defaultHourlyRate')} />
                <FormProvider
                    formID={ONYXKEYS.FORMS.WORKSPACE_TIME_TRACKING_DEFAULT_RATE_FORM}
                    submitButtonText={translate('common.save')}
                    onSubmit={(values) => {
                        if (values[INPUT_IDS.RATE] !== storedRate) {
                            setPolicyTimeTrackingDefaultRate(policyID, Number.parseFloat(values[INPUT_IDS.RATE]));
                        }
                        Navigation.dismissModal();
                    }}
                    style={[styles.flex1, styles.mh5]}
                    enabledWhenOffline
                    validate={(values) => getFieldRequiredErrors(values, [INPUT_IDS.RATE], translate)}
                >
                    <InputWrapper
                        label={translate('workspace.moreFeatures.timeTracking.defaultHourlyRate')}
                        InputComponent={AmountFormInline}
                        inputID={INPUT_IDS.RATE}
                        currency={currency}
                        defaultValue={storedRate}
                        shouldFollowStoredValue
                        ref={inputCallbackRef}
                    />
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceTimeTrackingDefaultRatePage;
