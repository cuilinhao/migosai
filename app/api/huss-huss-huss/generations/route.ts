import { createHussGeneration } from '@/lib/server/huss-huss-huss';
import { api } from '@/lib/server/errors';

export const POST = api(async request => createHussGeneration(request));
