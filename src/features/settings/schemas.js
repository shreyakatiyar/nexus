import { z } from 'zod';
import { TIMEZONES } from './constants';

export const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80, 'Name is too long'),
  title: z.string().trim().max(80, 'Job title is too long'),
  bio: z.string().trim().max(280, 'Bio must be 280 characters or fewer'),
  timezone: z.enum(TIMEZONES),
});

export const orgSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60, 'Name is too long'),
  website: z.string().trim().refine((v) => v === '' || /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(v), 'Enter a full URL starting with http:// or https://'),
  billingEmail: z.string().trim().min(1, 'Billing email is required').email('Enter a valid email address'),
  timezone: z.enum(TIMEZONES),
  defaultRole: z.enum(['viewer', 'manager']),
});

export const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(10, 'Use at least 10 characters'),
  confirmPassword: z.string().min(1, 'Confirm your new password'),
}).refine((v) => v.newPassword === v.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' })
  .refine((v) => !v.newPassword || v.newPassword !== v.currentPassword, { path: ['newPassword'], message: 'Choose a password you have not used here' });
