/**
 * The member's local time as a pill under their name. It ticks on its own so the profile around it doesn't re-render every minute.
 */
import Badge from '@components/Badge';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLiveLocalTime from '@hooks/useLiveLocalTime';
import useThemeStyles from '@hooks/useThemeStyles';

import type {Timezone} from '@src/types/onyx/PersonalDetails';

import React from 'react';

type MemberLocalTimePillProps = {
    /** Timezone of the member from their personal details */
    timezone: Timezone;
};

function MemberLocalTimePill({timezone}: MemberLocalTimePillProps) {
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['Clock']);
    const localTime = useLiveLocalTime(timezone);

    return (
        <Badge
            text={localTime}
            icon={icons.Clock}
            badgeStyles={styles.ml0}
        />
    );
}

export default MemberLocalTimePill;
