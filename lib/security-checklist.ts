// The security baseline for every managed system, checked once a month.
//
// Every client gets the same list. Each saved record keeps its own copy of the
// items, so changing this list never rewrites what was checked in the past.
// When you change it, change the version too.
//
// Clients see the labels and whether each was done. They never see the notes.

export const CHECKLIST_VERSION = "2026-12";

export const CHECKLIST: { key: string; label: string; how: string }[] = [
  { key: "access", label: "Access reviewed", how: "Everyone with access still needs it, at the right level. Former staff are removed." },
  { key: "secrets", label: "Passwords and keys checked", how: "None in the code or sent to the browser. Any that may have leaked are replaced." },
  { key: "patches", label: "Security updates applied", how: "Known vulnerabilities in the software it depends on are fixed or written up." },
  { key: "data", label: "Data access rules checked", how: "Signed-out visitors can't read records. Clients can't read each other's." },
  { key: "backups", label: "Backups confirmed", how: "The latest backup finished and covers the data that matters." },
  { key: "restore", label: "Backup restore tested (at least once a quarter)", how: "Restore a copy somewhere separate. In months you don't, leave it unticked and note the date of the last test." },
  { key: "errors", label: "Errors and unusual activity reviewed", how: "Error logs and sign-in activity read. Anything unexplained followed up." },
  { key: "services", label: "Domains and connected services checked", how: "Domains, certificates, AI models and APIs. Nothing expired or about to be shut down." },
];

export type CheckItem = { key: string; label: string; done: boolean; note: string };
