// Pašalina lietuviškas juridinio asmens formas (UAB, MB, AB ir t.t.)
// iš įmonės/tinklo pavadinimo — palieka tik patį prekės ženklą.
// Naudojama TIK rodymui (formos value/DB reikšmė lieka nepakitusi,
// kad SQL palyginimas s.company = a.brand veiktų teisingai).
const LEGAL_FORM_PREFIX = /^(UAB|AB|MB|VšĮ|VĮ|IĮ|ŽŪB|KŪB|TŪB)\s+/i;

export function cleanBrandName(name: string): string {
  return name.replace(LEGAL_FORM_PREFIX, "").trim();
}