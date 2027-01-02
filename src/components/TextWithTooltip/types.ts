import type {TextProps} from '@components/Text';

import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import type {TextVariant} from '@styles/typography';

import type {ReactNode} from 'react';
import type {StyleProp, TextStyle} from 'react-native';

type TextWithTooltipProps = ForwardedFSClassProps &
    Pick<TextProps, 'accessibilityRole' | 'accessibilityLabel'> & {
        text: string;
        shouldShowTooltip?: boolean;
        style?: StyleProp<TextStyle>;
        variant?: TextVariant;

        /** Custom number of lines for text wrapping */
        numberOfLines?: number;

        testID?: string;

        /** Rich content, like rendered HTML, to show in place of `text`. `text` then only fills the tooltip, so pass the content's plain text. */
        children?: ReactNode;

        /** Lets another element point at the text, for example to be described by it */
        nativeID?: string;

        /** Whether this value should be directly selectable inside pressable rows */
        isSelectable?: boolean;
    };

export default TextWithTooltipProps;
