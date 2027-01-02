import useHtmlPaste from '@hooks/useHtmlPaste';
import type UseHtmlPaste from '@hooks/useHtmlPaste/types';

type HtmlPasteHandlerProps = {
    /** Ref to the input that should receive the pasted HTML */
    inputRef: Parameters<UseHtmlPaste>[0];

    /** Runs first on every paste. When it returns true, it handled the paste and the HTML is not converted */
    preHtmlPasteCallback?: Parameters<UseHtmlPaste>[1];

    /** Whether the input listens for pastes. Defaults to true, so inputs that always accept markdown don't need to pass it */
    isActive?: boolean;

    /** Maximum length of the text input value after pasting */
    maxLength?: number;
};

/**
 * Renders nothing and exists only to scope `useHtmlPaste` to inputs that accept markdown.
 * The hook subscribes to reports and personal details so a pasted mention resolves to its name, and a hook cannot be
 * called conditionally — so the call lives in a child that is only rendered when it is needed. Plain text fields
 * stay free of those subscriptions, and the input that renders this child does not render again when that data changes.
 */
function HtmlPasteHandler({inputRef, preHtmlPasteCallback, isActive = true, maxLength}: HtmlPasteHandlerProps) {
    useHtmlPaste(inputRef, preHtmlPasteCallback, isActive, maxLength);
    return null;
}

HtmlPasteHandler.displayName = 'HtmlPasteHandler';

export default HtmlPasteHandler;
