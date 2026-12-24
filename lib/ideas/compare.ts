import { f, stub } from "./stub.ts";
export const compare = stub("compare", "कौन ज़्यादा?", "Which is more?", {kind:"compare",a:f(2,3),b:f(3,5)});
