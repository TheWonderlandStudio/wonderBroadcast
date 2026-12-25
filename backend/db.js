import pg from 'pg'

const { Pool } = pg

let pool = null

function getConnectionString() {
  return (process.env.DATABASE_URL || '').trim()
}

export function isDatabaseConfigured() {
  return Boolean(getConnectionString())
}

export function getPool() {
  const connectionString = getConnectionString()
  if (!connectionString) throw new Error('DATABASE_URL is not configured.')
  if (!pool) {
    const needsSsl = /[?&]sslmode=(require|verify-ca|verify-full)\b/i.test(connectionString)
    pool = new Pool({
      connectionString,
      ssl: needsSsl ? { rejectUnauthorized: true } : undefined,
      max: 5,
    })
    pool.on('error', (err) => {
      console.error('Postgres pool error:', err.message)
    })
  }
  return pool
}

export async function initDatabase() {
  await getPool().query(`
    CREATE TABLE IF NOT EXISTS users (
      email TEXT PRIMARY KEY,
      name TEXT NOT NULL
    )
  `)
}

export async function upsertUser({ name, email }) {
  const result = await getPool().query(
    `INSERT INTO users (email, name)
     VALUES ($1, $2)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
     RETURNING name, email`,
    [email, name],
  )
  return result.rows[0]
}

export async function findUserByEmail(email) {
  const result = await getPool().query(
    'SELECT name, email FROM users WHERE email = $1',
    [email],
  )
  return result.rows[0] || null
}

export async function closeDatabase() {
  if (!pool) return
  const current = pool
  pool = null
  await current.end()
}
