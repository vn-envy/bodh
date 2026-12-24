"use client";

import Link from "next/link";
import { t } from "../../lib/text";
import { Bodh } from "./Bodh";
import { setLanguage, useLanguage } from "./language";

export function LanguageSwitch() {
  const { language } = useLanguage();
  const other = language === "hi" ? "en" : "hi";
  return (
    <button className="language" type="button" lang={other} onClick={() => setLanguage(other)}>
      {other === "en" ? "English" : "हिंदी"}
    </button>
  );
}

export function Top({ here }: { here?: "parents" }) {
  const { say } = useLanguage();
  return (
    <header className="top">
      <Link className="brand" href="/"><Bodh size={44} /><strong>Bodh</strong></Link>
      <nav>
        {here !== "parents" && <Link href="/parents">{say(t("माता-पिता के लिए", "For parents"))}</Link>}
        <LanguageSwitch />
      </nav>
    </header>
  );
}
