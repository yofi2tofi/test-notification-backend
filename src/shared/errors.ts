export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message)
    this.name = "AppError"
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, id: string) {
    super(404, `${resource} with id '${id}' not found`)
    this.name = "NotFoundError"
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, message)
    this.name = "ConflictError"
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(422, message)
    this.name = "ValidationError"
  }
}
