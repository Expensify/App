/** Native inputs have no DOM caret, and only the web Composer and the web rotation reveal measure one */
type CaretRect = {left: number; top: number; height: number};

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- The parameter matches the web signature so the shared Composer file type-checks on native.
function getCaretRect(_range: unknown): CaretRect | undefined {
    return undefined;
}

export default getCaretRect;
