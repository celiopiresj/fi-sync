import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from "@/app/[locale]/(app)/categories/actions";
import { actionResult, json, toolError } from "../shared";

// The categories screen. System categories (shared by every user) can be
// listed but not edited — the actions enforce that.

const categoryTypeSchema = z.enum(["EXPENSE", "INCOME", "INVESTMENT"]);

export function registerCategoryTools(server: McpServer) {
  server.registerTool(
    "list_categories",
    {
      title: "Categories",
      description: "Every category (system and user-created) with its type and how much it was used.",
      annotations: { readOnlyHint: true },
    },
    async () => json(await listCategories()),
  );

  server.registerTool(
    "create_category",
    {
      title: "Create a category",
      description: "Creates a category. Confirm with the user before calling.",
      inputSchema: {
        name: z.string().min(1),
        type: categoryTypeSchema,
        icon: z
          .string()
          .optional()
          .describe("Phosphor icon name, e.g. ForkKnife, ShoppingCart, House, Car, Heartbeat, Money."),
      },
    },
    async ({ name, type, icon }) =>
      actionResult(await createCategory({ name, type, icon: icon ?? null, colorStyle: null })),
  );

  server.registerTool(
    "update_category",
    {
      title: "Edit a category",
      description: "Changes only the fields sent. Confirm with the user before calling.",
      inputSchema: {
        id: z.string(),
        name: z.string().min(1).optional(),
        type: categoryTypeSchema.optional(),
        icon: z.string().optional(),
      },
    },
    async ({ id, ...patch }) => {
      const row = (await listCategories()).find((category) => category.id === id);
      if (!row) return toolError("Not found");
      // LOAN categories are system-managed (loans screen) — the category
      // form only offers these three types.
      const currentType = categoryTypeSchema.safeParse(row.type);
      if (!currentType.success) return toolError("This category can't be edited.");
      return actionResult(
        await updateCategory(id, {
          name: patch.name ?? row.name,
          type: patch.type ?? currentType.data,
          icon: patch.icon ?? row.icon ?? null,
          colorStyle: row.colorStyle ?? null,
        }),
      );
    },
  );

  server.registerTool(
    "delete_category",
    {
      title: "Delete a category",
      description:
        "Deletes a user-created category; its transactions become uncategorized. Always confirm with the user before calling.",
      inputSchema: { id: z.string() },
      annotations: { destructiveHint: true },
    },
    async ({ id }) => actionResult(await deleteCategory(id)),
  );
}
