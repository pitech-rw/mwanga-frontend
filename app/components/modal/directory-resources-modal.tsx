"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import {
  bikePlateLabel,
  bikeRiderLabel,
  cardSerialLabel,
  type DirectoryResourcesTarget,
} from "@/lib/directory-resources";
import { translateFieldKey } from "@/lib/i18n/translate";
import { PERMISSIONS } from "@/lib/permission-strings";
import { userMayUsePermission } from "@/lib/table-row-actions";
import { walletUserLabel } from "@/lib/wallet-row-helpers";
import { Badge } from "@/app/components/badge/badge";
import { useLocale, useT } from "@/app/components/misc/locale";
import { Modal } from "./modal";

type DirectoryResourcesModalProps = {
  open: boolean;
  target: DirectoryResourcesTarget | null;
  permissions: readonly string[];
  onClose: () => void;
  onBikeDetail?: (bike: Record<string, unknown>) => void;
};

type LoadState = {
  loading: boolean;
  error: string | null;
  bikes: Record<string, unknown>[];
  cards: Record<string, unknown>[];
  fleetRiders: Record<string, unknown>[];
};

type ResourceColumn = {
  id: string;
  className: string;
  header: string;
};

type ResourceSectionProps = {
  title: string;
  ariaLabel: string;
  columns: ResourceColumn[];
  emptyMessage: string;
  rows: ReactNode;
};

function emptyLoadState(): LoadState {
  return { loading: false, error: null, bikes: [], cards: [], fleetRiders: [] };
}

function parseArray(data: unknown): Record<string, unknown>[] {
  return Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
}

function DirectoryResourcesSection({ title, ariaLabel, columns, emptyMessage, rows }: ResourceSectionProps) {
  const hasRows = rows != null && rows !== false;

  return (
    <section className="directory-resources-section" aria-label={ariaLabel}>
      <h3 className="directory-resources-section-title">{title}</h3>
      {hasRows ? (
        <div className="directory-resources-list" role="table" aria-label={ariaLabel}>
          <div className="directory-resources-head" role="row">
            {columns.map((col) => (
              <span
                key={col.id}
                className={`directory-resources-col ${col.className}`}
                role="columnheader"
              >
                {col.header}
              </span>
            ))}
          </div>
          <div className="directory-resources-body" role="rowgroup">
            {rows}
          </div>
        </div>
      ) : (
        <p className="directory-resources-empty sub">{emptyMessage}</p>
      )}
    </section>
  );
}

function ResourceItemRow({ columns, cells }: { columns: ResourceColumn[]; cells: ReactNode[] }) {
  return (
    <div className="directory-resources-item" role="row">
      {columns.map((col, index) => (
        <div
          key={col.id}
          className={`directory-resources-col ${col.className}`}
          role="cell"
        >
          {cells[index] ?? "—"}
        </div>
      ))}
    </div>
  );
}

