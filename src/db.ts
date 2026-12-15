import postgres from 'postgres';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
export const connect = (timeout = 75) =>
  postgres(process.env.DATABASE_URL!, {
    connection: { statement_timeout: timeout },
    connect_timeout: 2,
    onnotice: () => {},
  });
