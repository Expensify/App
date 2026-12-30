import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useGoBackIfFocused from '@hooks/useGoBackIfFocused';
import useLocalize from '@hooks/useLocalize';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateMergeATSFilters} from '@libs/actions/connections/merge/ATS';
import {isMergeConnected} from '@libs/merge/MergeUtils';
import {getConnectedATSProvider, getMergeATSFilterLabel} from '@libs/merge/RecruitingUtils';
import type {MergeATSFilterType} from '@libs/merge/RecruitingUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MergeATSFiltersNavigatorParamList} from '@libs/Navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import React, {useState} from 'react';
import {View} from 'react-native';

import {useMergeATSFiltersDraftActions, useMergeATSFiltersDraftState} from './MergeATSFiltersDraftContext';

type MergeATSFiltersPageProps = PlatformStackScreenProps<MergeATSFiltersNavigatorParamList, typeof SCREENS.WORKSPACE.RECRUITING_MERGE_IMPORT_SETTINGS>;

function MergeATSFiltersPage({
    route: {
        params: {policyID},
    },
}: MergeATSFiltersPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const goBackIfFocused = useGoBackIfFocused();

    const policy = usePolicy(policyID);
    const mergeATS = policy?.connections?.merge_ats;
    const savedFilters = mergeATS?.config?.filters;
    const [errorKey, setErrorKey] = useState<TranslationPaths>();

    const filters = useMergeATSFiltersDraftState(policyID);
    const {setFilter} = useMergeATSFiltersDraftActions();

    // A freshly enabled dimension has no values yet, so a toggle is on when it has values or was switched on by the admin
    const [switchedOnFilters, setSwitchedOnFilters] = useState<Partial<Record<MergeATSFilterType, boolean>>>({});

    const providerName = getConnectedATSProvider(policy)?.displayName ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.merge_ats;

    const filterRows: Array<{filterType: MergeATSFilterType; toggleTitle: string; rowDescription: string; switchSentryLabel: SentryLabel; rowSentryLabel: SentryLabel}> = [
        {
            filterType: CONST.MERGE.ATS_FILTER_TYPE.STAGES,
            toggleTitle: translate('workspace.recruiting.filters.stages.toggleTitle'),
            rowDescription: translate('workspace.recruiting.filters.stages.title'),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RECRUITING.MERGE_ATS_STAGES_FILTER_SWITCH,
            rowSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RECRUITING.MERGE_ATS_FILTER_ROW.STAGES,
        },
        {
            filterType: CONST.MERGE.ATS_FILTER_TYPE.TAGS,
            toggleTitle: translate('workspace.recruiting.filters.tags.toggleTitle'),
            rowDescription: translate('workspace.recruiting.filters.tags.title'),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RECRUITING.MERGE_ATS_TAGS_FILTER_SWITCH,
            rowSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RECRUITING.MERGE_ATS_FILTER_ROW.TAGS,
        },
        {
            filterType: CONST.MERGE.ATS_FILTER_TYPE.OFFICES,
            toggleTitle: translate('workspace.recruiting.filters.offices.toggleTitle'),
            rowDescription: translate('workspace.recruiting.filters.offices.title'),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RECRUITING.MERGE_ATS_OFFICES_FILTER_SWITCH,
            rowSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RECRUITING.MERGE_ATS_FILTER_ROW.OFFICES,
        },
    ];

    const hasRequiredFilter = !!filters.tags?.length || !!filters.stages?.length;

    const toggleFilter = (filterType: MergeATSFilterType, isEnabled: boolean) => {
        setSwitchedOnFilters((previous) => ({...previous, [filterType]: isEnabled}));
        setFilter(filterType, []);
    };

    const handleSave = () => {
        if (!hasRequiredFilter) {
            setErrorKey('workspace.recruiting.filters.enableJobStagesOrTags');
            return;
        }

        updateMergeATSFilters(policyID, filters, savedFilters);
        goBackIfFocused();
    };

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.IS_RECRUITING_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.ACCOUNTING}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
            shouldBeBlocked={!!policy && !isMergeConnected(policy, CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS)}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                testID="MergeATSFiltersPage"
            >
                <HeaderWithBackButtonAndTitle title={translate('workspace.recruiting.importSettings')} />
                <ScrollView contentContainerStyle={styles.flexGrow1}>
                    <Text style={[styles.ph5, styles.mb5, styles.textSupporting]}>{translate('workspace.recruiting.filters.description', providerName)}</Text>
                    <OfflineWithFeedback
                        pendingAction={mergeATS?.config.pendingFields?.filters}
                        contentContainerStyle={[styles.gap3]}
                    >
                        {filterRows.map(({filterType, toggleTitle, rowDescription, switchSentryLabel, rowSentryLabel}, index) => (
                            <React.Fragment key={filterType}>
                                <ToggleSettingOptionRow
                                    title={toggleTitle}
                                    switchAccessibilityLabel={toggleTitle}
                                    switchSentryLabel={switchSentryLabel}
                                    toggleContainerStyles={[styles.pv3, styles.mh5]}
                                    isActive={!!filters[filterType]?.length || !!switchedOnFilters[filterType]}
                                    onToggle={(isEnabled) => toggleFilter(filterType, isEnabled)}
                                    subMenuItems={
                                        <>
                                            <View style={styles.mv3}>
                                                <MenuItemField
                                                    sentryLabel={rowSentryLabel}
                                                    name={rowDescription}
                                                    value={getMergeATSFilterLabel(filterType, filters, mergeATS?.data, translate)}
                                                    onPress={() => Navigation.navigate(ROUTES.WORKSPACE_RECRUITING_MERGE_IMPORT_SETTINGS_FILTER.getRoute(policyID, filterType))}
                                                />
                                            </View>
                                            {index !== filterRows.length - 1 && <View style={[styles.sectionDividerLine, styles.mh5]} />}
                                        </>
                                    }
                                />
                            </React.Fragment>
                        ))}
                    </OfflineWithFeedback>
                </ScrollView>
                <FixedFooter addBottomSafeAreaPadding>
                    {!!errorKey && !hasRequiredFilter && (
                        <FormHelpMessage
                            isError
                            message={translate(errorKey)}
                            style={styles.mb3}
                        />
                    )}
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RECRUITING.MERGE_ATS_FILTERS_SAVE}
                        size={CONST.BUTTON_SIZE.LARGE}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        onPress={handleSave}
                        shouldShowLoadingImmediatelyOnPress={hasRequiredFilter}
                    >
                        <Button.Text>{translate('common.save')}</Button.Text>
                    </Button>
                </FixedFooter>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default MergeATSFiltersPage;
