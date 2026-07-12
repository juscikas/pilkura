// Pašalina lietuviškas juridinio asmens formas (UAB, MB, AB ir t.t.)
// iš įmonės/tinklo pavadinimo — palieka tik patį prekės ženklą.
// Naudojama TIK rodymui (formos value/DB reikšmė lieka nepakitusi,
// kad SQL palyginimas s.company = a.brand veiktų teisingai).
const LEGAL_FORM_PREFIX = /^(UAB|AB|MB|VšĮ|VĮ|IĮ|ŽŪB|KŪB|TŪB)\s+/i;

export function cleanBrandName(name: string): string {
  return name.replace(LEGAL_FORM_PREFIX, "").trim();
}

// Formatuoja "prieš kiek laiko" lietuviškai. Naudojame santrumpas
// (min./val./d.), kad išvengtume sudėtingo lietuvių kalbos skaičių
// linksniavimo (1 minutė, 2 minutės, 10 minučių...).
export function formatRelativeTime(dateStr: string): string {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const diffMin = Math.floor(diffMs / 60_000);

  if (diffMin < 1) return "ką tik";
  if (diffMin < 60) return `prieš ${diffMin} min.`;

  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `prieš ${diffH} val.`;

  const diffD = Math.floor(diffH / 24);
  return `prieš ${diffD} d.`;
}