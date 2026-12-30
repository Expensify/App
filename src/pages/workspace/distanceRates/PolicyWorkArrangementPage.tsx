import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import WorkArrangementSelector from '@components/WorkArrangementSelector';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {hasOfficeWorkArrangement} from '@libs/PolicyUtils';

import type {SettingsNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import {clearPolicyCommuterExclusionsErrors, setPolicyWorkArrangement} from '@userActions/Policy/DistanceRate';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import React, {useState} from 'react';

type PolicyWorkArrangementPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DISTANCE_RATES_WORK_ARRANGEMENT>;

function PolicyWorkArrangementPage({route}: PolicyWorkArrangementPageProps) {
    const policyID = route.params.policyID;
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const [draftIsOffice, setDraftIsOffice] = useState<boolean>();
    const isWorkArrangementEnabled = isBetaEnabled(CONST.BETAS.COMMUTER_EXCLUSIONS) && isBetaEnabled(CONST.BETAS.COMMUTER_EXCLUSIONS_ARRANGEMENTS);

    const [policyData] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        selector: (policy) => ({
            isOfficeWorkArrangement: hasOfficeWorkArrangement(policy?.commuterExclusions),
            storedIsOfficeWorkArrangement: policy?.commuterExclusions?.isOfficeWorkArrangement,
            isHomeAndOfficeMethod: policy?.commuterExclusions?.method === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE,
            pendingFields: policy?.pendingFields,
            errorFields: policy?.errorFields,
        }),
    });

    const onSelect = (isOffice: boolean) => {
        if (!isWorkArrangementEnabled || !policyData?.isHomeAndOfficeMethod || isOffice === policyData.isOfficeWorkArrangement) {
            return;
        }
        // The selected option follows the effective arrangement, but a failed save has to put back whatever the
        // workspace actually had, which is nothing at all until an admin saves one.
        setPolicyWorkArrangement(policyID, isOffice, policyData.storedIsOfficeWorkArrangement);
        Navigation.goBack();
    };

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_DISTANCE_RATES_ENABLED}
            shouldBeBlocked={!isWorkArrangementEnabled || !policyData?.isHomeAndOfficeMethod}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                style={[styles.defaultModalContainer]}
                testID="PolicyWorkArrangementPage"
                shouldEnableMaxHeight
            >
                <HeaderWithBackButtonAndTitle title={translate('workspace.distanceRates.commuterExclusions.workArrangement.title')} />
                <OfflineWithFeedback
                    errors={getLatestErrorField(policyData ?? {}, 'commuterExclusions')}
                    pendingAction={policyData?.pendingFields?.commuterExclusions}
                    errorRowStyles={styles.mh5}
                    onClose={() => clearPolicyCommuterExclusionsErrors(policyID)}
                    style={styles.flex1}
                    contentContainerStyle={styles.flex1}
                >
                    <ScrollView
                        contentContainerStyle={styles.flexGrow1}
                        addBottomSafeAreaPadding
                    >
                        <WorkArrangementSelector
                            isOffice={draftIsOffice ?? policyData?.isOfficeWorkArrangement}
                            onSelect={setDraftIsOffice}
                        />
                    </ScrollView>
                    <FixedFooter addBottomSafeAreaPadding>
                        <Button
                            sentryLabel={CONST.SENTRY_LABEL.SELECTION_LIST.CONFIRM_BUTTON}
                            variant={CONST.BUTTON_VARIANT.SUCCESS}
                            size={CONST.BUTTON_SIZE.LARGE}
                            isDisabled={draftIsOffice === undefined || draftIsOffice === policyData?.isOfficeWorkArrangement}
                            onPress={() => {
                                if (draftIsOffice === undefined) {
                                    return;
                                }
                                onSelect(draftIsOffice);
                            }}
                        >
                            <Button.KeyboardShortcut />
                            <Button.Text>{translate('common.save')}</Button.Text>
                        </Button>
                    </FixedFooter>
                </OfflineWithFeedback>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default PolicyWorkArrangementPage;
