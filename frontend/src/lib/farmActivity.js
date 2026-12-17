export const activities = {
  observation: ["Field observation", "పొలం పరిశీలన", ""],
  expense: ["Expense", "ఖర్చు", "₹"],
  income: ["Income", "ఆదాయం", "₹"],
  water: ["Irrigation", "నీటిపారుదల", "litres"],
  purchase: ["Fertilizer purchased", "ఎరువుల కొనుగోలు", "kg"],
  usage: ["Fertilizer used", "వాడిన ఎరువులు", "kg"],
  loss: ["Crop loss", "పంట నష్టం", "ha"],
  logistics: ["Harvest arrangement", "కోత ఏర్పాట్లు", ""],
  consultation: ["Question for agronomist", "వ్యవసాయ నిపుణునికి ప్రశ్న", ""],
  review: ["Reviewer response", "నిపుణుని స్పందన", ""]
};
export function validActivity(row) {
  return row && Object.hasOwn(activities, row.kind) && typeof row.fieldId === "string" &&
    typeof row.season === "string" && !!row.season.trim() && typeof row.note === "string" && !!row.note.trim() &&
    /^\d{4}-\d{2}-\d{2}$/.test(row.date) && Number.isFinite(Date.parse(row.date)) &&
    new Date(row.date).toISOString().slice(0,10) === row.date && Number.isFinite(Date.parse(row.recorded)) &&
    (row.quantity === null || Number.isFinite(row.quantity) && row.quantity >= 0) &&
    (!["income","expense","purchase","usage"].includes(row.kind) || row.quantity !== null) &&
    ["measured","estimated","unknown"].includes(row.basis) &&
    typeof row.product === "string" && (!["purchase","usage"].includes(row.kind) || !!row.product.trim()) &&
    (row.photo === "" || typeof row.photo === "string" && row.photo.length <= 350000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(row.photo));
}
export function seasonTotals(rows) {
  const result = { expense: 0, income: 0, stock: new Map() };
  for (const row of rows) {
    if (row.kind === "income" || row.kind === "expense") result[row.kind] += row.quantity;
    if (row.kind === "purchase" || row.kind === "usage") {
      const key = row.product.trim().toLowerCase();
      result.stock.set(key, (result.stock.get(key) || 0) + row.quantity * (row.kind === "purchase" ? 1 : -1));
    }
  }
  return result;
}

export function quantityIssue(entry) {
  if (activities[entry.kind]?.[2] && entry.quantity === null && entry.basis !== "unknown") {
    return "missing";
  }
  return null;
}
