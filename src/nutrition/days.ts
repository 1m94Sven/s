/**
 * Days that count for averages: logged days without today, because a day that is still running (only breakfast so far)
 * would pull every average down. If today is the only logged day, it is used after all.
 */
export function daysForAverage(days: string[], isLogged: (d: string) => boolean, today: string): string[] {
  const logged = days.filter(isLogged);
  const finished = logged.filter((d) => d !== today);
  return finished.length ? finished : logged;
}
