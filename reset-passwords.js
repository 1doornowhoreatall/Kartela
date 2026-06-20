const bcrypt = require('bcrypt');
const { Client } = require('pg');

async function run() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  
  const hash = await bcrypt.hash('Password123!', 12);
  console.log('New hash:', hash);
  
  const res1 = await client.query('UPDATE users SET password_hash = $1, failed_login_attempts = 0, lockout_until = NULL RETURNING email', [hash]);
  console.log('Updated users:', res1.rows.map(r => r.email).join(', '));
  
  const res2 = await client.query('UPDATE platform_admins SET password_hash = $1, failed_login_attempts = 0, lockout_until = NULL RETURNING email', [hash]);
  console.log('Updated admins:', res2.rows.map(r => r.email).join(', '));
  
  await client.end();
}
run().catch(console.error);
