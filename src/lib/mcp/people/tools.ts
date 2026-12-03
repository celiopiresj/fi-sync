import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  createPerson,
  deletePerson,
  getPersonStatement,
  listPeople,
  updatePerson,
} from "@/app/[locale]/(app)/people/actions";
import { joinPersonPhone } from "@/app/[locale]/(app)/people/_lib/phone";
import { AVAILABLE_COLORS } from "@/components/form/color-picker";
import { actionResult, currentMonth, json, monthSchema, monthToPeriod, toolError } from "../shared";

// The people screen: who expenses are split with, how much each one owes
// or is owed, and their monthly statement.

const phoneSchema = z
  .string()
  .describe("WhatsApp phone with country code, e.g. '+55 11 99999-8888'. Empty string for none.");

export function registerPeopleTools(server: McpServer) {
  server.registerTool(
    "list_people",
    {
      title: "People",
      description:
        "Every person the user splits expenses with (the user is the one with isSelf), with how much each one owes or is owed.",
      annotations: { readOnlyHint: true },
    },
    async () => json(await listPeople()),
  );

  server.registerTool(
    "get_person_statement",
    {
      title: "Person statement",
      description:
        "One person's statement for a month: what they spent through the user's accounts and cards, what they paid back, and the all-time balance.",
      inputSchema: {
        personId: z.string(),
        month: monthSchema.optional().describe("Defaults to the current month."),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ personId, month }) =>
      json(await getPersonStatement(personId, monthToPeriod(month ?? currentMonth()))),
  );

  server.registerTool(
    "create_person",
    {
      title: "Create a person",
      description: "Creates a person to split expenses with. Confirm with the user before calling.",
      inputSchema: {
        name: z.string().min(1),
        phone: phoneSchema.optional(),
        includeInBudget: z
          .boolean()
          .optional()
          .describe("Count this person's share of expenses in the user's budget."),
      },
    },
    async ({ name, phone, includeInBudget }) =>
      actionResult(
        await createPerson({
          name,
          phone: phone ?? "",
          colorStyle: AVAILABLE_COLORS[0].class,
          includeInBudget: includeInBudget ?? false,
        }),
      ),
  );

  server.registerTool(
    "update_person",
    {
      title: "Edit a person",
      description: "Changes only the fields sent. Confirm with the user before calling.",
      inputSchema: {
        id: z.string(),
        name: z.string().min(1).optional(),
        phone: phoneSchema.optional(),
        includeInBudget: z.boolean().optional(),
      },
    },
    async ({ id, ...patch }) => {
      const row = (await listPeople()).find((person) => person.id === id);
      if (!row) return toolError("Not found");
      return actionResult(
        await updatePerson(id, {
          name: patch.name ?? row.name,
          phone: patch.phone ?? joinPersonPhone(row.phoneCountryCode, row.phone) ?? "",
          colorStyle: row.colorStyle ?? AVAILABLE_COLORS[0].class,
          includeInBudget: patch.includeInBudget ?? row.includeInBudget,
        }),
      );
    },
  );

  server.registerTool(
    "delete_person",
    {
      title: "Delete a person",
      description:
        "Deletes a person. The app refuses for the user themself and explains any other reason it can't. Always confirm with the user before calling.",
      inputSchema: { id: z.string() },
      annotations: { destructiveHint: true },
    },
    async ({ id }) => actionResult(await deletePerson(id)),
  );
}
