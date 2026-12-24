import pg from 'pg';

export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
db.on('error', (error) => console.error('Idle database connection failed:', error.message));
