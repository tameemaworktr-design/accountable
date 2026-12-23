// Invented sample data for the mockups. "Today" is fixed so every screen and screenshot matches.
// Figures are calculated with the formulas in docs/spec.md, not typed in.
const TODAY = "2026-12-22";
const STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];
const OPEN = STAGES.slice(0, 4);
const USUAL = { New: 10, Qualified: 25, Proposal: 50, Negotiation: 75, Won: 100, Lost: 0 };

// name, organization, stage, value, probability (null = usual), close date, stage it was lost from
const DEALS = [
  ["Cold storage sensors", "Harbour Lane Foods", "New", 28000, null, "2027-03-12"],
  ["Clinic booking system", "Maple Street Dental", "New", 16500, null, "2027-02-26"],
  ["Fleet tracking trial", "Redfern Logistics", "New", 42000, 20, "2027-03-31"],
  ["Showroom lighting", "Oak & Tiller", "New", 12000, null, "2027-02-10"],
  ["Staff training pack", "Brightwater School", "New", 9800, null, "2026-12-15"],
  ["Solar site survey", "Penrose Energy", "New", 35000, null, "2027-04-16"],
  ["Warehouse scanners", "Northwind Trading", "Qualified", 54000, null, "2027-02-05"],
  ["Guest wifi upgrade", "The Larkspur Hotel", "Qualified", 31000, 40, "2027-01-29"],
  ["Payroll changeover", "Calder & Sons", "Qualified", 22500, null, "2027-02-19"],
  ["Lab stock control", "Alder Biotech", "Qualified", 68000, null, "2027-03-05"],
  ["Menu tablets", "Saffron Table", "Qualified", 14200, null, "2026-12-18"],
  ["Annual support plan", "Redfern Logistics", "Proposal", 48000, null, "2027-01-22"],
  ["Site safety system", "Kestrel Construction", "Proposal", 92000, 60, "2027-01-30"],
  ["Patient records move", "Fernhill Clinic", "Proposal", 76000, null, "2027-02-12"],
  ["Loyalty program", "Juniper Coffee", "Proposal", 24000, null, "2026-12-11"],
  ["Design studio licences", "Studio Marlowe", "Proposal", 18600, null, "2027-01-15"],
  ["Regional rollout", "Northwind Trading", "Negotiation", 124000, 80, "2027-01-08"],
  ["Turbine monitoring", "Penrose Energy", "Negotiation", 86000, null, "2027-01-20"],
  ["Head office refit", "Kestrel Construction", "Negotiation", 58000, null, "2026-12-30"],
  ["Till replacement", "Saffron Table", "Negotiation", 21400, 90, "2026-12-19"],

  ["Dispatch screens", "Redfern Logistics", "Won", 38000, null, "2026-12-16"],
  ["Reception refresh", "The Larkspur Hotel", "Won", 26500, null, "2026-12-09"],
  ["Tablet order", "Brightwater School", "Won", 19500, null, "2026-12-03"],
  ["Batch tracking", "Harbour Lane Foods", "Won", 64000, null, "2026-11-24"],
  ["Office network", "Calder & Sons", "Won", 31000, null, "2026-11-10"],
  ["Grid reporting", "Penrose Energy", "Won", 72000, null, "2026-10-27"],
  ["Stock count app", "Oak & Tiller", "Won", 14500, null, "2026-10-14"],
  ["Shift planner", "Juniper Coffee", "Won", 11800, null, "2026-10-06"],
  ["Crane inspections", "Kestrel Construction", "Won", 47000, null, "2026-09-18"],
  ["Sample archive", "Alder Biotech", "Won", 39000, null, "2026-09-03"],
  ["X-ray storage", "Maple Street Dental", "Won", 23000, null, "2026-08-20"],
  ["Route planning", "Redfern Logistics", "Won", 55000, null, "2026-07-29"],
  ["Supplier portal", "Northwind Trading", "Won", 33500, null, "2026-07-08"],
  ["Ward displays", "Fernhill Clinic", "Won", 41000, null, "2026-06-17"],
  ["Archive scanning", "Calder & Sons", "Won", 12500, null, "2026-06-04"],
  ["Classroom audio", "Brightwater School", "Won", 27000, null, "2026-05-21"],
  ["Conference suite", "The Larkspur Hotel", "Won", 44000, null, "2026-04-23"],
  ["Render server", "Studio Marlowe", "Won", 17500, null, "2026-04-09"],
  ["Battery pilot", "Penrose Energy", "Won", 36000, null, "2026-03-19"],
  ["Label printers", "Harbour Lane Foods", "Won", 15500, null, "2026-02-25"],
  ["Tool tracking", "Kestrel Construction", "Won", 29000, null, "2026-02-11"],
  ["Booking website", "Saffron Table", "Won", 18000, null, "2026-01-22"],

  ["Lone worker alarms", "Penrose Energy", "Lost", 26000, null, "2026-12-08", "Proposal"],
  ["Website rebuild", "Oak & Tiller", "Lost", 21000, null, "2026-11-17", "Qualified"],
  ["Freezer monitoring", "Harbour Lane Foods", "Lost", 45000, null, "2026-10-20", "Negotiation"],
  ["Library system", "Brightwater School", "Lost", 33000, null, "2026-09-11", "Proposal"],
  ["Clean room upgrade", "Alder Biotech", "Lost", 82000, null, "2026-08-06", "Qualified"],
  ["Card readers", "Juniper Coffee", "Lost", 8500, null, "2026-06-25", "New"],
  ["Mobile workshop", "Calder & Sons", "Lost", 37000, null, "2026-05-13", "New"],
  ["Spa booking", "The Larkspur Hotel", "Lost", 19000, null, "2026-03-04", "Qualified"],
].map(([name, org, stage, value, p, close, lostFrom], id) =>
  ({ id, name, org, stage, value, probability: p ?? USUAL[stage], close, lostFrom }));

