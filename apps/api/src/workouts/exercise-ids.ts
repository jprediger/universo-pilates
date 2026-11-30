/**
 * Why a workout's exercise list can't be saved, or null if it can. `found` is what the
 * studio has among the requested ids; `kept` are the exercises the workout already had.
 * Archived exercises may stay in a workout, but can't be added to one.
 */
export function exerciseIdsError(
  requested: string[],
  found: { id: string; archived: boolean }[],
  kept: Set<string>,
): string | null {
  const byId = new Map(found.map((e) => [e.id, e]));
  for (const id of requested) {
    const exercise = byId.get(id);
    if (!exercise) {
      return 'Exercício inválido.';
    }
    if (exercise.archived && !kept.has(id)) {
      return 'Exercício arquivado não pode ser adicionado.';
    }
  }
  return null;
}
