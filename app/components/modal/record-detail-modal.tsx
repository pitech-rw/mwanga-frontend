"use client";

import { useT } from "@/app/components/misc/locale";

import type { ResourceDetailPayload } from "@/lib/resource-detail";
import { Badge, userTypeBadge } from "@/app/components/badge/badge";
import { IncidentReviewPanel } from "@/app/components/panel/incident-review-panel";
import { SlideOverDrawer } from "@/app/components/misc/slide-over-drawer";
import { BatteryDetailModal } from "./battery-detail-modal";
import { BikeDetailModal } from "./bike-detail-modal";
import { InventoryDetailModal } from "./inventory-detail-modal";

type RecordDetailModalProps = {
  open: boolean;
  payload: ResourceDetailPayload | null;
  /** The signed-in user's permissions (gates linked data such as a bike's sales). */
  permissions?: readonly string[];
  onClose: () => void;
};

/** Read-only record details open as a side drawer, so the table stays in view. */
export function RecordDetailModal({ open, payload, permissions = [], onClose }: RecordDetailModalProps) {
  const t = useT();
  if (!payload) {
    return null;
  }

  // Assets get a full view (figures, details, history); other records use the side drawer.
  if (payload.section === "bikes") {
    return <BikeDetailModal open={open} payload={payload} permissions={permissions} onClose={onClose} />;
  }
  if (payload.section === "batteries") {
    return <BatteryDetailModal open={open} payload={payload} onClose={onClose} />;
  }
  if (payload.section === "inventory") {
    return <InventoryDetailModal open={open} payload={payload} permissions={permissions} onClose={onClose} />;
  }

  const isStation = payload.section === "stations";
  const modalDescription = payload.description.trim() ? payload.description : undefined;
  const summaryLabel = isStation ? t("recordDetail.details") : t("recordDetail.summary");
  const fieldsLabel = isStation ? t("recordDetail.otherFields") : t("recordDetail.allFields");
  const typeLabels = new Set([t("detail.labels.holderKind"), t("detail.labels.roleType")]);

  const renderValue = (label: string, value: string) => {
    if (typeLabels.has(label) && userTypeBadge(value)) {
      return <Badge status={value} />;
    }
    return <strong>{value}</strong>;
  };

  return (
    <SlideOverDrawer
      open={open}
      title={payload.headingTitle}
      description={modalDescription}
      onClose={onClose}
      footer={
        <button type="button" className="btn" onClick={onClose}>
          {t("common.close")}
        </button>
      }
    >
      <div className="record-detail record-detail-panel">
        {payload.eyebrow ? <p className="record-detail-eyebrow">{payload.eyebrow}</p> : null}

        {payload.summary.length > 0 ? (
          <div className="record-detail-summary" role="region" aria-label={summaryLabel}>
            <p className="record-detail-summary-label">{summaryLabel}</p>
            <ul className="record-detail-summary-list">
              {payload.summary.map(([label, value]) => (
                <li key={label}>
                  <span>{label}</span>
                  {renderValue(label, value)}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {payload.groups?.map((group) => (
          <div
            key={group.title}
            className="record-detail-summary record-detail-group"
            role="region"
            aria-label={group.title}
          >
            <p className="record-detail-summary-label">{group.title}</p>
            <ul className="record-detail-summary-list">
              {group.rows.map(([label, value]) => (
                <li key={`${group.title}-${label}`}>
                  <span>{label}</span>
                  <strong>{value}</strong>
                </li>
              ))}
            </ul>
          </div>
        ))}

        {payload.images && payload.images.length > 0 ? (
          <div className="record-detail-images" role="region" aria-label={t("recordDetail.images")}>
            {payload.images.map((item) => (
              <figure key={`${item.label}-${item.url}`} className="record-detail-image-block">
                <figcaption className="record-detail-images-label">{item.label}</figcaption>
                {/* eslint-disable-next-line @next/next/no-img-element -- API/R2 hosted uploads */}
                <img src={item.url} alt="" className="record-detail-image" />
              </figure>
            ))}
          </div>
        ) : null}

        {payload.rows.length > 0 ? (
          <>
            <p className="record-detail-fields-label">{fieldsLabel}</p>
            <div className="record-detail-fields">
              {payload.rows.map(([label, value]) => (
                <div key={`${label}-${value}`} className="record-detail-field-row">
                  <span>{label}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
          </>
        ) : null}

        {payload.section === "incidents" && typeof payload.row.id === "number" ? (
          <IncidentReviewPanel
            incidentId={payload.row.id}
            listStatus={typeof payload.row.status === "string" ? payload.row.status : undefined}
          />
        ) : null}
      </div>
    </SlideOverDrawer>
  );
}
