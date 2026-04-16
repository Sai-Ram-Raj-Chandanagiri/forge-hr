import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/index.js';
import { logger } from './logger.js';
import { config } from '../config/index.js';
import type { ApiErrorResponse } from '../types/index.js';

/**
 * Type guard for Prisma's PrismaClientKnownRequestError.
 * Uses name-based detection so it works even when @prisma/client hasn't been generated yet.
 */
function isPrismaKnownError(
  err: Error,
): err is Error & { code: string; meta?: Record<string, unknown> } {
  return err.constructor.name === 'PrismaClientKnownRequestError';
}

function isPrismaValidationError(err: Error): boolean {
  return err.constructor.name === 'PrismaClientValidationError';
}

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = req.requestId;

  // Handle AppError subclasses
  if (err instanceof AppError) {
    logger.warn(
      { requestId, err: { code: err.code, message: err.message, statusCode: err.statusCode } },
      'application error',
    );

    const response: ApiErrorResponse = {
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
    };

    res.status(err.statusCode).json(response);
    return;
  }

  // Handle Prisma known request errors
  if (isPrismaKnownError(err)) {
    logger.warn(
      { requestId, prismaCode: err.code, message: err.message },
      'prisma known error',
    );

    if (err.code === 'P2002') {
      // Unique constraint violation
      const target = (err.meta?.target as string[] | undefined) || [];
      const response: ApiErrorResponse = {
        success: false,
        error: {
          code: 'CONFLICT',
          message: `A record with that ${target.join(', ') || 'value'} already exists`,
          details: { fields: target },
        },
      };
      res.status(409).json(response);
      return;
    }

    if (err.code === 'P2025') {
      // Record not found
      const response: ApiErrorResponse = {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'The requested record was not found',
        },
      };
      res.status(404).json(response);
      return;
    }

    // Other Prisma errors
    const response: ApiErrorResponse = {
      success: false,
      error: {
        code: 'DATABASE_ERROR',
        message: 'A database error occurred',
      },
    };
    res.status(500).json(response);
    return;
  }

  // Handle Prisma validation errors
  if (isPrismaValidationError(err)) {
    logger.warn({ requestId, message: err.message }, 'prisma validation error');

    const response: ApiErrorResponse = {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid data provided',
      },
    };
    res.status(400).json(response);
    return;
  }

  // Unknown errors
  logger.error(
    {
      requestId,
      err: {
        name: err.name,
        message: err.message,
        stack: config.nodeEnv === 'development' ? err.stack : undefined,
      },
    },
    'unhandled error',
  );

  const response: ApiErrorResponse = {
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message:
        config.nodeEnv === 'production'
          ? 'An unexpected error occurred'
          : err.message,
    },
  };

  res.status(500).json(response);
}