// type, description, linked record, follow-up date
const FOLLOW_UPS = [
  ["Call", "Chase the signed till order", "Till replacement", "2026-12-17"],
  ["Email", "Send the revised loyalty quote", "Loyalty program", "2026-12-18"],
  ["Call", "Ask who approves the training budget", "Hannah Brook", "2026-12-20"],
  ["Note", "Check menu tablet stock with the supplier", "Menu tablets", "2026-12-21"],
  ["Call", "Agree the start date for the refit", "Head office refit", "2026-12-22"],
  ["Email", "Send the rollout contract to Priya", "Regional rollout", "2026-12-22"],
  ["Call", "Talk through turbine alert levels", "Turbine monitoring", "2026-12-23"],
  ["Email", "Share two hotel references", "Guest wifi upgrade", "2026-12-24"],
  ["Call", "Catch up after the site visit", "Marcus Hale", "2026-12-29"],
  ["Note", "Prepare the safety system demo", "Site safety system", "2026-12-30"],
  ["Email", "Confirm the licence count", "Design studio licences", "2027-01-04"],
  ["Call", "Review the records move plan", "Patient records move", "2027-01-05"],
].map(([type, text, record, date], id) => ({ id, type, text, record, date, done: false }));

const ACTIVITY = [
  ["Stage", "Moved from Proposal to Negotiation", "Head office refit", "Today, 9:40"],
  ["Call", "Priya is happy with the price and wants a January start", "Regional rollout", "Today, 9:05"],
  ["Email", "Sent the support plan proposal", "Annual support plan", "Yesterday, 16:20"],
  ["Stage", "Moved from Qualified to Proposal", "Site safety system", "Yesterday, 11:15"],
  ["Note", "They need scanners that work in the cold store", "Warehouse scanners", "18 Dec, 14:30"],
  ["Call", "Left a message about the till order", "Till replacement", "17 Dec, 10:10"],
  ["Stage", "Moved from Negotiation to Won", "Dispatch screens", "16 Dec, 15:45"],
  ["Email", "Asked for the current menu list", "Menu tablets", "15 Dec, 9:25"],
  ["Call", "Introduced the lab stock system to the new manager", "Lab stock control", "14 Dec, 13:00"],
  ["Stage", "Moved from Negotiation to Won", "Reception refresh", "9 Dec, 17:05"],
].map(([type, text, record, when]) => ({ type, text, record, when }));

const money = (n) => "$" + n.toLocaleString("en-US");
const shortMoney = (n) => (n >= 1000 ? "$" + Math.round(n / 1000) + "K" : "$" + n);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const niceDate = (iso) => {
  if (!iso) return "No date";
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
const isOpen = (d) => OPEN.includes(d.stage);
const isLate = (d) => isOpen(d) && !!d.close && d.close < TODAY;
const expected = (d) => Math.floor((d.value * d.probability + 50) / 100);
const sum = (list, f) => list.reduce((t, x) => t + f(x), 0);

function totals(list) {
  return { count: list.length, value: sum(list, (d) => d.value), expected: sum(list, expected) };
}
const stageTotals = (stage) => totals(DEALS.filter((d) => d.stage === stage));
const openTotals = () => totals(DEALS.filter(isOpen));

function monthly() {
  return MONTHS.map((label, i) => {
    const key = `2026-${String(i + 1).padStart(2, "0")}`;
    const won = DEALS.filter((d) => d.stage === "Won" && d.close.startsWith(key));
    return { label, deals: won.length, revenue: sum(won, (d) => d.value) };
  });
}

function funnel() {
  const reached = (d) => STAGES.indexOf(d.stage === "Lost" ? d.lostFrom || "New" : d.stage);
  return STAGES.slice(0, 5).map((stage, i) => ({
    stage, value: sum(DEALS.filter((d) => reached(d) >= i), (d) => d.value),
  }));
}
