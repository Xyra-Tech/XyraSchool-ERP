import { z } from 'zod';

const emailField = z.string().trim().email('Enter a valid email address').max(160);
const requiredText = (label: string, max = 160) =>
  z.string().trim().min(1, `${label} is required`).max(max);

export const LoginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Password is required').max(200),
});

export const InvitationAcceptSchema = z.object({
  fullName: requiredText('Full name', 120),
  password: z
    .string()
    .min(10, 'Password must be at least 10 characters')
    .max(200)
    .regex(/[A-Za-z]/, 'Password must include a letter')
    .regex(/[0-9]/, 'Password must include a number'),
});

export const SchoolCreateSchema = z.object({
  name: requiredText('School name', 180),
  code: z
    .string()
    .trim()
    .min(3, 'School code must be at least 3 characters')
    .max(12, 'School code must be at most 12 characters')
    .regex(/^[A-Za-z0-9-]+$/, 'School code may contain letters, numbers and hyphens only')
    .transform((value) => value.toUpperCase()),
  registrationNumber: z.string().trim().max(80).optional().default(''),
  schoolType: z.enum(['K12', 'PRIMARY', 'SECONDARY', 'HIGHER_SECONDARY']).default('K12'),
  boardAffiliation: z.enum(['CBSE', 'ICSE', 'STATE', 'IB', 'IGCSE']).default('CBSE'),
  email: emailField,
  phone: z.string().trim().min(7, 'Phone number is required').max(20),
  addressLine: requiredText('Address', 240),
  city: requiredText('City', 80),
  state: requiredText('State', 80),
  country: requiredText('Country', 80).default('India'),
  postalCode: z.string().trim().min(4, 'Postal code is required').max(12),
  website: z.string().trim().url('Enter a valid website URL').max(200).optional().or(z.literal('')),
  principalName: requiredText('Principal name', 120),
  principalEmail: emailField,
  principalPhone: z.string().trim().max(20).optional().default(''),
  contactPersonName: requiredText('Contact person name', 120),
  contactPersonEmail: emailField,
  contactPersonPhone: z.string().trim().max(20).optional().default(''),
  logoUrl: z.string().trim().url('Enter a valid logo URL').max(500).optional().or(z.literal('')),
  academicYearLabel: requiredText('Academic year', 20),
  planCode: z.enum(['STARTER', 'STANDARD', 'ENTERPRISE']),
  adminFullName: requiredText('School Administrator name', 120),
  adminEmail: emailField,
});

export const SchoolUpdateSchema = SchoolCreateSchema.omit({
  code: true,
  planCode: true,
  adminFullName: true,
  adminEmail: true,
}).partial();

export type SchoolCreateInput = z.infer<typeof SchoolCreateSchema>;
export type SchoolUpdateInput = z.infer<typeof SchoolUpdateSchema>;
