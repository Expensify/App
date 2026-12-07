// `setTimeout` returns a number on web, iOS and Android, and the App names that handle `NodeJS.Timeout`. The native program
// doesn't load `@types/node`, so the name is declared here.
declare namespace NodeJS {
    type Timeout = number;
}
