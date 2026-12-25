"use client";

import Link from "next/link";
import { t } from "../lib/text";
import { Bodh } from "./ui/Bodh";
import { Top } from "./ui/Top";
import { useLanguage } from "./ui/language";

export default function NotFound() {
  const { say } = useLanguage();
  return (
    <>
      <Top />
      <main className="page done" id="main">
        <Bodh pose="listen" size={120} />
        <h1>{say(t("यह पन्ना यहाँ नहीं है।", "This page is not here."))}</h1>
        <div className="does">
          <Link className="main-button" href="/">{say(t("घर चलो", "Go home"))}</Link>
        </div>
      </main>
    </>
  );
}
