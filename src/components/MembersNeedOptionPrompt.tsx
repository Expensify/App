/**
 * The body of the modals that block disabling categories or tags some members can't do without: what disabling them
 * would do, then those members by email. Members past the first few are summarized as "and N more", so a long list
 * doesn't push the button off screen.
 */

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import React from 'react';
import {View} from 'react-native';

import Icon from './Icon';
import Text from './Text';
import TextWithTooltip from './TextWithTooltip';

const MAX_LISTED_MEMBERS = 3;

type MembersNeedOptionPromptProps = {
    /** What disabling the categories or tags would do to the members, shown above the list */
    description: string;

    /** The logins of the members whose details have loaded, in the order they're listed */
    memberLogins: string[];

    /** How many members are blocked, counting the ones whose details haven't loaded */
    memberCount: number;
};

function MembersNeedOptionPrompt({description, memberLogins, memberCount}: MembersNeedOptionPromptProps) {
    const {translate, formatPhoneNumber} = useLocalize();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['DotIndicator']);

    const listedLogins = memberLogins.slice(0, MAX_LISTED_MEMBERS);
    // Members whose details haven't loaded aren't named, so they're counted here instead.
    const unlistedMemberCount = memberCount - listedLogins.length;
    const listItems = listedLogins.map((login) => formatPhoneNumber(login));
    if (unlistedMemberCount > 0) {
        listItems.push(translate('workspace.common.andMore', {count: unlistedMemberCount}));
    }

    return (
        <View>
            <Text>{description}</Text>
            <View style={styles.mt3}>
                {listItems.map((item) => (
                    <View
                        key={item}
                        style={[styles.flexRow, styles.alignItemsStart]}
                    >
                        <View style={[StyleUtils.getHeight(variables.fontSizeNormalHeight), styles.justifyContentCenter, styles.ph2]}>
                            <Icon
                                src={icons.DotIndicator}
                                width={variables.iconSizeXXSmall}
                                height={variables.iconSizeXXSmall}
                                fill={theme.text}
                            />
                        </View>
                        <TextWithTooltip
                            shouldShowTooltip
                            style={styles.flex1}
                            text={item}
                            numberOfLines={1}
                        />
                    </View>
                ))}
            </View>
        </View>
    );
}

export default MembersNeedOptionPrompt;
