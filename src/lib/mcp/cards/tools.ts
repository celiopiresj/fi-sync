import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  createCreditCardAccount,
  deleteCreditCardAccount,
  listCreditCardAccounts,
  toggleCardStatus,
  toggleCreditCardAccountStatus,
  updateCreditCardAccount,
} from "@/app/[locale]/(app)/cards/actions";
import { getCardPayoff, getCardPayoffOptions } from "@/app/[locale]/(app)/cards/payoff/actions";
import { actionResult, amountSchema, json, monthSchema, toolError } from "../shared";

// The cards screen: credit-card accounts (limit, closing/due day) and the
// physical cards under each one, plus the "quitar cartão" payoff screen.

const dayOfMonthSchema = z.number().int().min(1).max(31);
const physicalCardSchema = z.object({
  id: z
    .string()
    .optional()
    .describe("Existing card id to keep/edit it; omit for a new card."),
  name: z.string().min(1),
  lastFourDigits: z.string().optional().describe("Exactly 4 digits, or omit."),
});

export function registerCardTools(server: McpServer) {
  server.registerTool(
    "list_credit_cards",
    {
      title: "Credit cards",
      description:
        "Every credit-card account with limit, available limit, amount used, closing and due day, and its physical cards.",
      annotations: { readOnlyHint: true },
    },
    async () => json(await listCreditCardAccounts()),
  );

  server.registerTool(
    "create_credit_card",
    {
      title: "Create a credit card",
      description:
        "Creates a credit-card account with its limit, closing day, due day and at least one physical card. Confirm with the user before calling.",
      inputSchema: {
        name: z.string().min(1),
        limit: amountSchema,
        closingDay: dayOfMonthSchema,
        dueDay: dayOfMonthSchema,
        cards: z.array(physicalCardSchema).min(1),
      },
    },
    async (input) =>
      actionResult(
        await createCreditCardAccount({
          name: input.name,
          limit: input.limit,
          closingDay: String(input.closingDay),
          dueDay: String(input.dueDay),
          cards: input.cards.map((card) => ({
            id: card.id ?? "",
            name: card.name,
            lastFourDigits: card.lastFourDigits ?? "",
          })),
        }),
      ),
  );

  server.registerTool(
    "update_credit_card",
    {
      title: "Edit a credit card",
      description:
        "Changes only the fields sent. `cards`, when sent, is the full new list of physical cards: keep existing ones by id, omitting one removes it. Confirm with the user before calling.",
      inputSchema: {
        id: z.string(),
        name: z.string().min(1).optional(),
        limit: amountSchema.optional(),
        closingDay: dayOfMonthSchema.optional(),
        dueDay: dayOfMonthSchema.optional(),
        cards: z.array(physicalCardSchema).min(1).optional(),
      },
    },
    async ({ id, ...patch }) => {
      const row = (await listCreditCardAccounts()).find((account) => account.id === id);
      if (!row) return toolError("Not found");
      return actionResult(
        await updateCreditCardAccount(id, {
          name: patch.name ?? row.name,
          limit: patch.limit ?? row.limit.toString(),
          closingDay: String(patch.closingDay ?? row.closingDay ?? ""),
          dueDay: String(patch.dueDay ?? row.dueDay ?? ""),
          cards: patch.cards
            ? patch.cards.map((card) => {
                const existing = row.cards.find((current) => current.id === card.id);
                return {
                  id: card.id ?? "",
                  name: card.name,
                  lastFourDigits: card.lastFourDigits ?? "",
                  colorStyle: existing?.colorStyle ?? undefined,
                };
              })
            : row.cards.map((card) => ({
                id: card.id,
                name: card.name,
                lastFourDigits: card.lastFourDigits ?? "",
                colorStyle: card.colorStyle ?? undefined,
              })),
        }),
      );
    },
  );

  server.registerTool(
    "delete_credit_card",
    {
      title: "Delete a credit card",
      description:
        "Deletes a credit-card account. The app refuses when it has purchases (archive it instead). Always confirm with the user before calling.",
      inputSchema: { id: z.string() },
      annotations: { destructiveHint: true },
    },
    async ({ id }) => actionResult(await deleteCreditCardAccount(id)),
  );

  server.registerTool(
    "toggle_credit_card_status",
    {
      title: "Archive / reactivate a credit card account",
      description: "Switches a credit-card account between active and archived.",
      inputSchema: { id: z.string() },
    },
    async ({ id }) => actionResult(await toggleCreditCardAccountStatus(id)),
  );

  server.registerTool(
    "toggle_physical_card_status",
    {
      title: "Block / unblock a physical card",
      description: "Switches one physical card (not the whole account) between active and inactive.",
      inputSchema: { cardId: z.string() },
    },
    async ({ cardId }) => actionResult(await toggleCardStatus(cardId)),
  );

  server.registerTool(
    "get_card_payoff_options",
    {
      title: "Card payoff: options",
      description: "Cards and people available to filter the card payoff ('quitar cartão') calculation.",
      annotations: { readOnlyHint: true },
    },
    async () => json(await getCardPayoffOptions()),
  );

  server.registerTool(
    "get_card_payoff",
    {
      title: "Card payoff: how much to pay everything off",
      description:
        "How much it takes to pay off a card's open invoices and future installments, optionally only for some people, from a month on, or only installments.",
      inputSchema: {
        accountId: z.string().optional().describe("Credit-card account id; omit for every card."),
        personIds: z.array(z.string()).max(500).optional(),
        fromMonth: monthSchema.optional(),
        scope: z.enum(["all", "installments"]).optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async (filters) => {
      const result = await getCardPayoff(filters);
      return result ? json(result) : toolError("Nothing to pay off.");
    },
  );
}
