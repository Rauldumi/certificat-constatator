export interface DiffLinie {
  camp: string;
  vechi: string | null;
  nou: string | null;
  eSchimbare: boolean; 
}

export function parseDetalii(detalii: string | null): DiffLinie[] {
  if (!detalii || !detalii.trim()) return [];

  const linii: DiffLinie[] = [];
  for (const bucataRaw of detalii.split('; ')) {
    const bucata = bucataRaw.trim();
    if (!bucata) continue;

    const idxColon = bucata.indexOf(': ');
    if (idxColon !== -1) {
      const camp = bucata.slice(0, idxColon);
      const rest = bucata.slice(idxColon + 2);
      const idxSageata = rest.indexOf(' → ');
      if (idxSageata !== -1) {
        linii.push({
          camp,
          vechi: rest.slice(0, idxSageata),
          nou: rest.slice(idxSageata + 3),
          eSchimbare: true,
        });
        continue;
      }
    }

    linii.push({ camp: bucata, vechi: null, nou: null, eSchimbare: false });
  }
  return linii;
}