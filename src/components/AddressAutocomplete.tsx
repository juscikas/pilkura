'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

type PhotonFeature = {
  properties: {
    name?: string;
    street?: string;
    housenumber?: string;
    city?: string;
    postcode?: string;
    countrycode?: string;
  };
  geometry: {
    coordinates: [number, number]; // [lng, lat]
  };
};

type Props = {
  onSelect: (result: { lat: number; lng: number; label: string }) => void;
  placeholder?: string;
};

function formatLabel(f: PhotonFeature) {
  const p = f.properties;
  const streetOrName = p.street || p.name;
  const parts = [
    streetOrName && p.housenumber ? `${streetOrName} ${p.housenumber}` : streetOrName,
    p.city,
  ].filter(Boolean);
  return parts.join(', ') || 'Nežinomas adresas';
}

function dedupe(features: PhotonFeature[]): PhotonFeature[] {
  const seen = new Set<string>();
  const result: PhotonFeature[] = [];
  for (const f of features) {
    const key = `${f.properties.street ?? f.properties.name ?? ''}|${f.properties.city ?? ''}|${f.properties.housenumber ?? ''}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(f);
    }
  }
  return result;
}

export default function AddressAutocomplete({ onSelect, placeholder }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PhotonFeature[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latestRequestId = useRef(0);
  const skipNextSearchRef = useRef(false);

  const search = useCallback(async (q: string) => {
    const requestId = ++latestRequestId.current;
    if (q.length < 3) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (requestId !== latestRequestId.current) return;
      setResults(dedupe(data.features || []));
      setIsOpen(true);
    } catch {
      if (requestId === latestRequestId.current) setResults([]);
    } finally {
      if (requestId === latestRequestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(query), 300);
    return () => clearTimeout(debounceRef.current);
  }, [query, search]);

  const handleSelect = (f: PhotonFeature) => {
    const [lng, lat] = f.geometry.coordinates;
    const label = formatLabel(f);
    skipNextSearchRef.current = true;
    setQuery(label);
    setResults([]);
    setIsOpen(false);
    onSelect({ lat, lng, label });
  };

  return (
    <div className="relative">
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => results.length > 0 && setIsOpen(true)}
        placeholder={placeholder || 'Įvesk adresą (gatvė, miestas)...'}
        className="w-full rounded-xl border border-edge bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-route"
        autoComplete="off"
      />
      {loading && (
        <div className="absolute right-3 top-2.5 text-sm text-ink-muted">
          ...
        </div>
      )}
      {isOpen && results.length > 0 && (
        <ul className="absolute z-10 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-edge bg-surface shadow-lg">
          {results.map((f, i) => (
            <li
              key={i}
              onClick={() => handleSelect(f)}
              className="cursor-pointer px-3 py-2 text-sm text-ink hover:bg-road"
            >
              {formatLabel(f)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}