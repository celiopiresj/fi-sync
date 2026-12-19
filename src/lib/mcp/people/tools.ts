import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  createPerson,
  deletePerson,
  getPersonStatement,
  listPeople,
  updatePerson,
} from "@/app/[locale]/(app)/people/actions";
import { getFormatter, getTranslations } from "next-intl/server";
import { joinPersonPhone } from "@/app/[locale]/(app)/people/_lib/phone";
import { buildPersonStatementMessage } from "@/app/[locale]/(app)/people/_lib/statement-message";
import { buildWhatsAppLink } from "@/app/[locale]/(app)/people/_lib/whatsapp-message";
import { routing } from "@/i18n/routing";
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
    "get_person_statement_message",
    {
      title: "Person statement message",
      description:
        "Builds the WhatsApp statement message for one person and month, exactly like the people screen's 'Enviar via WhatsApp' / 'Cobrar' preview, and returns its text and a wa.me link (null when the person has no phone). Nothing is sent: give the user the link to open, or the text to copy. To leave items out, first read the item ids with get_person_statement (movements[].id, cardSections[].items[].id, loanItems[].id) and pass only the ids to keep for that section; an omitted section keeps all its items, an empty list removes the whole section. Removing movements keeps the balance unchanged; removing card or loan items changes the final total, same as on the screen. Call once per person.",
      inputSchema: {
        personId: z.string(),
        month: monthSchema.optional().describe("Defaults to the current month."),
        movementIds: z
          .array(z.string())
          .optional()
          .describe("Movements to keep (from get_person_statement movements[].id)."),
        cardItemIds: z
          .array(z.string())
          .optional()
          .describe("Card invoice items to keep (cardSections[].items[].id)."),
        loanItemIds: z
          .array(z.string())
          .optional()
          .describe("Loan installments to keep (loanItems[].id)."),
        locale: z
          .enum(routing.locales)
          .optional()
          .describe(`Language of the message. Defaults to ${routing.defaultLocale}.`),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ personId, month, movementIds, cardItemIds, loanItemIds, locale }) => {
      const period = monthToPeriod(month ?? currentMonth());
      const statement = await getPersonStatement(personId, period);
      if (!statement) return toolError("Not found");

      const known = {
        movementIds: statement.movements.map((movement) => movement.id),
        cardItemIds: statement.cardSections.flatMap((section) =>
          section.items.map((item) => item.id),
        ),
        loanItemIds: statement.loanItems.map((item) => item.id),
      };
      const requested = { movementIds, cardItemIds, loanItemIds };
      const unknown = (Object.keys(known) as (keyof typeof known)[]).flatMap((key) =>
        (requested[key] ?? [])
          .filter((id) => !known[key].includes(id))
          .map((id) => `${key}: ${id}`),
      );
      if (unknown.length > 0) {
        return toolError(
          `Not in this person's statement for the month: ${unknown.join(", ")}. Read the ids with get_person_statement.`,
        );
      }

      const messageLocale = locale ?? routing.defaultLocale;
      const [t, format] = await Promise.all([
        getTranslations({ locale: messageLocale, namespace: "scrn-people" }),
        getFormatter({ locale: messageLocale }),
      ]);
      const message = buildPersonStatementMessage(statement, period, t, format, {
        selectedMovementIds: movementIds ? new Set(movementIds) : undefined,
        selectedCardItemIds: cardItemIds ? new Set(cardItemIds) : undefined,
        selectedLoanItemIds: loanItemIds ? new Set(loanItemIds) : undefined,
      });

      return json({
        person: statement.person.name,
        phone: joinPersonPhone(statement.person.phoneCountryCode, statement.person.phone),
        message,
        whatsappLink: buildWhatsAppLink(
          statement.person.phoneCountryCode,
          statement.person.phone,
          message,
        ),
      });
    },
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
