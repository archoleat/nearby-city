import postgres from 'postgres';

const connect = (databaseUrl: string | undefined, timeout = 75) => {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }

  return postgres(databaseUrl, {
    connect_timeout: 2,
    connection: { statement_timeout: timeout },
    onnotice: () => {},
  });
};

export { connect };
