import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import colors from '@styles/theme/colors';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import type IconAsset from '@src/types/utils/IconAsset';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

import Button from './Button';
import FeatureTraining from './FeatureTraining';
import Icon from './Icon';
import useIsSpendTabHidden from './Navigation/FlatNavigationBar/useIsSpendTabHidden';
import Text from './Text';

type MergeReportsSuggestionModalContentProps = {
    onMove: () => void;
};

type InstructionRowProps = {
    icon: IconAsset;
    children: ReactNode;
};

function InstructionRow({icon, children}: InstructionRowProps) {
    const styles = useThemeStyles();

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.mt4]}>
            <Icon
                width={variables.menuIconSize}
                height={variables.menuIconSize}
                src={icon}
                additionalStyles={[styles.mr4]}
            />
            <Text style={[styles.textSupporting, styles.flex1]}>{children}</Text>
        </View>
    );
}

function MergeReportsSuggestionModalContent({onMove}: MergeReportsSuggestionModalContentProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const isSpendTabHidden = useIsSpendTabHidden();
    const findMergeReportsCopy = isSpendTabHidden ? translate('search.mergeReportsSuggestion.findMergeReportsFlatNav') : translate('search.mergeReportsSuggestion.findMergeReports');
    const illustrations = useMemoizedLazyIllustrations(['ReceiptWranglerSpaceCowgirl', 'FolderOpen', 'Broom']);

    return (
        <>
            <FeatureTraining.Illustration
                image={illustrations.ReceiptWranglerSpaceCowgirl}
                contentFitImage="contain"
                aspectRatio={variables.submitPlanWelcomeModalIllustrationAspectRatio}
                innerContainerStyle={[styles.alignItemsCenter, styles.justifyContentCenter, styles.p5, StyleUtils.getBackgroundColorStyle(colors.green700)]}
                outerContainerStyle={styles.p0}
            />
            <FeatureTraining.Body>
                <FeatureTraining.BodyText style={styles.mb5}>
                    <FeatureTraining.Title>{translate('search.mergeReportsSuggestion.title')}</FeatureTraining.Title>
                    <FeatureTraining.Description>{translate('search.mergeReportsSuggestion.description')}</FeatureTraining.Description>
                    <InstructionRow icon={illustrations.FolderOpen}>{findMergeReportsCopy}</InstructionRow>
                    <InstructionRow icon={illustrations.Broom}>{translate('search.mergeReportsSuggestion.deletesEmptyReport')}</InstructionRow>
                </FeatureTraining.BodyText>
                <FeatureTraining.ButtonRow>
                    <Button
                        size={CONST.BUTTON_SIZE.LARGE}
                        style={styles.flex1}
                        onPress={onMove}
                        sentryLabel={CONST.SENTRY_LABEL.MERGE_REPORTS_SUGGESTION.JUST_MOVE_BUTTON}
                    >
                        <Button.Text>{translate('search.mergeReportsSuggestion.justMove')}</Button.Text>
                    </Button>
                    <FeatureTraining.ConfirmButton
                        style={styles.flex1}
                        sentryLabel={CONST.SENTRY_LABEL.MERGE_REPORTS_SUGGESTION.MERGE_REPORTS_BUTTON}
                    >
                        {translate('search.mergeReportsSuggestion.mergeReports')}
                    </FeatureTraining.ConfirmButton>
                </FeatureTraining.ButtonRow>
            </FeatureTraining.Body>
        </>
    );
}

export default MergeReportsSuggestionModalContent;
