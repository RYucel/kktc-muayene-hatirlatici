import { config } from "dotenv";

// Next.js ile aynı öncelik: önce .env.local, sonra .env.
config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });
