export type TimeCategory = "bullet" | "blitz" | "rapid" | "custom";

export interface TimeControlPreset {
  id: string;
  label: string;
  category: Exclude<TimeCategory, "custom">;
  initialMinutes: number;
  incrementSeconds: number;
  initialMs: number;
  incrementMs: number;
}

export const TIME_CONTROL_PRESETS: TimeControlPreset[] = [
  { id: "1+0", label: "1+0", category: "bullet", initialMinutes: 1, incrementSeconds: 0, initialMs: 60_000, incrementMs: 0 },
  { id: "2+1", label: "2+1", category: "bullet", initialMinutes: 2, incrementSeconds: 1, initialMs: 120_000, incrementMs: 1_000 },
  { id: "3+0", label: "3+0", category: "blitz", initialMinutes: 3, incrementSeconds: 0, initialMs: 180_000, incrementMs: 0 },
  { id: "3+2", label: "3+2", category: "blitz", initialMinutes: 3, incrementSeconds: 2, initialMs: 180_000, incrementMs: 2_000 },
  { id: "5+0", label: "5+0", category: "blitz", initialMinutes: 5, incrementSeconds: 0, initialMs: 300_000, incrementMs: 0 },
  { id: "10+0", label: "10+0", category: "rapid", initialMinutes: 10, incrementSeconds: 0, initialMs: 600_000, incrementMs: 0 },
  { id: "10+5", label: "10+5", category: "rapid", initialMinutes: 10, incrementSeconds: 5, initialMs: 600_000, incrementMs: 5_000 },
  { id: "15+10", label: "15+10", category: "rapid", initialMinutes: 15, incrementSeconds: 10, initialMs: 900_000, incrementMs: 10_000 },
];

export function resolveTimeControl(
  minutes: number,
  incrementSeconds: number
): { label: string; category: TimeCategory; initialMs: number; incrementMs: number } {
  const safeMin = Math.max(0.5, Math.min(180, minutes));
  const safeInc = Math.max(0, Math.min(120, Math.round(incrementSeconds)));
  const initialMs = Math.round(safeMin * 60_000);
  const incrementMs = safeInc * 1_000;
  const totalSecondsEst = safeMin * 60 + 40 * safeInc;

  let category: TimeCategory = "rapid";
  if (totalSecondsEst < 180) category = "bullet";
  else if (totalSecondsEst < 600) category = "blitz";
  else if (totalSecondsEst <= 3600) category = "rapid";
  else category = "custom";

  const label = `${Number.isInteger(safeMin) ? safeMin : safeMin.toFixed(1)}+${safeInc}`;
  return { label, category, initialMs, incrementMs };
}

export function getPresetByLabel(label: string): TimeControlPreset | undefined {
  return TIME_CONTROL_PRESETS.find((p) => p.label === label || p.id === label);
}
