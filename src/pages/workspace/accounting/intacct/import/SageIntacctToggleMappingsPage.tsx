import Accordion from '@components/Accordion';
import ConnectionLayout from '@components/ConnectionLayout';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import RenderHTML from '@components/RenderHTML';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearSageIntacctErrorField, updateSageIntacctMappingValue} from '@libs/actions/connections/SageIntacct';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {areSettingsInErrorFields, getRequiredSageIntacctMapping, isSageIntacctMappingAvailable, settingsPendingAction} from '@libs/PolicyUtils';

import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {SageIntacctMappingName, SageIntacctMappingValue} from '@src/types/onyx/Policy';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import {authTokenTypeSelector} from '@selectors/Session';
import {Str} from 'expensify-common';
import React, {useEffect, useState} from 'react';
import {View} from 'react-native';
import {useSharedValue} from 'react-native-reanimated';

type SageIntacctToggleMappingsPageProps = WithPolicyConnectionsProps & {
    route: {
        params: {
            policyID: string;
            mapping: SageIntacctMappingName;
        };
    };
};

const IMPORT_MAPPING_SWITCH_SENTRY_LABELS: Record<SageIntacctMappingName, SentryLabel> = {
    [CONST.SAGE_INTACCT_CONFIG.MAPPINGS.DEPARTMENTS]: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.IMPORT_DEPARTMENTS_SWITCH,
    [CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CLASSES]: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.IMPORT_CLASSES_SWITCH,
    [CONST.SAGE_INTACCT_CONFIG.MAPPINGS.LOCATIONS]: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.IMPORT_LOCATIONS_SWITCH,
    [CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CUSTOMERS]: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.IMPORT_CUSTOMERS_SWITCH,
    [CONST.SAGE_INTACCT_CONFIG.MAPPINGS.PROJECTS]: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.IMPORT_PROJECTS_SWITCH,
    [CONST.SAGE_INTACCT_CONFIG.MAPPINGS.TASKS]: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.IMPORT_TASKS_SWITCH,
    [CONST.SAGE_INTACCT_CONFIG.MAPPINGS.COST_TYPES]: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.IMPORT_COST_TYPES_SWITCH,
};

type DisplayTypeTranslationKeys = {
    titleKey: TranslationPaths;
    descriptionKey: TranslationPaths;
};

function getDisplayTypeTranslationKeys(displayType?: SageIntacctMappingValue): DisplayTypeTranslationKeys | undefined {
    switch (displayType) {
        case CONST.SAGE_INTACCT_MAPPING_VALUE.DEFAULT: {
            return {titleKey: 'workspace.intacct.employeeDefault', descriptionKey: 'workspace.intacct.employeeDefaultDescription'};
        }
        case CONST.SAGE_INTACCT_MAPPING_VALUE.TAG: {
            return {titleKey: 'workspace.common.tags', descriptionKey: 'workspace.intacct.displayedAsTagDescription'};
        }
        case CONST.SAGE_INTACCT_MAPPING_VALUE.REPORT_FIELD: {
            return {titleKey: 'workspace.common.reportFields', descriptionKey: 'workspace.intacct.displayedAsReportFieldDescription'};
        }
        default: {
            return undefined;
        }
    }
}

function getSwitchSubtitleTranslationKey(mappingName: SageIntacctMappingName, isLocked: boolean): TranslationPaths | undefined {
    switch (mappingName) {
        case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.TASKS: {
            return isLocked ? 'workspace.intacct.tasksRequireProjects' : 'workspace.intacct.tasksDescription';
        }
        case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.COST_TYPES: {
            return isLocked ? 'workspace.intacct.costTypesRequireTasks' : 'workspace.intacct.costTypesDescription';
        }
        default: {
            return undefined;
        }
    }
}

