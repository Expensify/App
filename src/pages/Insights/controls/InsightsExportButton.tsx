/** The Export button of the Insights controls, shared by the page controls and the flat navigation controls. */
import ActivityIndicator from '@components/ActivityIndicator';
import Button from '@components/Button';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';

type InsightsExportButtonProps = {
    onExport: () => Promise<void>;
    isExportDisabled?: boolean;
    isExporting?: boolean;
};

function InsightsExportButton({onExport, isExportDisabled = false, isExporting = false}: InsightsExportButtonProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Export']);

    // Keep the label visible during export so the captured button does not become an empty loading state.
    return (
        <Button
            size={CONST.BUTTON_SIZE.SMALL}
            onPress={onExport}
            isDisabled={isExportDisabled || isExporting}
            stayNormalOnDisable={isExporting}
            sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_EXPORT}
            testID="InsightsExportButton"
        >
            {isExporting ? (
                <ActivityIndicator
                    size={variables.iconSizeSmall}
                    color={theme.text}
                />
            ) : (
                <Button.Icon src={icons.Export} />
            )}
            <Button.Text style={styles.textMicroBold}>{translate('common.export')}</Button.Text>
        </Button>
    );
}

export default InsightsExportButton;
