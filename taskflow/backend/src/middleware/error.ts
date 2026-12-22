import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { HttpError } from '../errors.ts';

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ZodError) {
    res.status(400).json({ error: 'Input tidak valid', details: error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })) });
  } else if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
  } else if (error.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'JSON tidak valid' });
  } else if (error.type === 'entity.too.large') {
    res.status(413).json({ error: 'Request terlalu besar' });
  } else {
    console.error(error);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
};
