import postgres from 'postgres';

const connect = (databaseUrl: string | undefined, timeout = 75) => {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }

  return postgres(databaseUrl, {
    connection: { statement_timeout: timeout },
    connect_timeout: 2,
    onnotice: () => {},
  });
};

export { connect };
