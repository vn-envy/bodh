"use client";

import { t } from "../../lib/text";
import { useLanguage } from "./language";

export function SkipLink() {
  const { say } = useLanguage();
  return <a className="skip" href="#main">{say(t("सीधे पाठ पर जाओ", "Skip to the lesson"))}</a>;
}
