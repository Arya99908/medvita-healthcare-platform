"use client";
import { validDate, duplicateEvent } from "@/lib/demo/selectors";
import {
  useEffect,
  useMemo,
  useState,
  useId,
  type ReactNode,
  type PointerEvent,
} from "react";
import { ArrowUpRight, Check, Plus, Trash2, Pencil, Eye } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import {
  type Entry,
  type Patient,
  observationTypes,
  eventTypes,
  TODAY,
  dateLabel,
  uid,
} from "@/lib/demo/data";
import {
  measurementRows,
  numericValue,
  sensitiveTitles,
} from "@/lib/demo/selectors";
export function Panel({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      <div className="panel-heading">
        <div>
          {title && <h2>{title}</h2>}
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Badge({
  children,
  tone = "green",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
export function Empty({ text }: { text: string }) {
  return <p className="empty">{text}</p>;
}
export function Chart({
  entries,
  kind,
  days = 14,
}: {
  entries: Entry[];
  kind: string;
  days?: number;
}) {
  let rows = measurementRows(entries, kind, days);
  if (kind === "Menstrual cycle duration")
    rows = entries
      .filter(
        (e) =>
          e.title === "Menstrual cycle" &&
          e.cycle &&
          Number.isFinite(Number(e.cycle)),
      )
      .map((e) => ({ ...e, title: kind, value: e.cycle, unit: "days" }));
  if (
    ["Symptom frequency", "Medication adherence", "Wellness progress"].includes(
      kind,
    )
  ) {
    const source = entries.filter((e) =>
      kind === "Symptom frequency"
        ? e.category === "observation" &&
          [
            "Symptom",
            "Vomiting",
            "Bowel movement",
            "Falls",
            "Pain",
            "Dizziness",
            "Breathlessness",
          ].includes(e.title)
        : kind === "Medication adherence"
          ? e.category === "administration" && e.status === "Taken"
          : e.category === "wellness-log" && e.status === "Completed",
    );
    rows = [...new Set(source.map((e) => e.date))].sort().map((date) => ({
      id: `${kind}-${date}`,
      patient: source[0]?.patient || "",
      category: "observation",
      title: kind,
      date,
      value: String(source.filter((e) => e.date === date).length),
      unit: "recorded entries",
      status: "Recorded",
      source: "Derived from local demo records",
    }));
  }
  rows = measurementRows(rows, kind, days);

  const points = rows.map((e) => numericValue(e)!);
  const diastolicPoints =
    kind === "Blood pressure"
      ? rows.map((e) => {
          const parts = (e.value || "").trim().split("/");
          return parts.length === 2 && Number.isFinite(Number(parts[1]))
            ? Number(parts[1])
            : null;
        })
      : [];
  const hasDiastolic =
    kind === "Blood pressure" &&
    diastolicPoints.length === rows.length &&
    diastolicPoints.every((v) => v !== null);
  const gradientId = `chart-gradient-${useId().replace(/:/g, "")}`;
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!points.length)
    return (
      <div className="chart chart-empty-state">
        <svg viewBox="0 0 640 160" role="img" aria-label={`Empty ${kind} trend chart`}>
          {[0, 1, 2].map((i) => (
            <line
              key={i}
              x1="48"
              y1={36 + i * 44}
              x2="592"
              y2={36 + i * 44}
              stroke="var(--line)"
              strokeDasharray="4 5"
            />
          ))}
        </svg>
        <Empty
          text={`No ${kind.toLowerCase()} data in this date range. Record the associated measurement or activity to start a trend.`}
        />
      </div>
    );
  const allNumeric = hasDiastolic
    ? [...points, ...(diastolicPoints as number[])]
    : points;
  const rawMin = Math.min(...allNumeric);
  const rawMax = Math.max(...allNumeric);
  const isCountSeries = [
    "Symptom frequency",
    "Medication adherence",
    "Wellness progress",
  ].includes(kind);
  const isFineStep =
    kind === "Weight" || kind === "Temperature" || kind === "Sleep" || rawMax - rawMin <= 4;

  // Compute distinct, nicely padded Y-axis domain bounds so ticks never duplicate rounded integers.
  let min = rawMin;
  let max = rawMax;
  if (isCountSeries) {
    min = 0;
    const ceilMax = Math.max(3, Math.ceil(rawMax));
    max = ceilMax % 3 === 0 ? ceilMax : ceilMax + (3 - (ceilMax % 3));
  } else {
    const pad = Math.max(isFineStep ? 0.6 : 3, (rawMax - rawMin) * 0.14);
    min = Math.max(0, rawMin - pad);
    max = rawMax + pad;
    if (max - min < (isFineStep ? 1.5 : 6)) {
      const mid = (rawMin + rawMax) / 2;
      min = Math.max(0, mid - (isFineStep ? 1.2 : 4));
      max = mid + (isFineStep ? 1.2 : 4);
    }
  }

  const tickPrecision = isCountSeries
    ? 0
    : isFineStep && max - min < 12
      ? 1
      : 0;
  const ticks = [0, 1, 2, 3].map((i) => {
    const raw = max - ((max - min) * i) / 3;
    return isCountSeries ? Math.round(raw) : Number(raw.toFixed(tickPrecision));
  });

  // Proportional time-axis placement so uneven gaps (e.g. 11 Nov -> 18 Nov -> 19 Nov) render truthfully.
  const dayTimes = rows.map((r) => Date.parse(`${r.date.slice(0, 10)}T12:00:00Z`));
  const firstDay = dayTimes[0] ?? 0;
  const lastDay = dayTimes[dayTimes.length - 1] ?? firstDay;
  const timeSpan = lastDay - firstDay;

  const plotLeft = 56;
  const plotRight = 596;
  const plotTop = 30;
  const plotBottom = 180;
  const plotHeight = plotBottom - plotTop;

  const parsedPoints = points.map((v, i) => {
    const x =
      rows.length === 1
        ? (plotLeft + plotRight) / 2
        : timeSpan > 0
          ? plotLeft + ((dayTimes[i] - firstDay) / timeSpan) * (plotRight - plotLeft)
          : plotLeft + (i * (plotRight - plotLeft)) / Math.max(points.length - 1, 1);
    return {
      x,
      y: plotBottom - ((v - min) / (max - min || 1)) * plotHeight,
      diastolicY: hasDiastolic
        ? plotBottom - (((diastolicPoints[i] as number) - min) / (max - min || 1)) * plotHeight
        : null,
      value: v,
      entry: rows[i],
    };
  });
  const coords = parsedPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`);
  const diastolicCoords = hasDiastolic
    ? parsedPoints.map((p) => `${p.x.toFixed(1)},${(p.diastolicY as number).toFixed(1)}`)
    : [];
  const activeReading = hoverIdx !== null ? parsedPoints[hoverIdx] : parsedPoints[parsedPoints.length - 1];
  const latestVal = points[points.length - 1];
  const avgVal = points.reduce((sum, v) => sum + v, 0) / points.length;
  const minVal = Math.min(...points);
  const maxVal = Math.max(...points);
  const precision = kind === "Weight" || kind === "Temperature" ? 1 : 0;

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * 640;
    let closestIdx = 0;
    let minDist = Infinity;
    parsedPoints.forEach((pt, idx) => {
      const dist = Math.abs(pt.x - svgX);
      if (dist < minDist) {
        minDist = dist;
        closestIdx = idx;
      }
    });
    setHoverIdx(closestIdx);
  };

  const handlePointerLeave = () => {
    setHoverIdx(null);
  };

  const handleChartKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (!parsedPoints.length) return;
    const current = hoverIdx ?? parsedPoints.length - 1;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setHoverIdx(Math.max(0, current - 1));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setHoverIdx(Math.min(parsedPoints.length - 1, current + 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setHoverIdx(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setHoverIdx(parsedPoints.length - 1);
    } else if (e.key === "Escape") {
      setHoverIdx(null);
    }
  };

  return (
    <div
      className="chart scroll-pop-chart chart-visible"
    >
      {kind === "Menstrual cycle duration" && (
        <small>Private personal history · excluded from shared reports</small>
      )}
      {kind === "Blood pressure" && (
        <div className="chart-bp-legend">
          <span><i className="bp-dot systolic" /> Systolic</span>
          {hasDiastolic && <span><i className="bp-dot diastolic" /> Diastolic</span>}
          <small>Full readings in measurement data</small>
        </div>
      )}

      {/* Summary Statistics Strip */}
      <div className="chart-stats-strip">
        <div className="chart-stat-pill">
          <span>Latest</span>
          <strong>{rows[rows.length - 1]?.value ?? latestVal.toFixed(precision)} {rows[0]?.unit}</strong>
        </div>
        <div className="chart-stat-pill">
          <span>{hasDiastolic ? "Avg systolic" : "Average"}</span>
          <strong>{avgVal.toFixed(precision)} {rows[0]?.unit}</strong>
        </div>
        <div className="chart-stat-pill">
          <span>Range ({rows.length})</span>
          <strong>{minVal.toFixed(precision)}–{maxVal.toFixed(precision)} {rows[0]?.unit}</strong>
        </div>
      </div>

      {/* Live Interactive Readout Banner */}
      <div className="chart-live-readout" aria-live="polite">
        <div className="readout-meta">
          <span className="readout-badge">
            <span className={`readout-pulse ${hoverIdx !== null ? "active" : ""}`} />
            {hoverIdx !== null ? "Selected Point" : "Latest Observation"}
          </span>
          <span className="readout-date">
            {activeReading ? dateLabel(activeReading.entry.date) : ""}
          </span>
        </div>
        <div className="readout-data">
          <strong className="readout-value">
            {activeReading ? `${activeReading.entry.value} ${activeReading.entry.unit}` : ""}
          </strong>
          {activeReading?.entry.source && (
            <span className="readout-source">
              {activeReading.entry.source}
            </span>
          )}
        </div>
      </div>

      <svg
        viewBox="0 0 640 232"
        role="img"
        tabIndex={0}
        aria-label={`${kind} trend: ${rows.map((e) => `${e.date}: ${e.value}`).join(", ")}. Use left and right arrow keys to inspect individual readings.`}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onKeyDown={handleChartKeyDown}
        className="interactive-chart-svg"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--rose, #d94670)" stopOpacity="0.24" />
            <stop offset="60%" stopColor="var(--lavender, #7c5cbf)" stopOpacity="0.09" />
            <stop offset="100%" stopColor="var(--lavender, #7c5cbf)" stopOpacity="0.0" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3].map((i) => {
          const gridY = plotTop + (i * plotHeight) / 3;
          return (
            <g key={i}>
              <line
                x1={plotLeft}
                y1={gridY}
                x2={plotRight}
                y2={gridY}
                stroke="var(--line)"
                strokeDasharray="4 5"
              />
              <text x="6" y={gridY + 4}>
                {ticks[i]}
              </text>
            </g>
          );
        })}
        {parsedPoints.length === 1 && (
          <line
            x1={plotLeft}
            y1={parsedPoints[0].y}
            x2={plotRight}
            y2={parsedPoints[0].y}
            stroke="var(--rose, #d94670)"
            strokeOpacity="0.28"
            strokeWidth="1.5"
            strokeDasharray="5 5"
          />
        )}
        {parsedPoints.length > 1 && (
          <>
            <polygon
              points={`${parsedPoints[0].x.toFixed(1)},${plotBottom + 6} ${coords.join(" ")} ${parsedPoints[parsedPoints.length - 1].x.toFixed(1)},${plotBottom + 6}`}
              fill={`url(#${gradientId})`}
            />
            <polyline
              points={coords.join(" ")}
              fill="none"
              stroke="var(--rose, #d94670)"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {hasDiastolic && (
              <polyline
                className="bp-diastolic-line"
                points={diastolicCoords.join(" ")}
                fill="none"
                stroke="var(--teal, #0d9488)"
                strokeWidth="2.4"
                strokeDasharray="6 4"
                strokeLinecap="butt"
                strokeLinejoin="round"
              />
            )}
          </>
        )}

        {/* Interactive hover tracking crosshair & glowing halo */}
        {hoverIdx !== null && activeReading && (
          <g className="chart-interactive-tracker" pointerEvents="none">
            <line
              x1={activeReading.x}
              y1={plotTop - 8}
              x2={activeReading.x}
              y2={plotBottom + 8}
              stroke="var(--rose)"
              strokeWidth="1.5"
              strokeDasharray="3 3"
              opacity="0.85"
            />
            <circle
              cx={activeReading.x}
              cy={activeReading.y}
              r="14"
              fill="var(--rose)"
              opacity="0.22"
              className="halo-pulse"
            />
            <circle
              cx={activeReading.x}
              cy={activeReading.y}
              r="6.5"
              fill="var(--surface)"
              stroke="var(--rose)"
              strokeWidth="3.5"
            />
            {/* Dynamic floating tooltip anchored to coordinate */}
            <g
              transform={`translate(${Math.min(Math.max(activeReading.x, 76), 564)}, ${Math.max(activeReading.y - 34, 24)})`}
            >
              <rect
                x="-58"
                y="-18"
                width="116"
                height="24"
                rx="6"
                fill="var(--surface)"
                stroke="var(--rose)"
                strokeWidth="1.2"
                className="chart-tooltip-box"
              />
              <text
                x="0"
                y="-2"
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fontFamily="var(--font-mono)"
                fill="var(--text)"
              >
                {activeReading.entry.value} {activeReading.entry.unit}
              </text>
            </g>
          </g>
        )}

        {parsedPoints.map((pt, i) => {
          const isPointActive = hoverIdx === i;
          return (
            <circle
              key={i}
              cx={pt.x}
              cy={pt.y}
              r={isPointActive ? "6.5" : parsedPoints.length === 1 ? "6" : "4.5"}
              fill="var(--surface)"
              stroke="var(--rose, #d94670)"
              strokeWidth={isPointActive ? "3.5" : "2.5"}
              className={`chart-point ${isPointActive ? "point-active" : ""}`}
              onMouseEnter={() => setHoverIdx(i)}
            >
              <title>
                {rows[i].date}: {rows[i].value} {rows[i].unit}
              </title>
            </circle>
          );
        })}
        {parsedPoints.length === 1 && (
          <text
            x={(plotLeft + plotRight) / 2}
            y={Math.max(parsedPoints[0].y - 16, plotTop + 14)}
            textAnchor="middle"
            className="chart-single-label"
          >
            Single reading: {rows[0].value} {rows[0].unit} · Log more observations for a trend curve
          </text>
        )}
        {parsedPoints
          .filter((_, i) => i === 0 || i === parsedPoints.length - 1 || i % Math.max(1, Math.ceil(parsedPoints.length / 5)) === 0)
          .filter((pt, idx, arr) => idx === 0 || Math.abs(pt.x - arr[idx - 1].x) >= 62)
          .map((pt) => (
            <text
              key={pt.entry.id}
              x={pt.x}
              y="214"
              textAnchor="middle"
            >
              {dateLabel(pt.entry.date)}
            </text>
          ))}
      </svg>
      <details>
        <summary>View measurement data</summary>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>{kind}</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id}>
                  <td>{dateLabel(e.date)}</td>
                  <td>
                    {e.value} {e.unit}
                  </td>
                  <td>{e.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
export function EntryList({
  entries,
  edit,
  view,
  canEdit,
  remove,
  limit = 50,
}: {
  entries: Entry[];
  edit?: (e: Entry) => void;
  view?: (e: Entry) => void;
  canEdit?: (e: Entry) => boolean;
  remove?: (e: Entry) => void;
  limit?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="entry-list">
      {entries.slice(0, expanded ? undefined : limit).map((e) => (
        <div className="entry-row" key={e.id}>
          <span className="timeline-dot" />
          <div className="grow">
            <strong>{e.title}</strong>
            <p>
              {e.category === "caregiver"
                ? `${e.role} · ${e.permissions}`
                : e.value || e.notes || e.type || e.role}{" "}
              {e.unit}
            </p>
            <small>
              {dateLabel(e.date)} {e.time} · {e.source}
              {e.private === "true" ? " · Private" : ""} ·{" "}
              {e.verification || "Unverified demonstration entry"}
            </small>
            <details className="record-details">
              <summary>Record details</summary>
              <p>
                Type: {e.type || e.category}. Time: {e.time || "Not recorded"}{" "}
                (IST).
              </p>
              {e.notes && <p>{e.notes}</p>}
              {[
                "quantity",
                "duration",
                "feeding",
                "consistency",
                "colour",
                "flow",
                "cycle",
                "hospital",
                "start",
                "end",
                "refill",
                "dosage",
                "frequency",
                "doctor",
              ]
                .filter((k) => e[k])
                .map((k) => (
                  <p key={k}>
                    {k}: {e[k]}
                  </p>
                ))}
              {e.attachment && e.attachment !== "None" && (
                <p>
                  Linked document available in Medical Documents; reference{" "}
                  {e.attachment}.
                </p>
              )}
            </details>
          </div>
          <Badge tone={e.status === "Missed" ? "red" : "grey"}>
            {e.status}
          </Badge>
          {view && (
            <button
              className="icon-button"
              aria-label={`View ${e.title}`}
              onClick={() => view(e)}
            >
              <Eye size={15} />
            </button>
          )}
          {edit && (!canEdit || canEdit(e)) && (
            <button
              className="icon-button"
              aria-label={`Edit ${e.title}`}
              onClick={() => edit(e)}
            >
              <Pencil size={15} />
            </button>
          )}
          {remove && (
            <button
              className="icon-button"
              aria-label={`Delete ${e.title}`}
              onClick={() => remove(e)}
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      ))}
      {entries.length > limit && (
        <button className="text-button" onClick={() => setExpanded(!expanded)}>
          {expanded
            ? "Show fewer records"
            : `Show all ${entries.length} records`}
        </button>
      )}
      {!entries.length && (
        <Empty text="No matching entries. Add a record to start this timeline." />
      )}
    </div>
  );
}
export type Field = {
  name: string;
  label: string;
  type?: string;
  options?: string[];
  required?: boolean;
  min?: string;
  max?: string;
};
const common: Field[] = [
  { name: "date", label: "Date", type: "date", required: true },
  {
    name: "source",
    label: "Record source",
    options: [
      "Demonstration data",
      "Patient-entered",
      "Caregiver-entered",
      "Doctor-entered",
      "Uploaded document",
    ],
  },
  {
    name: "verification",
    label: "Verification status (demo only)",
    options: ["Unverified demonstration entry", "Reviewed in demonstration"],
  },
  { name: "notes", label: "Notes", type: "textarea" },
];
export function fieldsFor(category: string): Field[] {
  if (category === "medication")
    return [
      { name: "title", label: "Medicine name", required: true },
      { name: "strength", label: "Strength", required: true },
      { name: "dosage", label: "Dosage as prescribed", required: true },
      {
        name: "frequency",
        label: "Frequency",
        options: [
          "Once daily",
          "Twice daily",
          "Three times daily",
          "As prescribed",
        ],
      },
      {
        name: "time",
        label: "Times (HH:MM, separated by commas)",
        required: true,
      },
      { name: "duration", label: "Duration" },
      {
        name: "status",
        label: "Prescription status",
        options: ["Scheduled", "Discontinued"],
      },
      { name: "start", label: "Start date", type: "date", required: true },
      { name: "end", label: "End date", type: "date" },
      { name: "refill", label: "Refill reminder", type: "date" },
      { name: "doctor", label: "Prescribing doctor", required: true },
      ...common,
    ];
  if (category === "event")
    return [
      { name: "title", label: "Event title", required: true },
      { name: "type", label: "Event type", options: eventTypes },
      { name: "time", label: "Start time", type: "time", required: true },
      { name: "end", label: "End time", type: "time", required: true },
      { name: "doctor", label: "Doctor" },
      { name: "hospital", label: "Hospital / clinic" },
      { name: "caregiver", label: "Assigned caregiver" },
      { name: "location", label: "Location" },
      {
        name: "reminder",
        label: "Reminder (minutes before)",
        type: "number",
        min: "0",
        max: "43200",
      },
      {
        name: "recurrence",
        label: "Recurrence",
        options: ["None", "Daily", "Weekly", "Monthly"],
      },
      { name: "attachment", label: "Document reference / filename" },
      {
        name: "status",
        label: "Status",
        options: ["Scheduled", "Completed", "Missed", "Cancelled"],
      },
      ...common,
    ];
  if (category === "caregiver")
    return [
      { name: "title", label: "Caregiver name", required: true },
      {
        name: "role",
        label: "Role",
        options: [
          "Primary caregiver",
          "Secondary caregiver",
          "Family member",
          "Nurse",
        ],
      },
      { name: "phone", label: "Phone number (optional)", type: "tel" },
      {
        name: "permissions",
        label: "Simulated permission scope",
        options: [
          "Observations and medicines",
          "Care tasks only",
          "Read shared records",
        ],
      },
      ...common,
    ];
  if (category === "task")
    return [
      { name: "title", label: "Care task", required: true },
      { name: "caregiver", label: "Assigned caregiver", required: true },
      {
        name: "status",
        label: "Status",
        options: ["Pending", "Completed", "Missed"],
      },
      ...common,
    ];
  if (category === "document")
    return [
      { name: "title", label: "Document title", required: true },
      {
        name: "type",
        label: "Category",
        options: [
          "Prescription",
          "Laboratory report",
          "Imaging report",
          "Discharge summary",
          "Vaccination certificate",
          "Consultation notes",
          "Medical history",
        ],
      },
      { name: "doctor", label: "Doctor" },
      ...common,
    ];
  return [
    { name: "title", label: "Observation type", options: observationTypes },
    { name: "value", label: "Value or observation", required: true },
    { name: "unit", label: "Unit (where applicable)" },
    { name: "attachment", label: "Related document" },
    { name: "time", label: "Time", type: "time" },
    {
      name: "severity",
      label: "Severity",
      options: ["Not applicable", "Mild", "Moderate", "Severe"],
    },
    {
      name: "quantity",
      label: "Quantity / number of episodes",
      type: "number",
      min: "0",
    },
    { name: "duration", label: "Duration / frequency" },
    {
      name: "feeding",
      label: "Feeding method",
      options: [
        "Not applicable",
        "Breastfeeding",
        "Formula",
        "Mixed",
        "Complementary food",
      ],
    },
    { name: "consistency", label: "Stool consistency / flow" },
    { name: "colour", label: "Colour / associated observations" },
    { name: "end", label: "End date (cycle or event)", type: "date" },
    {
      name: "cycle",
      label: "Cycle duration (days)",
      type: "number",
      min: "1",
      max: "180",
    },
    {
      name: "flow",
      label: "Menstrual flow",
      options: ["Not applicable", "Light", "Moderate", "Heavy"],
    },
    ...common,
  ];
}
export function EditForm({
  existing = [],
  entry,
  patient,
  patients,
  documents,
  onSave,
  onClose,
}: {
  existing?: Entry[];
  entry: Partial<Entry>;
  patient: Patient;
  patients: Patient[];
  documents: Entry[];
  onSave: (e: Entry) => void;
  onClose: () => void;
}) {
  const category = entry.category || "observation";
  const fields = fieldsFor(category);
  const [draft, setDraft] = useState<Record<string, string>>(
    () =>
      ({
        ...Object.fromEntries(
          fields.map((f) => [f.name, f.options?.[0] || ""]),
        ),
        date: TODAY,
        time: category === "medication" ? "08:00" : "09:00",
        end: category === "event" ? "10:00" : "",
        start: TODAY,
        patient: patient.id,
        status:
          category === "event" || category === "medication"
            ? "Scheduled"
            : category === "task"
              ? "Pending"
              : category === "caregiver"
                ? "Active"
                : "Recorded",
        ...entry,
        attachment: entry.attachment
          ? documents.find(
              (d) => d.id === entry.attachment || d.title === entry.attachment,
            )?.id || "None"
          : "None",
      }) as Record<string, string>,
  );
  const [error, setError] = useState("");
  return (
    <Dialog
      open
      onOpenChange={onClose}
      title={`${entry.id ? "Edit" : "Add"} ${category}`}
    >
      <p className="muted">
        Fictional demonstration records only. Changes stay in this browser. All
        calendar times use Asia/Kolkata (IST, UTC+05:30).
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (
            !draft.title.trim() ||
            fields.some((f) => f.required && !draft[f.name]?.trim())
          ) {
            setError("Complete all required fields with a value.");
            return;
          }
          if (
            category === "observation" &&
            ["Menstrual cycle", "Hospital admission"].includes(draft.title) &&
            draft.end &&
            (!validDate(draft.end) || draft.end < draft.date)
          ) {
            setError("End date must be valid and on or after the start date.");
            return;
          }
          if (
            category === "medication" &&
            (!validDate(draft.start) ||
              (draft.end && !validDate(draft.end)) ||
              (draft.refill && !validDate(draft.refill)))
          ) {
            setError("Enter valid medication dates.");
            return;
          }
          if (
            category === "caregiver" &&
            draft.phone &&
            !/^\+?[\d\s()-]{6,20}$/.test(draft.phone)
          ) {
            setError(
              "Enter a valid phone number using digits, spaces, +, parentheses or hyphens.",
            );
            return;
          }
          if (!validDate(draft.date)) {
            setError("Choose a valid calendar date.");
            return;
          }
          if (duplicateEvent(existing, { ...draft, category, id: entry.id })) {
            setError(
              "This event already exists for this patient at this date and time. Edit the existing event instead.",
            );
            return;
          }
          if (category === "event" && draft.end <= draft.time) {
            setError("End time must be after start time.");
            return;
          }
          if (
            category === "medication" &&
            !/^([01]\d|2[0-3]):[0-5]\d(,\s*([01]\d|2[0-3]):[0-5]\d)*$/.test(
              draft.time,
            )
          ) {
            setError("Use 24-hour times, for example 08:00, 20:00.");
            return;
          }
          if (
            category === "medication" &&
            draft.end &&
            draft.end < draft.start
          ) {
            setError("End date must be on or after the start date.");
            return;
          }
          if (
            category === "medication" &&
            new Set(draft.time.split(",").map((t) => t.trim())).size !==
              draft.time.split(",").length
          ) {
            setError("Each dose time must be unique.");
            return;
          }
          if (
            category === "observation" &&
            draft.title === "Blood pressure" &&
            !/^\d{2,3}\/\d{2,3}$/.test(draft.value)
          ) {
            setError(
              "Enter blood pressure as systolic/diastolic, for example 128/80.",
            );
            return;
          }
          if (
            category === "observation" &&
            [
              "Blood glucose",
              "Weight",
              "Height",
              "Head circumference",
              "Sleep",
              "Temperature",
            ].includes(draft.title) &&
            (!Number.isFinite(Number(draft.value)) || Number(draft.value) <= 0)
          ) {
            setError("Enter a positive numeric measurement.");
            return;
          }
          onSave({
            ...draft,
            id: entry.id || uid(),
            category,
            patient: draft.patient,
            title: draft.title.trim(),
            date: draft.date,
            status: draft.status,
            source: draft.source,
            private:
              ["Private journal", "Menstrual cycle"].includes(draft.title) ||
              (["teen", "teen-boy"].includes(draft.patient) && sensitiveTitles.has(draft.title))
                ? "true"
                : draft.private || "false",
          });
        }}
      >
        <div className="form-grid">
          <label>
            Patient
            <select
              value={draft.patient}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  patient: e.target.value,
                  attachment: "None",
                })
              }
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          {fields
            .map((f) =>
              f.name === "attachment"
                ? {
                    ...f,
                    label: "Attach a document from Medical Records",
                    options: [
                      "None",
                      ...documents
                        .filter((d) => d.patient === draft.patient)
                        .map((d) => d.id),
                    ],
                  }
                : f,
            )
            .filter(
              (f) =>
                category !== "observation" ||
                ![
                  "quantity",
                  "duration",
                  "feeding",
                  "consistency",
                  "colour",
                  "end",
                  "cycle",
                  "flow",
                ].includes(f.name) ||
                (
                  {
                    quantity: [
                      "Feeding",
                      "Vomiting",
                      "Bowel movement",
                      "Urination / wet diapers",
                      "Falls",
                    ],
                    duration: [
                      "Feeding",
                      "Vomiting",
                      "Bowel movement",
                      "Sleep",
                      "Physical activity",
                      "Walking",
                    ],
                    feeding: ["Feeding"],
                    consistency: ["Bowel movement"],
                    colour: ["Bowel movement", "Vomiting"],
                    end: ["Menstrual cycle", "Hospital admission"],
                    cycle: ["Menstrual cycle"],
                    flow: ["Menstrual cycle"],
                  } as Record<string, string[]>
                )[f.name]?.includes(draft.title),
            )
            .map((f) => (
              <label
                key={f.name}
                className={f.type === "textarea" ? "span2" : ""}
              >
                {f.label}
                {f.required ? " *" : ""}
                {f.options ? (
                  <select
                    aria-label={f.label}
                    value={draft[f.name]}
                    onChange={(e) =>
                      setDraft({ ...draft, [f.name]: e.target.value })
                    }
                  >
                    {f.options.map((v) => (
                      <option key={v} value={v}>
                        {f.name === "attachment"
                          ? documents.find((d) => d.id === v)?.title || v
                          : v}
                      </option>
                    ))}
                  </select>
                ) : f.type === "textarea" ? (
                  <textarea
                    value={draft[f.name]}
                    onChange={(e) =>
                      setDraft({ ...draft, [f.name]: e.target.value })
                    }
                    maxLength={2000}
                  />
                ) : (
                  <input
                    type={f.type || "text"}
                    required={f.required}
                    min={f.min}
                    max={f.max}
                    maxLength={300}
                    value={draft[f.name]}
                    onChange={(e) =>
                      setDraft({ ...draft, [f.name]: e.target.value })
                    }
                  />
                )}
              </label>
            ))}
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" type="submit">
            <Check size={16} />
            Save record
          </button>
        </div>
      </form>
    </Dialog>
  );
}
export function AddButton({
  onClick,
  label = "Add record",
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <button className="primary" onClick={onClick}>
      <Plus size={17} />
      {label}
    </button>
  );
}
export function MoreButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button className="text-button" onClick={onClick}>
      {children}
      <ArrowUpRight size={16} />
    </button>
  );
}

