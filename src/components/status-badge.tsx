const tones: Record<string, { bg: string; fg: string }> = {
  pending: { bg: "#f1f5f9", fg: "#475569" },
  confirmed: { bg: "#dcfce7", fg: "#166534" },
  rejected: { bg: "#fee2e2", fg: "#991b1b" },
  duplicate: { bg: "#fef3c7", fg: "#92400e" },
  disputed: { bg: "#ffedd5", fg: "#9a3412" },
  fixed: { bg: "#dbeafe", fg: "#1d4ed8" },
  wont_fix: { bg: "#f1f5f9", fg: "#475569" },
  open: { bg: "#dbeafe", fg: "#1d4ed8" },
  closed: { bg: "#f1f5f9", fg: "#475569" },
};

export function StatusBadge({ value }: { value: string }) {
  const tone = tones[value] ?? tones.pending;
  return <span style={{ background: tone.bg, color: tone.fg, borderRadius: 999, padding: "4px 8px", fontSize: 12, fontWeight: 800, textTransform: "uppercase" }}>{value.replaceAll("_", " ")}</span>;
}
