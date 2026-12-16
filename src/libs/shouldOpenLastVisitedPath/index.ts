export default function shouldOpenLastVisitedPath(lastVisitedPath: string | undefined): lastVisitedPath is string {
    return !!lastVisitedPath;
}
