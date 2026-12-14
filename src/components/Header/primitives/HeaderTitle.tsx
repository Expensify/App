import {useHeaderContext} from '@components/Header/context/HeaderContext';
import HeaderTitleComponent from '@components/HeaderTitle';

import useThemeStyles from '@hooks/useThemeStyles';

import type {StyleProp, TextStyle} from 'react-native';

type HeaderTitleProps = {
    title?: string;
    subtitle?: string;
    subtitleLink?: string;
    titleStyles?: StyleProp<TextStyle>;

    /** Opt in to truncation measurements and tooltips; disabled by default */
    shouldShowTooltip?: boolean;
};

function HeaderTitle({title, subtitle, titleStyles, subtitleLink, shouldShowTooltip = false}: HeaderTitleProps) {
    const {shouldSkipFocusAfterTransition} = useHeaderContext();
    const styles = useThemeStyles();

    return (
        <HeaderTitleComponent
            dialogLabel={title}
            shouldSkipFocusAfterTransition={shouldSkipFocusAfterTransition}
            style={styles.pr3}
        >
            {!!title && (
                <HeaderTitleComponent.Text
                    shouldShowTooltip={shouldShowTooltip}
                    numberOfLines={1}
                    style={[titleStyles]}
                >
                    {title}
                </HeaderTitleComponent.Text>
            )}
            {!!subtitle && <HeaderTitleComponent.Subtitle>{subtitle}</HeaderTitleComponent.Subtitle>}
            {!!subtitleLink && <HeaderTitleComponent.SubtitleLink>{subtitleLink}</HeaderTitleComponent.SubtitleLink>}
        </HeaderTitleComponent>
    );
}

export default HeaderTitle;
