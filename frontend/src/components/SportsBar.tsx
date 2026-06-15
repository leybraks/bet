const SPORTS = [
  { key: 'soccer', label: 'Fútbol', icon: '⚽' },
  { key: 'basketball', label: 'Básquet', icon: '🏀' },
  { key: 'tennis', label: 'Tenis', icon: '🎾' },
  { key: 'baseball', label: 'Béisbol', icon: '⚾' },
  { key: 'icehockey', label: 'Hockey', icon: '🏒' },
];

interface Props {
  selected: string;
  onSelect: (key: string) => void;
}

/** Barra horizontal de deportes (estilo Betano). */
export default function SportsBar({ selected, onSelect }: Props) {
  return (
    <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
      {SPORTS.map((s) => (
        <button
          key={s.key}
          onClick={() => onSelect(s.key)}
          className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
            selected === s.key
              ? 'bg-orange-500 text-zinc-950'
              : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
          }`}
        >
          <span>{s.icon}</span>
          {s.label}
        </button>
      ))}
    </div>
  );
}
