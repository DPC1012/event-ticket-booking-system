import { z } from 'zod';

export const ticketPriceSchema = z
  .number({ invalid_type_error: 'Ticket price must be a number' })
  .finite('Ticket price must be a finite number')
  .nonnegative('Ticket price cannot be negative')
  .refine(
    (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6,
    'Ticket price can have at most two decimal places',
  );

export const createEventSchema = z.object({
  code: z.string().trim().min(1, 'Event code is required').max(50),
  name: z.string().trim().min(1, 'Event name is required').max(200),
  venue: z.string().trim().min(1, 'Venue is required').max(200),
  category: z.string().trim().min(1, 'Category is required').max(100),
  dateTime: z.string().datetime({ offset: true, message: 'Enter a valid ISO date and time' }),
  ticketPrice: ticketPriceSchema,
  seatsAvailable: z
    .number({ invalid_type_error: 'Seats must be a number' })
    .int('Seats must be a whole number')
    .nonnegative('Seats cannot be negative')
    .max(1_000_000),
});

export type CreateEventBody = z.infer<typeof createEventSchema>;

export const updateEventSchema = createEventSchema
  .partial()
  .refine((body) => Object.keys(body).length > 0, {
    message: 'Provide at least one field to update',
  });

export const listEventsSchema = z
  .object({
    includePast: z.enum(['true', 'false']).optional(),
  })
  .transform((query) => ({ includePast: query.includePast === 'true' }));

export const searchEventsSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  venue: z.string().trim().min(1).max(200).optional(),
  category: z.string().trim().min(1).max(100).optional(),
  dateFrom: z.string().datetime({ offset: true }).optional(),
  dateTo: z.string().datetime({ offset: true }).optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
});

export type SearchEventsQuery = z.infer<typeof searchEventsSchema>;

export const addSeatsSchema = z.object({
  seats: z
    .number({ invalid_type_error: 'Seats must be a number' })
    .int('Seats must be a whole number')
    .min(1, 'Add at least one seat'),
});

export type AddSeatsBody = z.infer<typeof addSeatsSchema>;
