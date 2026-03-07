import { z } from 'zod';

export const GitConfigSchema = z.object({
  name: z.string(),
  email: z.string().email(),
});

export const ClaudeConfigSchema = z.object({
  config_dir: z.string(),
});

export const GitHubConfigSchema = z.object({
  username: z.string(),
  ssh_host: z.string().optional(),
  ssh_key: z.string().optional(),
});

export const VercelConfigSchema = z.object({
  token: z.string(),
});

export const SupabaseConfigSchema = z.object({
  token: z.string(),
});

export const GoogleWorkspaceConfigSchema = z.object({
  config_dir: z.string().optional(),
  service_account: z.string().optional(),
});

export const PersonaSchema = z.object({
  display: z.string(),
  type: z.enum(['human', 'ai-agent', 'entity']),
  color: z.string().optional(),
  claude: ClaudeConfigSchema.optional(),
  github: GitHubConfigSchema.optional(),
  vercel: VercelConfigSchema.optional(),
  supabase: SupabaseConfigSchema.optional(),
  google_workspace: GoogleWorkspaceConfigSchema.optional(),
  git: GitConfigSchema.optional(),
});

export const ShftConfigSchema = z.object({
  version: z.literal(1),
  personas: z.record(z.string(), PersonaSchema),
});

export type GitConfig = z.infer<typeof GitConfigSchema>;
export type ClaudeConfig = z.infer<typeof ClaudeConfigSchema>;
export type GitHubConfig = z.infer<typeof GitHubConfigSchema>;
export type VercelConfig = z.infer<typeof VercelConfigSchema>;
export type SupabaseConfig = z.infer<typeof SupabaseConfigSchema>;
export type GoogleWorkspaceConfig = z.infer<typeof GoogleWorkspaceConfigSchema>;
export type Persona = z.infer<typeof PersonaSchema>;
export type ShftConfig = z.infer<typeof ShftConfigSchema>;
