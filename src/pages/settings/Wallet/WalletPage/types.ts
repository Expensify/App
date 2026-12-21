import type {FormattedSelectedPaymentMethodIcon} from '@hooks/usePaymentMethodState/types';

import type {AccountData, Card} from '@src/types/onyx';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

type PaymentMethodPressHandlerParams = {
    event?: PressEvent;
    accountType?: string;
    accountData?: AccountData;
    icon?: FormattedSelectedPaymentMethodIcon;
    isDefault?: boolean;
    methodID?: number;
    description?: string;
};

type CardPressHandlerParams = {
    event?: PressEvent;
    cardData?: Card;
    icon?: FormattedSelectedPaymentMethodIcon;
    cardID?: number;
};

export type {PaymentMethodPressHandlerParams, CardPressHandlerParams};
