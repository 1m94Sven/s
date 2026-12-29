/** Shown above search results that only fit with typing mistakes. */
export const GuessHint = ({ show }: { show: boolean }) => (show ? <p role="status" className="px-1 py-2 text-[12.5px] text-muted">Nichts genau so gefunden. Meintest du:</p> : null);
