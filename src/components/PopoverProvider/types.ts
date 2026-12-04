import type {ComponentRef, ReactNode, RefObject} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {Text, TextInput, View} from 'react-native';

type AnchorType = ComponentRef<typeof View> | HTMLDivElement | ComponentRef<typeof Text> | ComponentRef<typeof TextInput> | null;

type PopoverContextProps = {
    children: ReactNode;
};

type AnchorRef = {
    ref: RefObject<AnchorType>;
    close: (anchorRef?: RefObject<AnchorType>) => void;
    anchorRef: RefObject<AnchorType>;
    extraAnchorRefs?: Array<RefObject<AnchorType>>;

    /**
     * Whether scrolling the page dismisses this popover. It is the right default for one that cannot follow its
     * anchor, but false suits a popover that tracks the anchor itself, or one whose anchor is still being edited.
     * @default true
     */
    shouldCloseOnWheel?: boolean;

    /**
     * Whether leaving the browser tab dismisses this popover. A popover attached to a field the user is still
     * writing in keeps what they were doing instead, since coming back should find the page as they left it.
     * @default true
     */
    shouldCloseOnBrowserTabChange?: boolean;
};

export type {PopoverContextProps, AnchorRef, AnchorType};
