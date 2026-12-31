/** Counts a sitting down. Time spent on pause does not count. All times are in milliseconds. */
export function createTimer() {
  let left = null;
  let endsAt = null;

  return {
    /** Zero minutes means no limit. */
    start(minutes, now) {
      left = minutes ? minutes * 60_000 : null;
      endsAt = left === null ? null : now + left;
    },

    pause(now) {
      left = this.left(now);
      endsAt = null;
    },

    resume(now) {
      endsAt = left === null ? null : now + left;
    },

    clear() {
      left = null;
      endsAt = null;
    },

    /** What remains, or null without a limit. */
    left: (now) => (endsAt === null ? left : Math.max(0, endsAt - now)),
    isOver: (now) => endsAt !== null && now >= endsAt,
  };
}

/** "24:59" */
export function clockFace(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
