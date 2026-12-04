import { z } from "zod";

/** The shape a CRM draft must have before it is saved (builder, AI builder). */
const FieldZ = z.object({
  id: z.string(), key: z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/), label: z.string().min(1).max(60),
  type: z.enum(["text", "longtext", "email", "phone", "number", "currency", "date", "select", "checkbox", "url", "relation", "multiselect", "rating", "user"]),
  required: z.boolean().optional(), sensitive: z.boolean().optional(), options: z.array(z.string().max(40)).max(30).optional(),
  relation: z.string().optional(), showInTable: z.boolean().optional(),
  visibleTo: z.enum(["everyone", "editors", "admins"]).optional(),
});
export const SchemaZ = z.object({
  modules: z.array(z.object({
    id: z.string(), key: z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/), name: z.string().min(1).max(40), singular: z.string().min(1).max(40),
    icon: z.string().max(40), fields: z.array(FieldZ).min(1).max(80), pipelineField: z.string().optional(), valueField: z.string().optional(),
  })).min(1).max(500),
});
