/** Resolves payment-method icon colors from the composed row's hover state. */
import Icon from '@components/Icon';
import type {IconProps} from '@components/Icon';
import {useMenuItemInteraction} from '@components/MenuItem/MenuItemContext';

import type PaymentMethod from '@src/types/onyx/PaymentMethod';

import React from 'react';

type PaymentMethodIconProps = Pick<IconProps, 'src' | 'width' | 'height'> & {
    /** A static color or a callback evaluated with the row's current hover state. */
    fill?: PaymentMethod['iconFill'];
};

function PaymentMethodIcon({src, width, height, fill}: PaymentMethodIconProps) {
    const {isHovered, isPressed} = useMenuItemInteraction();

    return (
        <Icon
            src={src}
            width={width}
            height={height}
            fill={typeof fill === 'function' ? fill(isHovered) : fill}
            hovered={isHovered}
            pressed={isPressed}
        />
    );
}

export default PaymentMethodIcon;
