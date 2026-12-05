import Icon from '@components/Icon';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import Text from '@components/Text';
import EducationalTooltip from '@components/Tooltip/EducationalTooltip';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {dismissProductTraining} from '@libs/actions/Welcome';
import {getRequireFieldsFieldCouplingTooltipKey, isRequireFieldsFieldCouplingDisabled, REQUIRE_FIELDS_COUPLING_TOOLTIP_NAMES} from '@libs/RequireFieldsRulesUtils';
import type {FieldRequirementsDirection} from '@libs/RequireFieldsRulesUtils';
import isProductTrainingElementDismissed from '@libs/TooltipUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {RequireFieldsRuleForm, RequireFieldsRuleSettingFieldKey} from '@src/types/form/RequireFieldsRuleForm';
import type {PolicyCategory} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

import FieldRequirementsDirectionToggle from './FieldRequirementsDirectionToggle';

type FieldRequirementSettingRowProps = {
    fieldKey: RequireFieldsRuleSettingFieldKey;
    label: string;
    setting: FieldRequirementsDirection;
    effectiveForm: RequireFieldsRuleForm | undefined;
    category: PolicyCategory | undefined;
    /** Fields the user toggled directly, used only for educational coupling tooltips. */
    couplingInteractionFields: Set<RequireFieldsRuleSettingFieldKey>;
    canWriteRules: boolean;
    onSelectSetting: (fieldKey: RequireFieldsRuleSettingFieldKey, setting: FieldRequirementsDirection) => void;
};

function FieldRequirementSettingRow({fieldKey, label, setting, effectiveForm, category, couplingInteractionFields, canWriteRules, onSelectSetting}: FieldRequirementSettingRowProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Close', 'Lightbulb']);
    const [dismissedProductTraining] = useOnyx(ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING);

    const isCouplingDisabled = isRequireFieldsFieldCouplingDisabled(fieldKey, effectiveForm, category);
    const couplingTooltipKey = getRequireFieldsFieldCouplingTooltipKey(fieldKey, effectiveForm, category, couplingInteractionFields);
    const couplingTooltip = couplingTooltipKey ? translate(`workspace.rules.requireFieldsRule.${couplingTooltipKey}`) : undefined;
    const couplingTooltipName = couplingTooltipKey ? REQUIRE_FIELDS_COUPLING_TOOLTIP_NAMES[couplingTooltipKey] : undefined;
    const shouldDisplayCouplingTooltip = !!couplingTooltip && !!couplingTooltipName && !isProductTrainingElementDismissed(couplingTooltipName, dismissedProductTraining);

    const hideCouplingTooltip = (isDismissedUsingCloseButton = false) => {
        if (!couplingTooltipName) {
            return;
        }

        dismissProductTraining(couplingTooltipName, isDismissedUsingCloseButton);
    };

    const renderCouplingTooltipContent = () => {
        return (
            <View fsClass={CONST.FULLSTORY.CLASS.UNMASK}>
                <View style={[styles.alignItemsCenter, styles.flexRow, styles.justifyContentCenter, styles.textAlignCenter, styles.gap3, styles.pv2, styles.ph2]}>
                    <Icon
                        src={expensifyIcons.Lightbulb}
                        fill={theme.tooltipHighlightText}
                        width={variables.iconSizeNormal}
                        height={variables.iconSizeNormal}
                    />
                    <View style={[styles.flexShrink1]}>
                        <Text style={styles.productTrainingTooltipText}>{couplingTooltip}</Text>
                    </View>
                    <PressableWithoutFeedback
                        sentryLabel={CONST.SENTRY_LABEL.PRODUCT_TRAINING.TOOLTIP}
                        shouldUseAutoHitSlop
                        accessibilityLabel={translate('common.noThanks')}
                        role={CONST.ROLE.BUTTON}
                        onPress={() => hideCouplingTooltip(true)}
                    >
                        <Icon
                            src={expensifyIcons.Close}
                            fill={theme.icon}
                            width={variables.iconSizeSemiSmall}
                            height={variables.iconSizeSemiSmall}
                        />
                    </PressableWithoutFeedback>
                </View>
            </View>
        );
    };

    const handleSelectSetting = (newSetting: FieldRequirementsDirection) => {
        if (!canWriteRules || isCouplingDisabled) {
            return;
        }

        onSelectSetting(fieldKey, newSetting);
    };

    const isDisabled = !canWriteRules || isCouplingDisabled;

    const rowContent = (
        <View style={[styles.ph5, styles.pv3, styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween, styles.gap3]}>
            <Text style={[styles.flexShrink1, styles.pr3, styles.alignSelfCenter]}>{label}</Text>
            <FieldRequirementsDirectionToggle
                direction={setting}
                disabled={isDisabled}
                onSelect={handleSelectSetting}
            />
        </View>
    );

    if (!couplingTooltip) {
        return rowContent;
    }

    return (
        <EducationalTooltip
            shouldRender
            shouldDisplayTooltip={shouldDisplayCouplingTooltip}
            renderTooltipContent={renderCouplingTooltipContent}
            wrapperStyle={styles.productTrainingTooltipWrapper}
            anchorAlignment={{horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT, vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM}}
            shiftHorizontal={variables.mileageRateTooltipShiftHorizontal}
            shiftVertical={variables.mileageRateTooltipShiftVertical}
            onTooltipPress={() => hideCouplingTooltip()}
            shouldHideOnScroll
        >
            {rowContent}
        </EducationalTooltip>
    );
}

export default FieldRequirementSettingRow;
