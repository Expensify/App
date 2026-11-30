import Icon from '@components/Icon';
import type {Filter, SearchFilterCommonProps} from '@components/Search/types';

import useCombinedExportTemplates from '@hooks/useCombinedExportTemplates';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {
    EXPORT_TEMPLATE_SEARCH_PREFIX,
    getExportLabelsForConnection,
    getExportedToDisplayName,
    getExportTemplateSearchValue,
    getStandardExportTemplateDisplayName,
    isStandardExportTemplate,
} from '@libs/AccountingUtils';
import {getIntegrationIcon} from '@libs/ReportUtils';
import {getAllPolicyValues, getConnectedIntegrationNamesForPolicies} from '@libs/SearchQueryUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type IconAsset from '@src/types/utils/IconAsset';

import React from 'react';
import {View} from 'react-native';

import MultiSelect from './MultiSelect';

type ExportedToSelectorProps = SearchFilterCommonProps<string[] | undefined> & {
    policyID: Filter | undefined;
};

function ExportedToSelector({value = [], policyID, selectionListTextInputStyle, selectionListStyle, autoFocus, footer, onChange}: ExportedToSelectorProps) {
    const styles = useThemeStyles();
    const {localeCompare} = useLocalize();
    const StyleUtils = useStyleUtils();
    const theme = useTheme();
    const expensifyIcons = useMemoizedLazyExpensifyIcons([
        'XeroSquare',
        'QBOSquare',
        'IntuitSquare',
        'NetSuiteSquare',
        'IntacctSquare',
        'QBDSquare',
        'CertiniaSquare',
        'RilletSquare',
        'DualEntrySquare',
        'CampfireSquare',
        'DigitsSquare',
        'ZohoBooksSquare',
        'BusinessCentralSquare',
        'GustoSquare',
        'Table',
        'TablePencil',
    ]);
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);

    const connectedIntegrationNames = getConnectedIntegrationNamesForPolicies(policies, policyID);

    const policiesToLoadTemplatesFrom = getAllPolicyValues(policyID, ONYXKEYS.COLLECTION.POLICY, policies);
    const exportTemplates = useCombinedExportTemplates(policiesToLoadTemplatesFrom);

    const integrationConnectionNames = CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES;

    const tableIconForExportOption = (tableIcon: IconAsset) => (
        <View style={[styles.mr3, styles.alignItemsCenter, styles.justifyContentCenter, StyleUtils.getWidthAndHeightStyle(variables.w28, variables.h28)]}>
            <Icon
                src={tableIcon}
                fill={theme.icon}
                width={variables.iconSizeNormal}
                height={variables.iconSizeNormal}
            />
        </View>
    );
    const exportedToPickerOptions = (() => {
        const integrationConnectionNamesSet = new Set<string>(integrationConnectionNames);

        const connectedIntegrationPickerItems = integrationConnectionNames
            .filter((connectionName) => connectedIntegrationNames.has(connectionName))
            .flatMap((connectionName) => {
                const searchValues = getExportLabelsForConnection(connectionName, policiesToLoadTemplatesFrom);
                return searchValues.map((searchValue) => {
                    const isIntuitEnterpriseSuite = searchValue === CONST.EXPORT_LABELS.INTUIT_ENTERPRISE_SUITE;
                    const icon = isIntuitEnterpriseSuite ? expensifyIcons.IntuitSquare : getIntegrationIcon(connectionName, expensifyIcons);
                    return {
                        text: searchValue,
                        accessibilityLabel: `${CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.EXPORTED_TO}:${searchValue}`,
                        value: searchValue,
                        leftElement: icon ? (
                            <View style={[styles.mr3, styles.alignItemsCenter, styles.justifyContentCenter]}>
                                <Icon
                                    src={icon}
                                    width={variables.iconSizeXLarge}
                                    height={variables.iconSizeXLarge}
                                    additionalStyles={[StyleUtils.getAvatarBorderStyle(CONST.AVATAR_SIZE.DEFAULT, CONST.AVATAR_SHAPE.CIRCLE)]}
                                />
                            </View>
                        ) : (
                            tableIconForExportOption(expensifyIcons.Table)
                        ),
                    };
                });
            });

        const usedPickerValueKeys = new Set(connectedIntegrationPickerItems.map((item) => item.value));

        const standardAndIntegrationCustomTemplatePickerItems = [];

        for (const template of exportTemplates) {
            if (!template.templateName || integrationConnectionNamesSet.has(template.templateName)) {
                continue;
            }

            const displayName = template.name ?? template.templateName ?? '';

            // Standard templates are filtered on by the label the backend records for them, while custom templates are filtered on by their display name
            const isStandardTemplate = isStandardExportTemplate(template.templateName);
            const templateLabel = isStandardTemplate ? getStandardExportTemplateDisplayName(template.templateName) : displayName;
            const filterValue = getExportTemplateSearchValue(templateLabel);
            if (usedPickerValueKeys.has(filterValue)) {
                continue;
            }

            usedPickerValueKeys.add(filterValue);
            standardAndIntegrationCustomTemplatePickerItems.push({
                text: displayName,
                accessibilityLabel: `${CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.EXPORTED_TO_TEMPLATE}:${displayName}`,
                value: filterValue,
                leftElement: tableIconForExportOption(isStandardTemplate ? expensifyIcons.Table : expensifyIcons.TablePencil),
            });
        }

        // Saved destinations can outlive connections and cached templates.
        for (const selectedValue of value) {
            if (usedPickerValueKeys.has(selectedValue)) {
                continue;
            }
            const displayName = getExportedToDisplayName(selectedValue);
            const isTemplate = selectedValue.startsWith(EXPORT_TEMPLATE_SEARCH_PREFIX);
            const filterKey = isTemplate ? CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.EXPORTED_TO_TEMPLATE : CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.EXPORTED_TO;
            standardAndIntegrationCustomTemplatePickerItems.push({
                text: displayName,
                accessibilityLabel: `${filterKey}:${displayName}`,
                value: selectedValue,
                leftElement: tableIconForExportOption(isTemplate ? expensifyIcons.TablePencil : expensifyIcons.Table),
            });
        }

        return [...connectedIntegrationPickerItems, ...standardAndIntegrationCustomTemplatePickerItems];
    })();
    const selectedExportedTo = exportedToPickerOptions.filter((option) => value.includes(option.value));
    const sortedExportedToPickerOptions = exportedToPickerOptions.toSorted((a, b) => localeCompare(a.text.toString(), b.text.toString()));

    return (
        <MultiSelect
            value={selectedExportedTo}
            items={sortedExportedToPickerOptions}
            isSearchable={exportedToPickerOptions.length >= CONST.STANDARD_LIST_ITEM_LIMIT}
            isNegatable
            autoFocus={autoFocus}
            selectionListTextInputStyle={selectionListTextInputStyle}
            selectionListStyle={selectionListStyle}
            footer={footer}
            onChange={(exportedTo) => onChange(exportedTo.map((e) => e.value))}
        />
    );
}

export default ExportedToSelector;
