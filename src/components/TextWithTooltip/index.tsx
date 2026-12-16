import Text from '@components/Text';
import Tooltip from '@components/Tooltip';

import isHTMLElement from '@libs/isHTMLElement';
import {COPYABLE_TEXT_DATA_SET} from '@libs/SelectionScraper';

import React, {useState} from 'react';

import type TextWithTooltipProps from './types';

function TextWithTooltip({
    testID,
    nativeID,
    text,
    shouldShowTooltip,
    style,
    variant,
    numberOfLines = 1,
    forwardedFSClass,
    isSelectable = false,
    accessibilityRole,
    accessibilityLabel,
    children,
}: TextWithTooltipProps) {
    const [showTooltip, setShowTooltip] = useState(false);

    return (
        <Tooltip
            shouldRender={showTooltip}
            text={text}
        >
            <Text
                accessibilityRole={accessibilityRole}
                // Omit an absent label to preserve Text's Android TalkBack fallback.
                {...(accessibilityLabel === undefined ? {} : {accessibilityLabel})}
                testID={testID}
                nativeID={nativeID}
                style={style}
                variant={variant}
                numberOfLines={numberOfLines}
                selectable={isSelectable}
                onLayout={(e) => {
                    if (!shouldShowTooltip || !('target' in e.nativeEvent) || !isHTMLElement(e.nativeEvent.target)) {
                        return;
                    }
                    const target = e.nativeEvent.target;
                    if (target.scrollWidth > target.offsetWidth || target.scrollHeight > target.offsetHeight) {
                        setShowTooltip(true);
                        return;
                    }
                    setShowTooltip(false);
                }}
                fsClass={forwardedFSClass}
                dataSet={isSelectable ? COPYABLE_TEXT_DATA_SET : undefined}
            >
                {children ?? text}
            </Text>
        </Tooltip>
    );
}

export default TextWithTooltip;
