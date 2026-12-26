import type { Sql } from 'postgres';

const isReady = async (db: Sql) => {
  try {
    const [state] = await db`
      SELECT EXISTS(SELECT FROM networks)
        AND EXISTS(SELECT FROM cities) AS ready
    `;

    return state?.ready === true;
  } catch {
    return false;
  }
};

export { isReady };
