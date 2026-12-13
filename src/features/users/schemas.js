import { z } from 'zod';
import { DEPARTMENTS } from '@/constants/users';

export const userSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80, 'Name is too long'),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  role: z.enum(['admin', 'manager', 'viewer']),
  department: z.enum(DEPARTMENTS),
  status: z.enum(['active', 'invited', 'suspended']),
});
