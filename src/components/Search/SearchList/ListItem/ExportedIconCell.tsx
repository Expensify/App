import Icon from '@components/Icon';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {isStandardExportTemplateLabel} from '@libs/AccountingUtils';
import {getOriginalMessage, isExportedToIntegrationAction} from '@libs/ReportActionsUtils';

import CONST from '@src/CONST';
import type {ReportAction} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

type ExportedIconCellProps = {
    reportActions?: ReportAction[];
};

function ExportedIconCell({reportActions}: ExportedIconCellProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();

    const actions = reportActions ?? [];
    const icons = useMemoizedLazyExpensifyIcons([
        'NetSuiteSquare',
        'XeroSquare',
        'IntacctSquare',
        'QBOSquare',
        'IntuitSquare',
        'Table',
        'TablePencil',
        'ZenefitsSquare',
        'BillComSquare',
        'CertiniaSquare',
        'RilletSquare',
        'DualEntrySquare',
        'CampfireSquare',
        'DigitsSquare',
        'ZohoBooksSquare',
        'OdooSquare',
        'CountSquare',
    ]);

    let isExportedToStandardTemplate = false;
    let isExportedToCustomTemplate = false;
    let isExportedToNetsuite = false;
    let isExportedToXero = false;
    let isExportedToIntacct = false;
    let isExportedToQuickbooksOnline = false;
    let isExportedToQuickbooksDesktop = false;
    let isExportedToIntuitEnterpriseSuite = false;
    let isExportedToCertinia = false;
    let isExportedToRillet = false;
    let isExportedToDualEntry = false;
    let isExportedToCampfire = false;
    let isExportedToDigits = false;
    let isExportedToZohoBooks = false;
    let isExportedToOdoo = false;
    let isExportedToCount = false;
    let isExportedToBillCom = false;
    let isExportedToZenefits = false;

    for (const action of actions) {
        if (action.actionName === CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_CSV) {
            isExportedToStandardTemplate = true;
        }

        if (isExportedToIntegrationAction(action)) {
            const message = getOriginalMessage(action);
            const label = message?.label;
            const type = message?.type;
            // CSV template exports reuse this action with the template name as the label, so a template named after an integration must not show that integration's icon
            if (type === CONST.EXPORT_TEMPLATE) {
                if (!!label && isStandardExportTemplateLabel(label)) {
                    isExportedToStandardTemplate = true;
                } else {
                    isExportedToCustomTemplate = true;
                }
                continue;
            }

            isExportedToXero = isExportedToXero || label === CONST.EXPORT_LABELS.XERO;
            isExportedToNetsuite = isExportedToNetsuite || label === CONST.EXPORT_LABELS.NETSUITE;
            isExportedToQuickbooksOnline = isExportedToQuickbooksOnline || label === CONST.EXPORT_LABELS.QBO;
            isExportedToQuickbooksDesktop = isExportedToQuickbooksDesktop || label === CONST.EXPORT_LABELS.QBD;
            isExportedToIntuitEnterpriseSuite = isExportedToIntuitEnterpriseSuite || label === CONST.EXPORT_LABELS.INTUIT_ENTERPRISE_SUITE;
            isExportedToZenefits = isExportedToZenefits || label === CONST.EXPORT_LABELS.ZENEFITS;
            isExportedToBillCom = isExportedToBillCom || label === CONST.EXPORT_LABELS.BILLCOM;
            isExportedToCertinia = isExportedToCertinia || label === CONST.EXPORT_LABELS.CERTINIA;
            isExportedToRillet = isExportedToRillet || label === CONST.EXPORT_LABELS.RILLET;
            isExportedToDualEntry = isExportedToDualEntry || label === CONST.EXPORT_LABELS.DUALENTRY;
            isExportedToCampfire = isExportedToCampfire || label === CONST.EXPORT_LABELS.CAMPFIRE;
            isExportedToDigits = isExportedToDigits || label === CONST.EXPORT_LABELS.DIGITS;
            isExportedToZohoBooks = isExportedToZohoBooks || label === CONST.EXPORT_LABELS.ZOHO_BOOKS;
            isExportedToOdoo = isExportedToOdoo || label === CONST.EXPORT_LABELS.ODOO;
            isExportedToCount = isExportedToCount || label === CONST.EXPORT_LABELS.COUNT;
            isExportedToIntacct = isExportedToIntacct || label === CONST.EXPORT_LABELS.INTACCT || label === CONST.EXPORT_LABELS.SAGE_INTACCT;
        }
    }

    const integrationIconStyle = StyleUtils.getAvatarBorderStyle(CONST.AVATAR_SIZE.XXX_SMALL, CONST.AVATAR_SHAPE.CIRCLE);

    return (
        <View style={[styles.flexRow, styles.gap2]}>
            {isExportedToStandardTemplate && (
                <Icon
                    src={icons.Table}
                    fill={theme.icon}
                    size={CONST.ICON_SIZE.SMALL}
                />
            )}
            {isExportedToCustomTemplate && (
                <Icon
                    src={icons.TablePencil}
                    fill={theme.icon}
                    size={CONST.ICON_SIZE.SMALL}
                />
            )}
            {isExportedToNetsuite && (
                <Icon
                    src={icons.NetSuiteSquare}
                    size={CONST.ICON_SIZE.SMALL}
                    additionalStyles={[integrationIconStyle]}
                />
            )}
            {isExportedToXero && (
                <Icon
                    src={icons.XeroSquare}
                    size={CONST.ICON_SIZE.SMALL}
                    additionalStyles={[integrationIconStyle]}
                />
            )}
            {isExportedToIntacct && (
                <Icon
                    src={icons.IntacctSquare}
                    size={CONST.ICON_SIZE.SMALL}
                    additionalStyles={[integrationIconStyle]}
                />
            )}
            {(isExportedToQuickbooksOnline || isExportedToQuickbooksDesktop) && (
                <Icon
                    src={icons.QBOSquare}
                    size={CONST.ICON_SIZE.SMALL}
                    additionalStyles={[integrationIconStyle]}
                />
            )}
            {isExportedToIntuitEnterpriseSuite && (
                <Icon
                    src={icons.IntuitSquare}
                    size={CONST.ICON_SIZE.SMALL}
                    additionalStyles={[integrationIconStyle]}
                />
            )}
            {isExportedToCertinia && (
                <Icon
                    src={icons.CertiniaSquare}
                    size={CONST.ICON_SIZE.SMALL}
                    additionalStyles={[integrationIconStyle]}
                />
            )}
            {isExportedToRillet && (
                <Icon
                    src={icons.RilletSquare}
                    size={CONST.ICON_SIZE.SMALL}
                    additionalStyles={[integrationIconStyle]}
                />
            )}
            {isExportedToDualEntry && (
                <Icon
                    src={icons.DualEntrySquare}
                    size={CONST.ICON_SIZE.SMALL}
                    additionalStyles={[integrationIconStyle]}
                />
            )}
            {isExportedToCampfire && (
                <Icon
                    src={icons.CampfireSquare}
                    size={CONST.ICON_SIZE.SMALL}
                    additionalStyles={[integrationIconStyle]}
                />
            )}
            {isExportedToDigits && (
                <Icon
                    src={icons.DigitsSquare}
                    size={CONST.ICON_SIZE.SMALL}
                    additionalStyles={[integrationIconStyle]}
                />
            )}
            {isExportedToZohoBooks && (
                <Icon
                    src={icons.ZohoBooksSquare}
                    size={CONST.ICON_SIZE.SMALL}
                    additionalStyles={[integrationIconStyle]}
                />
            )}
            {isExportedToOdoo && (
                <Icon
                    src={icons.OdooSquare}
                    size={CONST.ICON_SIZE.SMALL}
                    additionalStyles={[integrationIconStyle]}
                />
            )}
            {isExportedToCount && (
                <Icon
                    src={icons.CountSquare}
                    size={CONST.ICON_SIZE.SMALL}
                    additionalStyles={[integrationIconStyle]}
                />
            )}
            {isExportedToBillCom && (
                <Icon
                    src={icons.BillComSquare}
                    size={CONST.ICON_SIZE.SMALL}
                    additionalStyles={[integrationIconStyle]}
                />
            )}
            {isExportedToZenefits && (
                <Icon
                    src={icons.ZenefitsSquare}
                    size={CONST.ICON_SIZE.SMALL}
                    additionalStyles={[integrationIconStyle]}
                />
            )}
        </View>
    );
}

export default ExportedIconCell;
