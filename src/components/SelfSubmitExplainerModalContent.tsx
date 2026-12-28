import {useMemoizedLazyExpensifyIcons, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type IconAsset from '@src/types/utils/IconAsset';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {ValueOf} from 'type-fest';

import React from 'react';
import {View} from 'react-native';

import Button from './Button';
import FeatureTraining from './FeatureTraining';
import {useFeatureTrainingActions} from './FeatureTraining/context';
import HeaderTitle from './HeaderTitle';
import Icon from './Icon';
import MenuItem from './MenuItem';
import PressableWithoutFeedback from './Pressable/PressableWithoutFeedback';
import Tooltip from './Tooltip';

/** Content of the modal that asks who should approve a report the user submitted to themselves on a Submit workspace. */

type SelfSubmitExplainerOption = ValueOf<typeof CONST.SELF_SUBMIT_EXPLAINER_OPTION>;

type OptionRowProps = WithRequiredSentryLabel & {
    illustration: IconAsset;
    title: string;
    description: string;
    onPress: () => void;
};

function OptionRow({illustration, title, description, onPress, sentryLabel}: OptionRowProps) {
    const styles = useThemeStyles();

    return (
        <MenuItem.Root
            onPress={onPress}
            style={[styles.rulesNewMenuItem, styles.mnh0]}
            sentryLabel={sentryLabel}
        >
            <MenuItem.Row>
                <MenuItem.Leading>
                    <View style={[styles.popoverMenuIcon, styles.mr2]}>
                        <Icon
                            src={illustration}
                            width={variables.iconSizeExtraLarge}
                            height={variables.iconSizeExtraLarge}
                        />
                    </View>
                </MenuItem.Leading>
                <MenuItem.Content>
                    <MenuItem.Title>{title}</MenuItem.Title>
                    <MenuItem.Description>{description}</MenuItem.Description>
                </MenuItem.Content>
                <MenuItem.Trailing>
                    <MenuItem.Chevron />
                </MenuItem.Trailing>
            </MenuItem.Row>
        </MenuItem.Root>
    );
}

type SelfSubmitExplainerModalContentProps = {
    /** Called before the modal starts closing, so the caller can act on the option once it has hidden */
    onSelectOption: (option: SelfSubmitExplainerOption) => void;
};

function SelfSubmitExplainerModalContent({onSelectOption}: SelfSubmitExplainerModalContentProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['Close']);
    const illustrations = useMemoizedLazyIllustrations(['BriefcaseHandshake', 'PiggyBank', 'EnvelopeReceipt']);
    const {handleConfirm} = useFeatureTrainingActions();

    const selectOption = (option: SelfSubmitExplainerOption) => {
        onSelectOption(option);
        handleConfirm();
    };

    return (
        <FeatureTraining.Body>
            <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween, styles.gap3, styles.mb3]}>
                <HeaderTitle>
                    <HeaderTitle.Text>{translate('iou.selfSubmitExplainer.title')}</HeaderTitle.Text>
                </HeaderTitle>
                <Tooltip text={translate('common.close')}>
                    <PressableWithoutFeedback
                        onPress={handleConfirm}
                        role={CONST.ROLE.BUTTON}
                        accessibilityLabel={translate('common.close')}
                        sentryLabel={CONST.SENTRY_LABEL.SELF_SUBMIT_EXPLAINER.CLOSE_BUTTON}
                    >
                        <Icon
                            src={icons.Close}
                            fill={theme.icon}
                        />
                    </PressableWithoutFeedback>
                </Tooltip>
            </View>
            <FeatureTraining.Description>{translate('iou.selfSubmitExplainer.description')}</FeatureTraining.Description>
            <View style={[styles.mt5, styles.mb3]}>
                <OptionRow
                    illustration={illustrations.BriefcaseHandshake}
                    title={translate('iou.selfSubmitExplainer.submitToEmployer')}
                    description={translate('iou.selfSubmitExplainer.submitToEmployerDescription')}
                    onPress={() => selectOption(CONST.SELF_SUBMIT_EXPLAINER_OPTION.SUBMIT_TO_EMPLOYER)}
                    sentryLabel={CONST.SENTRY_LABEL.SELF_SUBMIT_EXPLAINER.SUBMIT_TO_EMPLOYER}
                />
                <OptionRow
                    illustration={illustrations.PiggyBank}
                    title={translate('iou.selfSubmitExplainer.trackExpenses')}
                    description={translate('iou.selfSubmitExplainer.trackExpensesDescription')}
                    onPress={() => selectOption(CONST.SELF_SUBMIT_EXPLAINER_OPTION.TRACK_EXPENSES)}
                    sentryLabel={CONST.SENTRY_LABEL.SELF_SUBMIT_EXPLAINER.TRACK_EXPENSES}
                />
                <OptionRow
                    illustration={illustrations.EnvelopeReceipt}
                    title={translate('iou.selfSubmitExplainer.sharePDF')}
                    description={translate('iou.selfSubmitExplainer.sharePDFDescription')}
                    onPress={() => selectOption(CONST.SELF_SUBMIT_EXPLAINER_OPTION.SHARE_PDF)}
                    sentryLabel={CONST.SENTRY_LABEL.SELF_SUBMIT_EXPLAINER.SHARE_PDF}
                />
            </View>
            <Button
                size={CONST.BUTTON_SIZE.LARGE}
                onPress={handleConfirm}
                sentryLabel={CONST.SENTRY_LABEL.SELF_SUBMIT_EXPLAINER.GO_BACK_BUTTON}
            >
                <Button.Text>{translate('common.goBack')}</Button.Text>
            </Button>
        </FeatureTraining.Body>
    );
}

export default SelfSubmitExplainerModalContent;
export type {SelfSubmitExplainerOption};
