import { prisma } from "@/infrastructure/db/client.js"
import type { IUserRepository } from "@/domain/repositories.js"

export class UserRepository implements IUserRepository {
  async exists(id: string): Promise<boolean> {
    const user = await prisma.user.findUnique({ where: { id } })
    return user !== null
  }
}
