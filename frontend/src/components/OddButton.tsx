import { useBetslip, type Selection } from '../betslip/BetslipContext';

interface Props {
  label: string;        // texto corto del botón ("1", "Más de 2.5"...)
  price?: number;
  prob?: number;
  selection?: Omit<Selection, 'price'>;
}

/** Botón de cuota estilo casa de apuestas: clic para añadir/quitar del boleto. */
export default function OddButton({ label, price, prob, selection }: Props) {
  const { toggle, has } = useBetslip();
  const active = selection && price !== undefined ? has(selection.eventId, selection.market, selection.outcome) : false;

  function handleClick() {
    if (!selection || price === undefined) return;
    toggle({ ...selection, price, modelProb: prob });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={price === undefined}
      className={`group flex min-w-[64px] flex-1 flex-col items-center rounded-md px-3 py-1.5 transition disabled:cursor-default ${
        active ? 'bg-orange-500' : 'bg-zinc-800 hover:bg-orange-600'
      }`}
    >
      <span className={`text-[10px] font-medium uppercase tracking-wide ${active ? 'text-orange-50' : 'text-zinc-500 group-hover:text-orange-50'}`}>
        {label}
      </span>
      <span className={`font-bold ${active ? 'text-zinc-950' : 'text-zinc-50'}`}>
        {price !== undefined ? price.toFixed(2) : '—'}
      </span>
      {prob !== undefined && prob !== null && (
        <span className={`text-[10px] ${active ? 'text-zinc-900' : 'text-zinc-400 group-hover:text-orange-100'}`}>
          {(prob * 100).toFixed(0)}%
        </span>
      )}
    </button>
  );
}
