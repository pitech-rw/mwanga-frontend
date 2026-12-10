"use client";

import Image from "next/image";
import { useEffect } from "react";
import { useT } from "../../components/misc/locale";
import type { MessageKey } from "../../../lib/i18n/translate";

const DEFINITIONS: MessageKey[] = [
  "legal.privacy.definitions.1",
  "legal.privacy.definitions.2",
  "legal.privacy.definitions.3",
  "legal.privacy.definitions.4",
];

const SECTIONS: Array<{ title: MessageKey; body: MessageKey }> = [
  { title: "legal.privacy.s1.title", body: "legal.privacy.s1.body" },
  { title: "legal.privacy.s2.title", body: "legal.privacy.s2.body" },
  { title: "legal.privacy.s3.title", body: "legal.privacy.s3.body" },
  { title: "legal.privacy.s4.title", body: "legal.privacy.s4.body" },
  { title: "legal.privacy.s5.title", body: "legal.privacy.s5.body" },
  { title: "legal.privacy.s6.title", body: "legal.privacy.s6.body" },
  { title: "legal.privacy.s7.title", body: "legal.privacy.s7.body" },
  { title: "legal.privacy.s8.title", body: "legal.privacy.s8.body" },
];

export default function PrivacyPolicyPage() {
  const t = useT();

  useEffect(() => {
    document.title = t("legal.privacy.metaTitle");
  }, [t]);

  return (
    <div className="landing-shell landing-shell--single">
      <section className="landing-panel landing-panel--scroll">
        <Image
          src="/assets/logo.png"
          alt="Mwanga"
          width={200}
          height={56}
          className="landing-panel-logo"
          priority
        />

        <div className="login-card legal-card card">
          <div className="login-card-head">
            <h2>{t("legal.privacy.title")}</h2>
            <p>{t("legal.privacy.updated")}</p>
          </div>

          <article className="legal-document">
            <section className="legal-document-section">
              <h3>{t("legal.privacy.definitions")}</h3>
              <ul className="legal-document-list">
                {DEFINITIONS.map((key) => (
                  <li key={key}>{t(key)}</li>
                ))}
              </ul>
            </section>

            {SECTIONS.map((section) => (
              <section key={section.title} className="legal-document-section">
                <h3>{t(section.title)}</h3>
                <p>{t(section.body)}</p>
              </section>
            ))}
          </article>
        </div>
      </section>
    </div>
  );
}