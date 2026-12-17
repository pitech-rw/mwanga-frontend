"use client";

import { useLocale } from "@/app/components/misc/locale";

import { translateFieldKey } from "@/lib/i18n/translate";
import type { ResourceDetailPayload } from "@/lib/resource-detail";
import { Badge, userTypeBadge } from "@/app/components/badge/badge";
import { IncidentReviewPanel } from "@/app/components/panel/incident-review-panel";
import { BatteryDetailModal } from "./battery-detail-modal";
import { BikeDetailModal } from "./bike-detail-modal";
import { DetailPanel, DetailPhotos, formatLocalDateTime, nonEmptyText } from "./detail-parts";
import { InventoryDetailModal } from "./inventory-detail-modal";
import { Modal } from "./modal";

type RecordDetailModalProps = {
  open: boolean;
  payload: ResourceDetailPayload | null;
  /** The signed-in user's permissions (gates linked data such as a bike's sales). */
  permissions?: readonly string[];
  onClose: () => void;
};

/** Highlighted values shown as figure cards above the panels, like the battery view's charge/health/location. */
const FIGURE_COUNT = 3;

/**
 * Read-only record details, laid out like the battery view: status by the title, a row of key
 * figures, then the remaining details in panels side by side.
 */
export function RecordDetailModal({ open, payload, permissions = [], onClose }: RecordDetailModalProps) {
  const { t, locale } = useLocale();
  if (!payload) {
    return null;
  }

  // Assets get a full view (figures, details, history); other records share the generic view below.
  if (payload.section === "bikes") {
    return <BikeDetailModal open={open} payload={payload} permissions={permissions} onClose={onClose} />;
  }
  if (payload.section === "batteries") {
    return <BatteryDetailModal open={open} payload={payload} onClose={onClose} />;
  }
  if (payload.section === "inventory") {
    return <InventoryDetailModal open={open} payload={payload} permissions={permissions} onClose={onClose} />;
  }

  const row = payload.row;
  const status = nonEmptyText(row.status);
  const typeLabels = new Set([t("detail.labels.holderKind"), t("detail.labels.roleType")]);
  const renderValue = (label: string, value: string) =>
    typeLabels.has(label) && userTypeBadge(value) ? <Badge status={value} /> : value;

  // Status moves next to the title, as on the asset views; the rest of the highlights are split
  // into the figure cards and the first details panel.
  const highlights = payload.summary.filter(([, value]) => status == null || value !== status);
  const figures = highlights.slice(0, FIGURE_COUNT);
  const details = highlights.slice(FIGURE_COUNT);
  // The ID is in the Record panel, so it isn't repeated under other fields.
  const idLabel = translateFieldKey(locale, "id");
  const otherRows = payload.rows.filter(([label]) => label !== idLabel);
  const recordRows: [string, string][] = [
    [t("recordDetail.recordId"), row.id != null ? `#${String(row.id)}` : "—"],
    [t("recordDetail.added"), formatLocalDateTime(row.createdAt, locale)],
    [t("recordDetail.updated"), formatLocalDateTime(row.updatedAt, locale)],
  ];

  return (
    <Modal
      open={open}
      size="lg"
      title={payload.headingTitle}
      headerExtra={status ? <Badge status={status} /> : null}
      onClose={onClose}
      dirty={false}
      footer={
        <button type="button" className="btn" onClick={onClose}>
          {t("common.close")}
        </button>
      }
    >
      {figures.length > 0 ? (
        <section className="stats stats--compact" aria-label={t("recordDetail.figures")}>
          {figures.map(([label, value], index) => (
            <article key={`${index}-${label}`} className="card stat">
              <span>{label}</span>
              <strong>{renderValue(label, value)}</strong>
            </article>
          ))}
        </section>
      ) : null}

      <div className="detail-grid">
        {details.length > 0 ? (
          <DetailPanel
            title={t("recordDetail.details")}
            rows={details.map(([label, value]) => [label, renderValue(label, value)])}
          />
        ) : null}
        {payload.groups?.map((group) => (
          <DetailPanel key={group.title} title={group.title} rows={group.rows} />
        ))}
        {otherRows.length > 0 ? <DetailPanel title={t("recordDetail.otherFields")} rows={otherRows} /> : null}
        <DetailPanel title={t("recordDetail.record")} rows={recordRows} />
      </div>

      {payload.images?.map((image) => (
        <DetailPhotos key={`${image.label}-${image.url}`} title={image.label} images={[image]} />
      ))}

      {payload.section === "incidents" && typeof row.id === "number" ? (
        <IncidentReviewPanel
          incidentId={row.id}
          listStatus={typeof row.status === "string" ? row.status : undefined}
        />
      ) : null}
    </Modal>
  );
}
