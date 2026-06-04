import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("@/infrastructure/db/client.js", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
  },
}))

import { prisma } from "@/infrastructure/db/client.js"
import { UserRepository } from "@/infrastructure/repositories/user.repository.js"

describe("UserRepository", () => {
  let repo: UserRepository

  beforeEach(() => {
    vi.clearAllMocks()
    repo = new UserRepository()
  })

  describe("exists", () => {
    it("returns true when user exists", async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: "user1", createdAt: new Date() })

      const result = await repo.exists("user1")

      expect(result).toBe(true)
      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { id: "user1" } })
    })

    it("returns false when user does not exist", async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue(null)

      const result = await repo.exists("nonexistent")

      expect(result).toBe(false)
    })
  })
})
