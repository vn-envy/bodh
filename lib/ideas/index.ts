import type { Idea } from "../lesson.ts";
import type { IdeaId } from "../path.ts";
import { half } from "./half.ts";
import { equalParts } from "./equal-parts.ts";
import { partOfAGroup } from "./part-of-a-group.ts";
import { nameAPart } from "./name-a-part.ts";
import { moreThanOne } from "./more-than-one.ts";
import { numberLine } from "./number-line.ts";
import { sameAmount } from "./same-amount.ts";
import { compare } from "./compare.ts";
import { addSame } from "./add-same.ts";
import { addDifferent } from "./add-different.ts";
import { times } from "./times.ts";
import { partOfAPart } from "./part-of-a-part.ts";
import { fairShare } from "./fair-share.ts";
import { howManyFit } from "./how-many-fit.ts";
import { shareAPart } from "./share-a-part.ts";
import { divide } from "./divide.ts";

export const IDEAS: Readonly<Record<IdeaId, Idea>> = {
  "half": half,
  "equal-parts": equalParts,
  "part-of-a-group": partOfAGroup,
  "name-a-part": nameAPart,
  "more-than-one": moreThanOne,
  "number-line": numberLine,
  "same-amount": sameAmount,
  "compare": compare,
  "add-same": addSame,
  "add-different": addDifferent,
  "times": times,
  "part-of-a-part": partOfAPart,
  "fair-share": fairShare,
  "how-many-fit": howManyFit,
  "share-a-part": shareAPart,
  "divide": divide,
};
