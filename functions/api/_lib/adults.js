/**
 * Who may show things in public: an adult, by the birthday they gave or, where
 * they gave none, by answering yes to "Are you 18 or older?" (migration 068,
 * proposed 23 December 2026). The view collector_adults holds the rule; every
 * public read joins it through here, so the map, the wall and the letters can
 * never disagree.
 */

/** `where` is the moment to be an adult at, as SQL. `everywhere` allows for any time zone. */
function rule({ user, at, everywhere }) {
  return {
    now: `JOIN collector_adults AS adult ON adult.user_id = ${user}
       AND adult.${everywhere ? 'adult_everywhere_from' : 'adult_from'} <= date(${at})`,
    // Before migration 068 a birthday is the only proof.
    before: `JOIN profiles AS adult ON adult.user_id = ${user}
       AND date(adult.birth_date) = adult.birth_date
       AND date(adult.birth_date, '+18 years'${everywhere ? ", '+1 day'" : ''}) <= date(${at})`,
  };
}

/**
 * Runs a public read that joins the rule. `read` is given a function that
 * writes the join, and is called again with the older rule on a database that
 * does not have migration 068 yet, so the map never goes dark in between.
 */
export async function readAdults(read) {
  try {
    return await read((input) => rule(input).now);
  } catch (error) {
    if (!/no such table:\s*(main\.)?collector_adults/i.test(String(error?.message))) throw error;
    return read((input) => rule(input).before);
  }
}

/** Whether they answered yes. False on a database without the table. */
export async function saidAdult(db, internalUserId) {
  try {
    return Boolean(await db.prepare(
      'SELECT 1 FROM collector_adult_answers WHERE user_id = ?1',
    ).bind(internalUserId).first());
  } catch (error) {
    if (/no such table/i.test(String(error?.message))) return false;
    throw error;
  }
}

export async function sayAdult(db, { internalUserId, now }) {
  await db.prepare(
    `INSERT INTO collector_adult_answers (user_id, answered_at) VALUES (?1, ?2)
     ON CONFLICT(user_id) DO NOTHING`,
  ).bind(internalUserId, now).run();
}
