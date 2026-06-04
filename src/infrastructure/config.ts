import "dotenv/config"

const required = (value: string | undefined, name: string): string => {
  if (!value && process.env.NODE_ENV !== "test") {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value ?? ""
}

export const config = {
  port: parseInt(process.env.PORT ?? "3000", 10),
  databaseUrl: required(process.env.DATABASE_URL, "DATABASE_URL"),
  nodeEnv: process.env.NODE_ENV ?? "development",
} as const
