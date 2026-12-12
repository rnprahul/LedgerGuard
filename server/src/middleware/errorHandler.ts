import { Request, Response, NextFunction, ErrorRequestHandler } from 'express';

export class AppError extends Error {
  public statusCode: number;
  public code: string;

  constructor(message: string, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

const normalizeStatusCode = (err: any): number => {
  const raw =
    typeof err?.statusCode === 'number'
      ? err.statusCode
      : typeof err?.status === 'number'
        ? err.status
        : 500;

  return Number.isInteger(raw) && raw >= 400 && raw <= 599 ? raw : 500;
};

const sendJsonError = (
  res: Response,
  statusCode: number,
  code: string,
  message: string
): void => {
  res.status(statusCode).json({
    success: false,
    code,
    message,
    error: {
      code,
      message,
    },
  });
};

/**
 * Universal error handler that guarantees a valid JSON response for every failure path.
 * Normalizes HTTP status codes (400-599), strips stack traces, and suppresses Express HTML pages.
 */
export const errorHandler: ErrorRequestHandler = (
  err: any,
  _req: Request,
  res: Response,
  next: NextFunction
): void => {
  try {
    if (res.headersSent) {
      return next(err);
    }

    res.setHeader('Content-Type', 'application/json');

    // Handle body-parser malformed JSON SyntaxError (status 400)
    if (err instanceof SyntaxError && ('body' in err || 'status' in err)) {
      sendJsonError(res, 400, 'MALFORMED_JSON', 'Malformed JSON payload in request body');
      return;
    }

    const statusCode = normalizeStatusCode(err);
    const rawCode = err?.code || (statusCode >= 500 ? 'INTERNAL_SERVER_ERROR' : 'BAD_REQUEST');
    const code = typeof rawCode === 'number' ? `ERR_${rawCode}` : String(rawCode).trim() || 'INTERNAL_SERVER_ERROR';
    const rawMessage =
      typeof err?.message === 'string' && err.message.trim()
        ? err.message.trim()
        : 'An unexpected error occurred processing your request.';

    sendJsonError(res, statusCode, code, rawMessage);
  } catch {
    if (!res.headersSent) {
      res.status(500).setHeader('Content-Type', 'application/json').end(
        JSON.stringify({
          success: false,
          code: 'CRITICAL_ERROR',
          message: 'Critical internal server error',
          error: {
            code: 'CRITICAL_ERROR',
            message: 'Critical internal server error',
          },
        })
      );
    }
  }
};
