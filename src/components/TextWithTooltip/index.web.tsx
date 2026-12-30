import Text from '@components/Text';
import Tooltip from '@components/Tooltip';

import {COPYABLE_TEXT_DATA_SET} from '@libs/SelectionScraper';

import textRef from '@src/types/utils/textRef';

import React, {useEffect, useRef, useState} from 'react';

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
    onTooltipHoverChange,
    children,
}: TextWithTooltipProps) {
    const [showTooltip, setShowTooltip] = useState(false);
    const textElementRef = useRef<HTMLElement>(null);

    const checkTruncation = () => {
        const target = textElementRef.current;
        if (!target) {
            return;
        }
        setShowTooltip(!!shouldShowTooltip && (target.scrollWidth > target.offsetWidth || target.scrollHeight > target.offsetHeight));
    };

    // Text can change without changing the element's dimensions, so onLayout may not fire.
    useEffect(() => {
        checkTruncation();
    }, [text, shouldShowTooltip, numberOfLines, variant, checkTruncation]);

    return (
        <Tooltip
            shouldRender={!!shouldShowTooltip && showTooltip}
            text={text}
        >
            <Text
                ref={textRef(textElementRef)}
                accessibilityRole={accessibilityRole}
                // Omit an absent label to preserve Text's Android TalkBack fallback.
                {...(accessibilityLabel === undefined ? {} : {accessibilityLabel})}
                testID={testID}
                nativeID={nativeID}
                style={style}
                variant={variant}
                numberOfLines={numberOfLines}
                selectable={isSelectable}
                onLayout={shouldShowTooltip ? checkTruncation : undefined}
                onMouseEnter={onTooltipHoverChange && shouldShowTooltip && showTooltip ? () => onTooltipHoverChange(true) : undefined}
                // Leaving is always reported, in case the text stopped being truncated while it was hovered.
                onMouseLeave={onTooltipHoverChange ? () => onTooltipHoverChange(false) : undefined}
                fsClass={forwardedFSClass}
                dataSet={isSelectable ? COPYABLE_TEXT_DATA_SET : undefined}
            >
                {children ?? text}
            </Text>
        </Tooltip>
    );
}

export default TextWithTooltip;
