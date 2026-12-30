import Button from '@components/Button';
import CollapsibleHeaderOnKeyboard from '@components/CollapsibleHeaderOnKeyboard';
import FixedFooter from '@components/FixedFooter';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import StartingWorkArrangementModal from '@components/StartingWorkArrangementModal';
import Text from '@components/Text';
import TextInput from '@components/TextInput';
import TextLink from '@components/TextLink';

import useConfirmModal from '@hooks/useConfirmModal';
import useGoBackIfFocused from '@hooks/useGoBackIfFocused';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePressLoading from '@hooks/usePressLoading';
import useShouldFooterBeInsideList from '@hooks/useShouldFooterBeInsideList';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {hasOfficeLocations} from '@libs/OfficeLocationUtils';
import {getDistanceRateCustomUnit, hasOfficeWorkArrangement} from '@libs/PolicyUtils';
import {getUnitTranslationKey} from '@libs/WorkspaceDisplayUtils';

import type {SettingsNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import {clearPolicyCommuterExclusionsErrors, disablePolicyCommuterExclusions, setPolicyCommuterExclusions} from '@userActions/Policy/DistanceRate';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React, {useState} from 'react';
import {View} from 'react-native';

type PolicyCommuterExclusionsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DISTANCE_RATES_COMMUTER_EXCLUSIONS>;

type ExclusionOptionKey =
    | typeof CONST.POLICY.COMMUTER_EXCLUSION_TYPE.DISABLED
    | typeof CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE
    | typeof CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE;

type ExclusionOption = {
    text: string;
    alternateText: string;
    keyForList: ExclusionOptionKey;
    isSelected: boolean;
    footerContent?: React.ReactNode;
};

function PolicyCommuterExclusionsPage({route}: PolicyCommuterExclusionsPageProps) {
    const policyID = route.params.policyID;
    const styles = useThemeStyles();
    const goBackIfFocused = useGoBackIfFocused();
    // Shared by the button and Enter in the distance input
    const {isLoading: isSaving, startWithLoading} = usePressLoading();
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const shouldFooterBeInsideList = useShouldFooterBeInsideList();
    const isCommuterExclusionsEnabled = isBetaEnabled(CONST.BETAS.COMMUTER_EXCLUSIONS);
    const isWorkArrangementEnabled = isCommuterExclusionsEnabled && isBetaEnabled(CONST.BETAS.COMMUTER_EXCLUSIONS_ARRANGEMENTS);

    const [policyData] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        selector: (policy) => ({
            commuterExclusions: policy?.commuterExclusions,
            unit: getDistanceRateCustomUnit(policy)?.attributes?.unit,
            hasOfficeLocations: hasOfficeLocations(policy),
            pendingFields: policy?.pendingFields,
            errorFields: policy?.errorFields,
        }),
    });
    const workspaceUnit = policyData?.unit ?? CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES;

    const existingCommuterExclusions = policyData?.commuterExclusions;
    const existingMethod = existingCommuterExclusions?.method;

    const initialSelectedKey: ExclusionOptionKey =
        existingMethod === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE || existingMethod === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE
            ? existingMethod
            : CONST.POLICY.COMMUTER_EXCLUSION_TYPE.DISABLED;
    const [selectedKey, setSelectedKey] = useState<ExclusionOptionKey>(initialSelectedKey);
    const confirmModal = useConfirmModal();
    const [fixedDistanceInput, setFixedDistanceInput] = useState<string>(() => (existingCommuterExclusions?.fixedDistance != null ? String(existingCommuterExclusions.fixedDistance) : ''));
    const [inlineError, setInlineError] = useState<string>('');

    // Lowercased to match design copy ("miles" / "kilometers"); the existing translation keys are already lowercase.
    const unitLabel = translate(getUnitTranslationKey(workspaceUnit));

    const goBackToSettings = () => {
        Navigation.goBack(ROUTES.WORKSPACE_DISTANCE_RATES_SETTINGS.getRoute(policyID));
    };

    const goToWorkspaceOverview = () => {
        confirmModal.closeModal();
        Navigation.navigate(ROUTES.WORKSPACE_OVERVIEW.getRoute(policyID));
    };

    const onSelectRow = (item: ExclusionOption) => {
        if (item.keyForList === selectedKey) {
            return;
        }
        if (item.keyForList === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE && !policyData?.hasOfficeLocations) {
            confirmModal.showConfirmModal({
                title: translate('workspace.distanceRates.commuterExclusions.workspaceAddressRequired.title'),
                prompt: (
                    <Text>
                        {translate('workspace.distanceRates.commuterExclusions.workspaceAddressRequired.promptStart')}
                        <TextLink
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.COMMUTER_EXCLUSIONS_WORKSPACE_ADDRESS_LINK}
                            onPress={goToWorkspaceOverview}
                        >
                            {translate('workspace.distanceRates.commuterExclusions.workspaceAddressRequired.linkText')}
                        </TextLink>
                        {translate('workspace.distanceRates.commuterExclusions.workspaceAddressRequired.promptEnd')}
                    </Text>
                ),
                confirmText: translate('workspace.distanceRates.commuterExclusions.workspaceAddressRequired.cta'),
                shouldShowCancelButton: false,
            });
            return;
        }

        if (
            isWorkArrangementEnabled &&
            item.keyForList === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE &&
            existingMethod !== CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE
        ) {
            confirmModal.showModal({
                component: StartingWorkArrangementModal,
                props: {
                    initialIsOffice: hasOfficeWorkArrangement(existingCommuterExclusions),
                    onApply: (isOffice: boolean) => {
                        setSelectedKey(CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE);
                        setInlineError('');
                        setPolicyCommuterExclusions(policyID, CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE, undefined, undefined, existingCommuterExclusions, isOffice);
                    },
                },
            });
            return;
        }

        setSelectedKey(item.keyForList);
        setInlineError('');
    };

    const saveAndGoBack = (saveExclusions: () => void) =>
        startWithLoading(() => {
            saveExclusions();
            goBackIfFocused(ROUTES.WORKSPACE_DISTANCE_RATES_SETTINGS.getRoute(policyID));
        });

    const onSave = () => {
        if (selectedKey === CONST.POLICY.COMMUTER_EXCLUSION_TYPE.DISABLED) {
            if (!existingMethod) {
                goBackToSettings();
                return;
            }
            saveAndGoBack(() => disablePolicyCommuterExclusions(policyID, existingCommuterExclusions));
            return;
        }

        if (selectedKey === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE) {
            if (!policyData?.hasOfficeLocations) {
                return;
            }
            if (existingMethod === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE) {
                goBackToSettings();
                return;
            }
            saveAndGoBack(() => setPolicyCommuterExclusions(policyID, CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE, undefined, undefined, existingCommuterExclusions));
            return;
        }

        const trimmed = fixedDistanceInput.trim();
        const numeric = Number(trimmed);

        if (!trimmed || !Number.isInteger(numeric) || numeric <= 0) {
            setInlineError(translate('workspace.distanceRates.commuterExclusions.errors.distanceMustBePositive'));
            return;
        }

        if (numeric > CONST.POLICY.COMMUTER_EXCLUSION_MAX_DISTANCE) {
            setInlineError(translate('workspace.distanceRates.commuterExclusions.errors.distanceTooLarge'));
            return;
        }

        const isSameDistance = existingMethod === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE && existingCommuterExclusions?.fixedDistance === numeric;
        const isSameUnit = existingCommuterExclusions?.fixedDistanceUnit === workspaceUnit;
        if (isSameDistance && isSameUnit) {
            goBackToSettings();
            return;
        }

        saveAndGoBack(() => setPolicyCommuterExclusions(policyID, CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE, numeric, workspaceUnit, existingCommuterExclusions));
    };

    const isFixedDistanceSelected = selectedKey === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE;

    // Renders the distance input right below the fixed-distance option so the form reads naturally
    // (matches the existing footerContent pattern used by WorkspaceAutoReportingFrequencyPage).
    const fixedDistanceFooter = (
        <View style={[styles.ph5, styles.pt3, styles.pb3]}>
            <TextInput
                label={translate('workspace.distanceRates.commuterExclusions.distanceLabel')}
                accessibilityLabel={translate('workspace.distanceRates.commuterExclusions.distanceLabel')}
                value={fixedDistanceInput}
                onChangeText={(value) => {
                    setFixedDistanceInput(value.replaceAll(/\D/g, ''));
                    if (inlineError) {
                        setInlineError('');
                    }
                }}
                keyboardType={CONST.KEYBOARD_TYPE.NUMBER_PAD}
                suffixCharacter={unitLabel}
                suffixStyle={styles.colorMuted}
                role={CONST.ROLE.PRESENTATION}
                autoFocus={existingMethod !== CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE}
                onSubmitEditing={onSave}
                submitBehavior="submit"
            />
        </View>
    );

    const footer = (
        <FixedFooter addBottomSafeAreaPadding>
            {!!inlineError && (
                <FormHelpMessage
                    message={inlineError}
                    style={styles.mb3}
                />
            )}
            <Button
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.COMMUTER_EXCLUSIONS_SAVE}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                size={CONST.BUTTON_SIZE.LARGE}
                onPress={onSave}
                isLoading={isSaving}
            >
                <Button.Text>{translate('common.save')}</Button.Text>
            </Button>
        </FixedFooter>
    );

    const isHomeAndOfficeSelected = selectedKey === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE;

    const workArrangementFooter = (
        <MenuItemField
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.COMMUTER_EXCLUSIONS_WORK_ARRANGEMENT}
            name={translate('workspace.distanceRates.commuterExclusions.workArrangement.title')}
            value={translate(
                hasOfficeWorkArrangement(existingCommuterExclusions)
                    ? 'workspace.distanceRates.commuterExclusions.workArrangement.officeBasedTitle'
                    : 'workspace.distanceRates.commuterExclusions.workArrangement.noRegularWorkplaceTitle',
            )}
            onPress={() => Navigation.navigate(ROUTES.WORKSPACE_DISTANCE_RATES_WORK_ARRANGEMENT.getRoute(policyID))}
            linkRoute={ROUTES.WORKSPACE_DISTANCE_RATES_WORK_ARRANGEMENT.getRoute(policyID)}
        />
    );

    const options: ExclusionOption[] = [
        {
            text: translate('workspace.distanceRates.commuterExclusions.optionDisabledTitle'),
            alternateText: translate('workspace.distanceRates.commuterExclusions.optionDisabledHelp'),
            keyForList: CONST.POLICY.COMMUTER_EXCLUSION_TYPE.DISABLED,
            isSelected: selectedKey === CONST.POLICY.COMMUTER_EXCLUSION_TYPE.DISABLED,
        },
        {
            text: translate('workspace.distanceRates.commuterExclusions.optionHomeAndOfficeTitle'),
            alternateText: translate('workspace.distanceRates.commuterExclusions.optionHomeAndOfficeHelp'),
            keyForList: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE,
            isSelected: isHomeAndOfficeSelected,
            footerContent: isHomeAndOfficeSelected && isWorkArrangementEnabled ? workArrangementFooter : null,
        },
        {
            text: translate('workspace.distanceRates.commuterExclusions.optionFixedDistanceTitle'),
            alternateText: translate('workspace.distanceRates.commuterExclusions.optionFixedDistanceHelp'),
            keyForList: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
            isSelected: isFixedDistanceSelected,
            footerContent: isFixedDistanceSelected ? fixedDistanceFooter : null,
        },
    ];

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_DISTANCE_RATES_ENABLED}
            shouldBeBlocked={!isCommuterExclusionsEnabled}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                style={[styles.defaultModalContainer]}
                testID="PolicyCommuterExclusionsPage"
                shouldEnableMaxHeight
            >
                <CollapsibleHeaderOnKeyboard>
                    <HeaderWithBackButtonAndTitle
                        title={translate('workspace.distanceRates.commuterExclusions.title')}
                        onBackButtonPress={goBackToSettings}
                    />
                </CollapsibleHeaderOnKeyboard>
                <OfflineWithFeedback
                    errors={getLatestErrorField(policyData ?? {}, 'commuterExclusions')}
                    pendingAction={policyData?.pendingFields?.commuterExclusions}
                    errorRowStyles={styles.mh5}
                    onClose={() => clearPolicyCommuterExclusionsErrors(policyID)}
                    style={styles.flex1}
                    contentContainerStyle={styles.flex1}
                >
                    <SelectionList
                        ListItem={SingleSelectListItem}
                        data={options}
                        onSelectRow={onSelectRow}
                        initiallyFocusedItemKey={selectedKey}
                        shouldSingleExecuteRowSelect
                        shouldUpdateFocusedIndex
                        alternateNumberOfSupportedLines={2}
                        disableKeyboardShortcuts
                        listFooterContent={shouldFooterBeInsideList ? footer : undefined}
                    />
                </OfflineWithFeedback>
                {!shouldFooterBeInsideList && footer}
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default PolicyCommuterExclusionsPage;
