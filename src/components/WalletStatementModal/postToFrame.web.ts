/**
 * Loads a page into a named frame with a POST request. The fields only go into the request body, so their values never
 * appear in a URL or in the DOM, where telemetry, session replays and request logs can record them.
 */
function postToFrame(url: string, frameName: string, fields: Record<string, string>) {
    const form = document.createElement('form');
    form.method = 'post';
    form.action = url;
    form.target = frameName;

    // The browser fires this event while it builds the request body, so the fields are added without creating an input element that would hold them in the DOM.
    form.addEventListener('formdata', (event) => {
        for (const [name, value] of Object.entries(fields)) {
            event.formData.append(name, value);
        }
    });

    // The browser only submits a form that is in the document. The request body is built during submit(), so the form can be removed right after.
    document.body.append(form);
    form.submit();
    form.remove();
}

export default postToFrame;