function decodeTextDataUrl(dataUrl: string): string {
  const comma = dataUrl.indexOf(",");
  if (comma === -1) return dataUrl;
  const meta = dataUrl.slice(0, comma);
  const payload = dataUrl.slice(comma + 1);
  try {
    if (meta.includes(";base64")) {
      const bin = atob(payload);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      return new TextDecoder().decode(bytes);
    }
    return decodeURIComponent(payload);
  } catch {
    return "Unable to decode plain-text preview. Use Download original to inspect this file.";
  }
}

export function DemoFilePreview({
  file,
  mime,
  title,
  notes,
}: {
  file?: string;
  mime?: string;
  title: string;
  notes?: string;
}) {
  const isImage = Boolean(
    file && (mime?.startsWith("image/") || file.startsWith("data:image/")),
  );
  const isText = Boolean(
    file && (mime === "text/plain" || file.startsWith("data:text/plain")),
  );
  const isPdf = Boolean(
    file && (mime === "application/pdf" || file.startsWith("data:application/pdf")),
  );

  const decodedText = useMemo(
    () => (file && isText ? decodeTextDataUrl(file) : null),
    [file, isText],
  );

  const pdfBlobUrl = useMemo(() => {
    if (!file || !isPdf || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
      return null;
    }
    try {
      const comma = file.indexOf(",");
      if (comma !== -1 && file.slice(0, comma).includes(";base64")) {
        const bin = atob(file.slice(comma + 1));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
        const blob = new Blob([bytes], { type: "application/pdf" });
        return URL.createObjectURL(blob);
      }
      return null;
    } catch {
      return null;
    }
  }, [file, isPdf]);

  useEffect(() => {
    return () => {
      if (pdfBlobUrl && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(pdfBlobUrl);
      }
    };
  }, [pdfBlobUrl]);

  if (!file) {
    return <pre className="report">{notes || "No description recorded."}</pre>;
  }
  if (isImage) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        className="document-preview document-preview-image"
        src={file}
        alt={`Preview of ${title}`}
      />
    );
  }
  if (decodedText !== null) {
    return <pre className="report document-preview-text">{decodedText}</pre>;
  }
  if (isPdf) {
    return pdfBlobUrl ? (
      <iframe
        className="document-preview"
        title={`PDF preview of ${title}`}
        src={pdfBlobUrl}
      />
    ) : (
      <p className="muted">PDF preview ready via Download original below.</p>
    );
  }
  return <pre className="report">{notes || "Unsupported preview format."}</pre>;
}
