import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ invalid_type_error: 'Tickets must be a number' })
    .int('Tickets must be a whole number')
    .min(1, 'Book at least one ticket'),
});

export type BookTicketsBody = z.infer<typeof bookTicketsSchema>;
