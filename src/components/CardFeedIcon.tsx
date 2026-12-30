import {useCompanyCardFeedIcons} from '@hooks/useCompanyCardIcons';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useThemeIllustrations from '@hooks/useThemeIllustrations';

import {getCardFeedIcon, getPlaidInstitutionIconUrl, getPlaidInstitutionId} from '@libs/CardUtils';

import type {CardFeedWithDomainID} from '@src/types/onyx';
import type {CardFeedWithNumber} from '@src/types/onyx/CardFeeds';

import React from 'react';

import type {IconProps} from './Icon';

import Icon from './Icon';
import PlaidCardFeedIcon from './PlaidCardFeedIcon';

type CardFeedIconProps = {
    isExpensifyCardFeed?: boolean;
    selectedFeed?: CardFeedWithDomainID | CardFeedWithNumber | undefined;
    iconProps?: Partial<IconProps>;
    useSkeleton?: boolean;

    /** Renders a Plaid institution icon at miniature size. Plaid icons read only the width and height from `iconProps`, and only with this set. */
    isSmall?: boolean;
};

function CardFeedIcon({iconProps, selectedFeed, isExpensifyCardFeed = false, useSkeleton = false, isSmall = false}: CardFeedIconProps) {
    const {src, ...restIconProps} = iconProps ?? {};

    const illustrations = useThemeIllustrations();
    const companyCardFeedIcons = useCompanyCardFeedIcons();

    const isPlaidCardFeed = !!getPlaidInstitutionId(selectedFeed);

    if (isExpensifyCardFeed) {
        return <ExpensifyCardFeedIcon {...iconProps} />;
    }

    if (isPlaidCardFeed) {
        return (
            <PlaidCardFeedIcon
                plaidUrl={getPlaidInstitutionIconUrl(selectedFeed)}
                useSkeleton={useSkeleton}
                isSmall={isSmall}
                {...restIconProps}
            />
        );
    }

    if (!selectedFeed) {
        return null;
    }

    return (
        <Icon
            src={src ?? getCardFeedIcon(selectedFeed, illustrations, companyCardFeedIcons)}
            {...restIconProps}
        />
    );
}

function ExpensifyCardFeedIcon(iconProps: Partial<IconProps>) {
    const {src, ...restIconProps} = iconProps ?? {};

    const memoizedIllustrations = useMemoizedLazyIllustrations(['ExpensifyCardImage']);

    return (
        <Icon
            src={memoizedIllustrations.ExpensifyCardImage}
            {...restIconProps}
        />
    );
}

export default CardFeedIcon;