export function DirectoryResourcesModal({
  open,
  target,
  permissions,
  onClose,
  onBikeDetail,
}: DirectoryResourcesModalProps) {
  const t = useT();
  const { locale } = useLocale();
  const [state, setState] = useState<LoadState>(emptyLoadState);

  const canLoadBikes = userMayUsePermission(permissions, PERMISSIONS.bikes.read);
  const canLoadCards = userMayUsePermission(permissions, PERMISSIONS.cards.read);

  useEffect(() => {
    if (!open || !target) {
      return;
    }

    let cancelled = false;
    setState({ loading: true, error: null, bikes: [], cards: [], fleetRiders: [] });

    void (async () => {
      try {
        const requests: Promise<Response | null>[] = [
          canLoadBikes ? authFetch("/bikes") : Promise.resolve(null),
          canLoadCards ? authFetch("/cards") : Promise.resolve(null),
        ];
        if (target.kind === "owner") {
          requests.push(authFetch("/users/riders"));
        }

        const [bikesRes, cardsRes, ridersRes] = await Promise.all(requests);

        if (cancelled) {
          return;
        }

        let bikes: Record<string, unknown>[] = [];
        if (bikesRes) {
          if (!bikesRes.ok) {
            setState({
              loading: false,
              error: await userMessageFromResponse("load", bikesRes),
              bikes: [],
              cards: [],
              fleetRiders: [],
            });
            return;
          }
          bikes = parseArray(await bikesRes.json());
        }

        let cards: Record<string, unknown>[] = [];
        if (cardsRes) {
          if (!cardsRes.ok) {
            setState({
              loading: false,
              error: await userMessageFromResponse("load", cardsRes),
              bikes: [],
              cards: [],
              fleetRiders: [],
            });
            return;
          }
          cards = parseArray(await cardsRes.json());
        }

        let fleetRiders: Record<string, unknown>[] = [];
        if (target.kind === "owner" && ridersRes) {
          if (!ridersRes.ok) {
            setState({
              loading: false,
              error: await userMessageFromResponse("load", ridersRes),
              bikes: [],
              cards: [],
              fleetRiders: [],
            });
            return;
          }
          const directory = parseArray(await ridersRes.json());
          fleetRiders = directory.filter(
            (row) =>
              row.directoryKind === "rider" &&
              (row.ownerId === target.ownerId ||
                (row.fleetOwner &&
                  typeof row.fleetOwner === "object" &&
                  (row.fleetOwner as Record<string, unknown>).id === target.ownerId)),
          );
        }

        if (target.kind === "rider") {
          bikes = bikes.filter((bike) => bike.userId === target.userId);
          cards = cards.filter((card) => card.userId === target.userId);
        } else {
          bikes = bikes.filter((bike) => bike.ownerId === target.ownerId);
        }

        setState({
          loading: false,
          error: null,
          bikes,
          cards,
          fleetRiders,
        });
      } catch {
        if (!cancelled) {
          setState({
            loading: false,
            error: userMessageForNetwork("load"),
            bikes: [],
            cards: [],
            fleetRiders: [],
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [canLoadBikes, canLoadCards, open, target]);

  const description = useMemo(() => {
    if (!target) {
      return "";
    }
    return target.kind === "owner"
      ? t("modals.directoryResources.descriptionOwner", { label: target.label })
      : t("modals.directoryResources.descriptionRider", { label: target.label });
  }, [t, target]);

  const bikeColumns = useMemo((): ResourceColumn[] => {
    const cols: ResourceColumn[] = [
      {
        id: "plate",
        className: "directory-resources-col--plate",
        header: translateFieldKey(locale, "plateNumber"),
      },
      {
        id: "model",
        className: "directory-resources-col--grow",
        header: translateFieldKey(locale, "model"),
      },
      {
        id: "status",
        className: "directory-resources-col--status",
        header: translateFieldKey(locale, "status"),
      },
    ];
    if (target?.kind === "owner") {
      cols.push({
        id: "rider",
        className: "directory-resources-col--rider",
        header: t("modals.directoryResources.ridersSection"),
      });
    }
    if (onBikeDetail) {
      cols.push({
        id: "action",
        className: "directory-resources-col--action",
        header: t("tables.headers.actions"),
      });
    }
    return cols;
  }, [locale, onBikeDetail, t, target?.kind]);

  const cardColumns = useMemo(
    (): ResourceColumn[] => [
      {
        id: "serial",
        className: "directory-resources-col--grow",
        header: translateFieldKey(locale, "serialNumber"),
      },
      {
        id: "type",
        className: "directory-resources-col--type",
        header: translateFieldKey(locale, "type"),
      },
      {
        id: "status",
        className: "directory-resources-col--status",
        header: translateFieldKey(locale, "status"),
      },
    ],
    [locale],
  );

  const riderColumns = useMemo(
    (): ResourceColumn[] => [
      {
        id: "name",
        className: "directory-resources-col--grow",
        header: t("modals.directoryResources.ridersSection"),
      },
      {
        id: "status",
        className: "directory-resources-col--status",
        header: translateFieldKey(locale, "status"),
      },
    ],
    [locale, t],
  );

  if (!target) {
    return null;
  }

  const noAccess = !canLoadBikes && !canLoadCards;

  const bikeRows =
    state.bikes.length > 0
      ? state.bikes.map((bike) => {
          const id = typeof bike.id === "number" ? bike.id : 0;
          const model = typeof bike.model === "string" ? bike.model : "—";
          const status = typeof bike.status === "string" ? bike.status : "—";
          const cells: ReactNode[] = [
            <span key="plate" className="directory-resources-primary">
              {bikePlateLabel(bike)}
            </span>,
            <span key="model" className="directory-resources-ellipsis" title={model}>
              {model}
            </span>,
            <Badge key="status" status={status} />,
          ];
          if (target.kind === "owner") {
            const rider = bikeRiderLabel(bike);
            cells.push(
              <span key="rider" className="directory-resources-ellipsis" title={rider}>
                {rider}
              </span>,
            );
          }
          if (onBikeDetail) {
            cells.push(
              typeof bike.id === "number" ? (
                <button
                  key="action"
                  type="button"
                  className="btn btn-inline"
                  onClick={() => onBikeDetail(bike)}
                >
                  {t("actions.row.view")}
                </button>
              ) : (
                <span key="action" className="directory-resources-placeholder">
                  —
                </span>
              ),
            );
          }
          return <ResourceItemRow key={id} columns={bikeColumns} cells={cells} />;
        })
      : null;

  const cardRows =
    state.cards.length > 0
      ? state.cards.map((card) => {
          const id = typeof card.id === "number" ? card.id : 0;
          const cardType = typeof card.type === "string" ? card.type : "—";
          const status = typeof card.status === "string" ? card.status : "—";
          return (
            <ResourceItemRow
              key={id}
              columns={cardColumns}
              cells={[
                <span key="serial" className="directory-resources-primary directory-resources-ellipsis" title={cardSerialLabel(card)}>
                  {cardSerialLabel(card)}
                </span>,
                <span key="type">{cardType}</span>,
                <Badge key="status" status={status} />,
              ]}
            />
          );
        })
      : null;

  const fleetRiderRows =
    state.fleetRiders.length > 0
      ? state.fleetRiders.map((rider) => {
          const id = typeof rider.id === "number" ? rider.id : 0;
          const label = walletUserLabel(rider);
          const active = rider.isActive === false ? "inactive" : "active";
          return (
            <ResourceItemRow
              key={id}
              columns={riderColumns}
              cells={[
                <span key="name" className="directory-resources-ellipsis" title={label}>
                  {label}
                </span>,
                <Badge key="status" status={active} />,
              ]}
            />
          );
        })
      : null;

  return (
    <Modal
      open={open}
      variant="panel"
      size="wide"
      title={t("modals.directoryResources.title")}
      description={description}
      onClose={onClose}
      footer={
        <button type="button" className="btn" onClick={onClose}>
          {t("common.close")}
        </button>
      }
    >
      {noAccess ? (
        <p className="sub">{t("modals.directoryResources.noPermission")}</p>
      ) : null}

      {state.loading ? <p className="sub">{t("common.loading")}</p> : null}

      {state.error ? (
        <div className="login-error" role="alert">
          {state.error}
        </div>
      ) : null}

      {!state.loading && !state.error && !noAccess ? (
        <div className="directory-resources">
          {canLoadBikes ? (
            <DirectoryResourcesSection
              title={t("modals.directoryResources.bikesSection")}
              ariaLabel={t("modals.directoryResources.bikesSection")}
              columns={bikeColumns}
              emptyMessage={t("modals.directoryResources.emptyBikes")}
              rows={bikeRows}
            />
          ) : null}

          {canLoadCards ? (
            <DirectoryResourcesSection
              title={t("modals.directoryResources.cardsSection")}
              ariaLabel={t("modals.directoryResources.cardsSection")}
              columns={cardColumns}
              emptyMessage={t("modals.directoryResources.emptyCards")}
              rows={cardRows}
            />
          ) : null}

          {target.kind === "owner" ? (
            <DirectoryResourcesSection
              title={t("modals.directoryResources.ridersSection")}
              ariaLabel={t("modals.directoryResources.ridersSection")}
              columns={riderColumns}
              emptyMessage={t("modals.directoryResources.emptyRiders")}
              rows={fleetRiderRows}
            />
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}