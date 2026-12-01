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
import type {ConnectionName} from '@src/types/onyx/Policy';
import type IconAsset from '@src/types/utils/IconAsset';

import React from 'react';
import {View} from 'react-native';

import MultiSelect from './MultiSelect';

const integrationConnectionNames = CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES;
const connectionByExportLabel = new Map<string, ConnectionName>([
    ...integrationConnectionNames.map((name) => [CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[name].toLowerCase(), name] as const),
    [CONST.EXPORT_LABELS.NETSUITE_QUICKSTART.toLowerCase(), CONST.POLICY.CONNECTIONS.NAME.NETSUITE],
    [CONST.EXPORT_LABELS.INTACCT.toLowerCase(), CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT],
    [CONST.EXPORT_LABELS.CERTINIA.toLowerCase(), CONST.POLICY.CONNECTIONS.NAME.CERTINIA],
]);

type ExportedToSelectorProps = SearchFilterCommonProps<string[] | undefined> & {
    policyID: Filter | undefined;
};

function ExportedToSelector({value = [], policyID, selectionListTextInputStyle, selectionListStyle, autoFocus, footer, onChange}: ExportedToSelectorProps) {
    const styles = useThemeStyles();
    const {localeCompare, translate} = useLocalize();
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
        'OdooSquare',
        'GustoSquare',
        'Export',
        'Table',
        'TablePencil',
    ]);
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);

    const connectedIntegrationNames = getConnectedIntegrationNamesForPolicies(policies, policyID);

    const policiesToLoadTemplatesFrom = getAllPolicyValues(policyID, ONYXKEYS.COLLECTION.POLICY, policies);
    const exportTemplates = useCombinedExportTemplates(policiesToLoadTemplatesFrom);

    const getSmallIconForExportOption = (icon: IconAsset) => (
        <View style={[styles.mr3, styles.alignItemsCenter, styles.justifyContentCenter, StyleUtils.getWidthAndHeightStyle(variables.w28, variables.h28)]}>
            <Icon
                src={icon}
                fill={theme.icon}
                width={variables.iconSizeNormal}
                height={variables.iconSizeNormal}
            />
        </View>
    );
    const getIntegrationIconForExportOption = (label: string, connectionName?: ConnectionName) => {
        const normalizedLabel = label.toLowerCase();
        const isIntuitEnterpriseSuite = normalizedLabel === CONST.EXPORT_LABELS.INTUIT_ENTERPRISE_SUITE.toLowerCase();
        const icon = isIntuitEnterpriseSuite ? expensifyIcons.IntuitSquare : getIntegrationIcon(connectionName ?? connectionByExportLabel.get(normalizedLabel), expensifyIcons);
        return icon ? (
            <View style={[styles.mr3, styles.alignItemsCenter, styles.justifyContentCenter]}>
                <Icon
                    src={icon}
                    width={variables.iconSizeXLarge}
                    height={variables.iconSizeXLarge}
                    additionalStyles={[StyleUtils.getAvatarBorderStyle(CONST.AVATAR_SIZE.DEFAULT, CONST.AVATAR_SHAPE.CIRCLE)]}
                />
            </View>
        ) : (
            getSmallIconForExportOption(expensifyIcons.Export)
        );
    };

    const exportedToPickerOptions = (() => {
        const integrationConnectionNamesSet = new Set<string>(integrationConnectionNames);

        const connectedIntegrationPickerItems = integrationConnectionNames
            .filter((connectionName) => connectedIntegrationNames.has(connectionName))
            .flatMap((connectionName) => {
                const searchValues = getExportLabelsForConnection(connectionName, policiesToLoadTemplatesFrom);
                return searchValues.map((searchValue) => ({
                    text: searchValue,
                    accessibilityLabel: translate('search.exportIntegrationAccessibilityLabel', searchValue),
                    value: searchValue,
                    leftElement: getIntegrationIconForExportOption(searchValue, connectionName),
                }));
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
                accessibilityLabel: translate('search.exportTemplateAccessibilityLabel', displayName),
                value: filterValue,
                leftElement: getSmallIconForExportOption(isStandardTemplate ? expensifyIcons.Table : expensifyIcons.TablePencil),
            });
        }

        // Saved destinations can outlive connections and cached templates.
        for (const selectedValue of value) {
            if (usedPickerValueKeys.has(selectedValue)) {
                continue;
            }
            const displayName = getExportedToDisplayName(selectedValue);
            const isTemplate = selectedValue.startsWith(EXPORT_TEMPLATE_SEARCH_PREFIX);
            standardAndIntegrationCustomTemplatePickerItems.push({
                text: displayName,
                accessibilityLabel: translate(isTemplate ? 'search.exportTemplateAccessibilityLabel' : 'search.exportIntegrationAccessibilityLabel', displayName),
                value: selectedValue,
                leftElement: isTemplate ? getSmallIconForExportOption(expensifyIcons.TablePencil) : getIntegrationIconForExportOption(displayName),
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
