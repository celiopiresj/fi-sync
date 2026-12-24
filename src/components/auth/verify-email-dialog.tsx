"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { SpinnerIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/components/form/form-error";

type VerifyEmailDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  email: string;
  isSending: boolean;
  isVerifying: boolean;
  onResend: () => Promise<void>;
  onVerify: (otp: string) => Promise<{ error: string | null }>;
};

export function VerifyEmailDialog({
  open,
  onOpenChange,
  email,
  isSending,
  isVerifying,
  onResend,
  onVerify,
}: VerifyEmailDialogProps) {
  const t = useTranslations("common.verifyEmailDialog");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);

  const cleanedOtp = otp.replace(/\D/g, "").slice(0, 6);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (cleanedOtp.length < 6) {
      setError(t("invalidCode"));
      return;
    }
    setError(null);
    const result = await onVerify(cleanedOtp);
    if (result.error) {
      setError(result.error);
      return;
    }
    setOtp("");
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setError(null);
          setOtp("");
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent closeLabel={t("close")} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>
            {t("description", { email })}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="verify-email-otp">{t("codeLabel")}</Label>
            <Input
              id="verify-email-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={cleanedOtp}
              onChange={(e) => {
                setOtp(e.target.value);
                if (error) setError(null);
              }}
              className="h-12 text-center font-heading text-xl tracking-[0.3em] tabular-nums"
              autoFocus
            />
          </div>

          <FormError title={t("errorTitle")} description={error} />

          <div className="flex justify-center">
            <button
              type="button"
              disabled={isSending}
              onClick={() => {
                setError(null);
                void onResend();
              }}
              className="min-h-9 cursor-pointer text-xs font-medium text-primary hover:underline disabled:opacity-50"
            >
              {isSending ? t("resending") : t("resend")}
            </button>
          </div>

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              className="h-11 sm:h-9"
              onClick={() => onOpenChange(false)}
              disabled={isVerifying}
            >
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              className="h-11 sm:h-9"
              disabled={isVerifying || cleanedOtp.length < 6}
            >
              {isVerifying && (
                <SpinnerIcon aria-hidden="true" className="size-4 animate-spin" />
              )}
              {isVerifying ? t("verifying") : t("confirm")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
