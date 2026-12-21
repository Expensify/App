function isHTMLResponse(response: Response): boolean {
    return response.headers.get('Content-Type')?.startsWith('text/html') ?? false;
}

export default isHTMLResponse;