function SageIntacctToggleMappingsPage({policy, route}: SageIntacctToggleMappingsPageProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {translate} = useLocalize();
    const styles = useThemeStyles();

    const mappingName = route.params.mapping;
    const policyID = policy?.id;
    const config = policy?.connections?.intacct?.config;
    const requiredMapping = getRequiredSageIntacctMapping(mappingName);
    // Mappings that require another one have no value until an admin turns them on, and can only be imported as tags
    const isImportMappingEnable = requiredMapping
        ? config?.mappings?.[mappingName] === CONST.SAGE_INTACCT_MAPPING_VALUE.TAG
        : config?.mappings?.[mappingName] !== CONST.SAGE_INTACCT_MAPPING_VALUE.NONE;
    // An enabled mapping is never locked, so admins can always turn it off
    const isSwitchLocked = !!requiredMapping && !isImportMappingEnable && config?.mappings?.[requiredMapping] !== CONST.SAGE_INTACCT_MAPPING_VALUE.TAG;
    const switchSubtitleTranslationKey = getSwitchSubtitleTranslationKey(mappingName, isSwitchLocked);
    const isAccordionExpanded = useSharedValue(isImportMappingEnable);
    const shouldAnimateAccordionSection = useSharedValue(false);

    // We are storing translation keys in the local state for animation purposes.
    // Otherwise, the values change to undefined immediately after clicking, before the closing animation finishes,
    // resulting in a janky animation effect.
    const [translationKeys, setTranslationKey] = useState<DisplayTypeTranslationKeys | undefined>(undefined);

    useEffect(() => {
        if (!isImportMappingEnable) {
            return;
        }
        setTranslationKey(getDisplayTypeTranslationKeys(config?.mappings?.[mappingName]));
    }, [isImportMappingEnable, config?.mappings, mappingName]);

    return (
        <ConnectionLayout
            displayName="SageIntacctToggleMappingsPage"
            headerTitleAlreadyTranslated={Str.UCFirst(translate('workspace.intacct.mappingTitle', mappingName))}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT}
            onBackButtonPress={() => Navigation.goBack(ROUTES.POLICY_ACCOUNTING_SAGE_INTACCT_IMPORT.getRoute(policyID))}
            shouldBeForceBlocked={!isSageIntacctMappingAvailable(policy, mappingName)}
        >
            <View style={[styles.flexRow, styles.alignItemsCenter, styles.w100, styles.mb5, styles.ph5, styles.flexRow]}>
                <RenderHTML html={translate('workspace.intacct.toggleImportTitle', translate('workspace.intacct.mappingTitle', mappingName))} />
            </View>
            <ToggleSettingOptionRow
                title={translate('workspace.accounting.import')}
                subtitle={switchSubtitleTranslationKey ? translate(switchSubtitleTranslationKey) : undefined}
                switchAccessibilityLabel={`${translate('workspace.accounting.import')} ${translate('workspace.intacct.mappingTitle', mappingName)}`}
                switchSentryLabel={IMPORT_MAPPING_SWITCH_SENTRY_LABELS[mappingName]}
                shouldPlaceSubtitleBelowSwitch
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive={isImportMappingEnable}
                disabled={isSwitchLocked}
                onToggle={(enabled) => {
                    const mappingValue = enabled ? CONST.SAGE_INTACCT_MAPPING_VALUE.TAG : CONST.SAGE_INTACCT_MAPPING_VALUE.NONE;
                    updateSageIntacctMappingValue(policyID, mappingName, mappingValue, config?.mappings);
                    isAccordionExpanded.set(enabled);
                    shouldAnimateAccordionSection.set(true);
                }}
                pendingAction={settingsPendingAction([mappingName], config?.pendingFields)}
                errors={getLatestErrorField(config ?? {}, mappingName)}
                onCloseError={() => clearSageIntacctErrorField(policyID, mappingName)}
            />
            {!requiredMapping && (
                <Accordion
                    isExpanded={isAccordionExpanded}
                    isToggleTriggered={shouldAnimateAccordionSection}
                >
                    <OfflineWithFeedback pendingAction={settingsPendingAction([mappingName], config?.pendingFields)}>
                        <MenuItem.Root
                            onPress={callIfAuthenticated(() => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_SAGE_INTACCT_MAPPINGS_TYPE.getRoute(policyID, mappingName)), session)}
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.MAPPING_TYPE}
                        >
                            <MenuItemField.Row
                                name={translate('workspace.common.displayedAs')}
                                value={translationKeys?.titleKey ? translate(translationKeys?.titleKey) : undefined}
                            >
                                {areSettingsInErrorFields([mappingName], config?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                                <MenuItem.Chevron />
                            </MenuItemField.Row>
                            {!!translationKeys?.descriptionKey && <MenuItem.HelpText message={translate(translationKeys.descriptionKey)} />}
                        </MenuItem.Root>
                    </OfflineWithFeedback>
                </Accordion>
            )}
        </ConnectionLayout>
    );
}

export default withPolicyConnections(SageIntacctToggleMappingsPage);
