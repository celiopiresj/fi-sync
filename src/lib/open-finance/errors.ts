import { getTranslations } from "next-intl/server";
import { OpenFinanceError } from "@/lib/open-finance/schema";

export async function openFinanceError(error: unknown) {
  const t = await getTranslations("scrn-open-finance");
  if (!(error instanceof OpenFinanceError)) {
    // Not a provider answer at all (database, bug…): say so instead of
    // blaming Meu Pluggy, and log only the error's class name.
    console.error(`[open-finance] unexpected error: ${error instanceof Error ? error.name : typeof error}`);
    return `${t("errors.provider.description")} ${t("errors.provider.detail", { detail: "internal" })}`;
  }
  const message = t(`errors.${error.code}.description`);
  return error.detail ? `${message} ${t("errors.provider.detail", { detail: error.detail })}` : message;
}
