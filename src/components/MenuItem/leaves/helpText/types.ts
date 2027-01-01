import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import type {ReactNode} from 'react';
import type {StyleProp, TextStyle, ViewProps, ViewStyle} from 'react-native';

/** Props shared by the help line leaves */
type MenuItemHelpTextSharedProps = {
    /** Whether the line reads as an error (red) instead of a hint (muted) */
    isError?: boolean;
};

/** Props of the plain text help line */
type MenuItemHelpTextProps = MenuItemHelpTextSharedProps &
    ForwardedFSClassProps & {
        /** Error or hint text to render under the row. Nothing renders when it is empty */
        message?: string | ReactNode;

        /** Whether screen readers hear the error with the row's name, since the row hides the error line from them on native */
        shouldReadErrorWithLabel?: boolean;
    };

/** Props of the HTML help line */
type MenuItemHelpTextHTMLProps = MenuItemHelpTextSharedProps & {
    /** HTML of the error or hint. Markdown has to be turned into HTML by the caller first, e.g. with `Parser.replace` */
    children: string;
};

/** Props of the base both help line leaves render through */
type BaseMenuItemHelpTextProps = MenuItemHelpTextSharedProps &
    ForwardedFSClassProps & {
        /** Text of the line. Kept apart from `children` so errors given as text still get announced */
        message?: string | ReactNode;

        /** Content of the line, rendered instead of `message` */
        children?: ReactNode;

        /** Spacing of the line, which depends on where the leaf sits */
        style?: StyleProp<ViewStyle>;

        /** Style applied to the help message text */
        messageStyle?: StyleProp<TextStyle>;

        /** Data attributes applied to the help text container */
        dataSet?: ViewProps['dataSet'];
    };

export type {BaseMenuItemHelpTextProps, MenuItemHelpTextHTMLProps, MenuItemHelpTextProps};
