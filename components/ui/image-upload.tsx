"use client";

import Image from "next/image";
import { UploadCloud } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCurrentTenant } from "@/features/tenant/components/current-tenant-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type ImageUploadProps = {
  value: string;
  signedUrl?: string | null;
  onChange: (path: string) => void;
};

function getFileExtension(fileName: string) {
  const parts = fileName.split(".");

  return parts.length > 1 ? parts.at(-1)?.toLowerCase() ?? "bin" : "bin";
}

export function ImageUpload({ value, signedUrl, onChange }: ImageUploadProps) {
  const t = useTranslations("Catalog.itemForm.image");
  const { currentTenant } = useCurrentTenant();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(signedUrl ?? null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function handleUpload(file: File) {
    if (!currentTenant) {
      setErrorMessage(t("tenantMissing"));
      return;
    }

    const supabase = createSupabaseBrowserClient();
    const extension = getFileExtension(file.name);
    const filePath = `${currentTenant.id}/items/${crypto.randomUUID()}.${extension}`;

    const { error } = await supabase.storage.from("product-media").upload(filePath, file, {
      cacheControl: "3600",
      upsert: false,
    });

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    const { data } = await supabase.storage.from("product-media").createSignedUrl(filePath, 3600);

    onChange(filePath);
    setPreviewUrl(data?.signedUrl ?? null);
    setErrorMessage(null);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={() => fileInputRef.current?.click()}
        >
          <UploadCloud className="size-4" />
          {isPending ? t("uploading") : t("action")}
        </Button>
        <span className="text-sm text-[var(--muted-foreground)]">
          {value ? t("uploaded") : t("helper")}
        </span>
      </div>
      <Input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];

          if (!file) {
            return;
          }

          startTransition(async () => {
            await handleUpload(file);
          });
        }}
      />
      {previewUrl ? (
        <div className="relative h-40 w-40 overflow-hidden rounded-2xl border bg-[var(--muted)]">
          <Image src={previewUrl} alt={t("previewAlt")} fill className="object-cover" unoptimized />
        </div>
      ) : null}
      {errorMessage ? <p className="text-sm text-[var(--danger)]">{errorMessage}</p> : null}
    </div>
  );
}
