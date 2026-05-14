import { useState } from 'react';

type Props = {
  hopDepth: number;
  onHopDepthChange: (n: number) => void;
  onSearch: (q: string) => void;
  onReload: () => void;
};

export function Controls({ hopDepth, onHopDepthChange, onSearch, onReload }: Props) {
  const [q, setQ] = useState('');
  return (
    <div className="toolbar">
      <label htmlFor="hop">Hop depth</label>
      <select
        id="hop"
        value={hopDepth}
        onChange={(e) => onHopDepthChange(Number(e.target.value))}
      >
        <option value={0}>0 (liked only)</option>
        <option value={1}>1</option>
        <option value={2}>2</option>
      </select>
      <input
        placeholder="Search title…"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          onSearch(e.target.value);
        }}
      />
      <button onClick={onReload}>Reload</button>
    </div>
  );
}
