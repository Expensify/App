const noopSpan = {
    setAttribute: () => {},
    setAttributes: () => {},
    setStatus: () => {},
    end: () => {},
};

function startSpan() {
    return noopSpan;
}

function endSpan() {}

function endSpanWithAttributes() {}

function getSpan() {
    return undefined;
}

function getSpanStartTime() {
    return undefined;
}

function getSpanByPrefix() {}

function getUniqueSpanByPrefix() {}

function getSpanID() {
    return undefined;
}

function cancelSpan() {}

function cancelSpanByInstance() {}

function cancelAllSpans() {}

function cancelSpansByPrefix() {}

export {
    startSpan,
    endSpan,
    endSpanWithAttributes,
    getSpan,
    getSpanStartTime,
    getSpanByPrefix,
    getUniqueSpanByPrefix,
    getSpanID,
    cancelSpan,
    cancelSpanByInstance,
    cancelAllSpans,
    cancelSpansByPrefix,
};
