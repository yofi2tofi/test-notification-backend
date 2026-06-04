import { startServer } from "@/infrastructure/http/server.js"
import { seedDefaults } from "@/infrastructure/db/seed-defaults.js"

async function main() {
  await seedDefaults()
  await startServer()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
