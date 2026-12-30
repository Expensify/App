import postToFrame from '@components/WalletStatementModal/postToFrame.web';

const STATEMENT_PAGE_URL = 'https://www.expensify.com/statement.php?period=202611';
const FRAME_NAME = 'walletStatement_r_1_';
const AUTH_TOKEN = 'SESSION_AUTH_TOKEN';

type SubmittedForm = {
    method: string;
    action: string;
    target: string;
    isConnected: boolean;
    documentHTML: string;
    body: FormData;
};

describe('postToFrame', () => {
    let submittedForms: SubmittedForm[];

    beforeEach(() => {
        submittedForms = [];

        // jsdom does not submit forms, so stand in for the browser: build the request body the way it does, firing formdata on the form.
        jest.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(function submitForm(this: HTMLFormElement) {
            const body = new FormData();
            this.dispatchEvent(Object.assign(new Event('formdata'), {formData: body}));
            submittedForms.push({
                method: this.method,
                action: this.action,
                target: this.target,
                isConnected: this.isConnected,
                documentHTML: document.documentElement.outerHTML,
                body,
            });
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('loads the page into the frame with a POST request that carries the fields in its body', () => {
        // Given a statement page that reads the auth token from the request
        // When it is loaded into the frame
        postToFrame(STATEMENT_PAGE_URL, FRAME_NAME, {authToken: AUTH_TOKEN});

        // Then one POST request targets the frame, with the token in its body and not in its URL
        expect(submittedForms).toHaveLength(1);
        const form = submittedForms.at(0);
        expect(form?.method).toBe('post');
        expect(form?.action).toBe(STATEMENT_PAGE_URL);
        expect(form?.target).toBe(FRAME_NAME);
        expect(form?.body.get('authToken')).toBe(AUTH_TOKEN);

        // The browser only submits a form that is in the document
        expect(form?.isConnected).toBe(true);
    });

    it('never puts the field values in the DOM', () => {
        // Given session replays record every element and attribute in the document
        // When the page is loaded into the frame
        postToFrame(STATEMENT_PAGE_URL, FRAME_NAME, {authToken: AUTH_TOKEN});

        // Then the token is not in the document while the form is submitted, and the form is gone afterwards
        expect(submittedForms.at(0)?.documentHTML).not.toContain(AUTH_TOKEN);
        expect(document.querySelector('form')).toBeNull();
    });
});
